import * as THREE from "three";

/**
 * Face Landmark 3D Pose & Biometric Face Shape Analyzer
 * Uses 468-point MediaPipe FaceMesh landmarks (x, y, z in pixel space).
 */

function dist2D(a, b) {
  if (!a || !b) return 0;
  return Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0));
}

const SHAPE_RECOMMENDATIONS = {
  Oval: "Proporsi seimbang — ideal untuk siluet Panto, Square halus, dan Browline.",
  Bulat: "Kontur lembut — bingkai Architectural Square atau Geometric memberi definisi tegas.",
  Kotak: "Rahang tegas — sangat serasi dengan bingkai Round Titanium atau Aviator lembut.",
  Hati: "Dahi proporsional dengan dagu runcing — pas dengan Cat-Eye, Rimless, dan Panto ringan.",
};

/**
 * Classify face shape into Oval, Bulat, Kotak, or Hati from facial landmark ratios.
 */
export function analyzeFaceShape(keypoints) {
  if (!keypoints || keypoints.length < 468) return null;

  const foreheadTop = keypoints[10];
  const chinBottom = keypoints[152];
  const foreheadLeft = keypoints[103];
  const foreheadRight = keypoints[332];
  const cheekLeft = keypoints[234];
  const cheekRight = keypoints[454];
  const jawLeft = keypoints[172];
  const jawRight = keypoints[397];
  const leftIris = keypoints[468] || keypoints[133];
  const rightIris = keypoints[473] || keypoints[362];
  const leftEyeOuter = keypoints[33];
  const rightEyeOuter = keypoints[263];
  const noseBridge = keypoints[168];

  const faceLength = dist2D(foreheadTop, chinBottom);
  const foreheadWidth = dist2D(foreheadLeft, foreheadRight);
  const cheekWidth = Math.max(dist2D(cheekLeft, cheekRight), 1e-4);
  const jawWidth = dist2D(jawLeft, jawRight);

  const lengthToWidthRatio = faceLength / cheekWidth;
  const jawToCheekRatio = jawWidth / cheekWidth;
  const foreheadToJawRatio = foreheadWidth / Math.max(jawWidth, 1e-4);

  let faceShape = "Oval";
  let matchScore = 97;

  if (foreheadToJawRatio > 1.22 && jawToCheekRatio < 0.8) {
    faceShape = "Hati";
    matchScore = 95;
  } else if (lengthToWidthRatio < 1.24 && jawToCheekRatio >= 0.84) {
    faceShape = "Kotak";
    matchScore = 96;
  } else if (lengthToWidthRatio < 1.24 && jawToCheekRatio < 0.84) {
    faceShape = "Bulat";
    matchScore = 96;
  } else if (jawToCheekRatio >= 0.88 && foreheadToJawRatio < 1.12) {
    faceShape = "Kotak";
    matchScore = 95;
  } else {
    faceShape = "Oval";
    matchScore = 98;
  }

  // Estimate Pupillary Distance (PD) in mm using average adult bizygomatic reference (~136 mm)
  const mmPerUnit = 136 / cheekWidth;
  const rawPd = dist2D(leftIris, rightIris);
  const fallbackPd = dist2D(leftEyeOuter, rightEyeOuter) * 0.68;
  const effectivePd = rawPd > cheekWidth * 0.1 ? rawPd : fallbackPd;
  const pdMm = Number(
    Math.min(72, Math.max(54, effectivePd * mmPerUnit)).toFixed(1)
  );
  const bizygomaticMm = Number((cheekWidth * mmPerUnit).toFixed(1));

  const leftSym = dist2D(cheekLeft, noseBridge);
  const rightSym = dist2D(cheekRight, noseBridge);
  const symPct =
    100 - (Math.abs(leftSym - rightSym) / Math.max(leftSym, rightSym, 1e-4)) * 100;

  return {
    faceShape,
    matchScore,
    confidenceScore: Number((matchScore / 100).toFixed(2)),
    pdMm,
    bizygomaticMm,
    jawRatio: `1 : ${lengthToWidthRatio.toFixed(2)}`,
    symmetry: `${Math.min(99.6, Math.max(92.0, symPct)).toFixed(1)}%`,
    recommendation: SHAPE_RECOMMENDATIONS[faceShape],
    faceMetrics: {
      faceLength: Number((faceLength * mmPerUnit).toFixed(1)),
      foreheadWidth: Number((foreheadWidth * mmPerUnit).toFixed(1)),
      cheekboneWidth: bizygomaticMm,
      jawWidth: Number((jawWidth * mmPerUnit).toFixed(1)),
    },
  };
}

// Reusable vectors/matrix to avoid GC allocations during 60fps tracking
const _vLeftEye = new THREE.Vector3();
const _vRightEye = new THREE.Vector3();
const _vForehead = new THREE.Vector3();
const _vChin = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _rawUpVec = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();
const _upVec = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();

const _basisLeftTemple = new THREE.Vector3();
const _basisRightTemple = new THREE.Vector3();
const _basisForehead = new THREE.Vector3();
const _basisChin = new THREE.Vector3();
const _basisRight = new THREE.Vector3();
const _basisDown = new THREE.Vector3();
const _basisUp = new THREE.Vector3();
const _basisForward = new THREE.Vector3();
const _pNose = new THREE.Vector3();
const _pLeftTemple = new THREE.Vector3();
const _pRightTemple = new THREE.Vector3();
const _pForehead = new THREE.Vector3();
const _pChin = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _upRaw = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _rotMatrix = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _pitchOnlyEuler = new THREE.Euler(0, 0, 0, "YXZ");

const CAMERA_FOV_DEG = 45;
const CAMERA_DISTANCE = 2.0;

/**
 * 3-Point Rigid Anatomical Face Surface Binding:
 * Projects 4 mirrored facial landmarks (168 nose, 234/454 temples, 10 forehead, 152 chin)
 * directly into the PerspectiveCamera(fov=45, position=[0,0,2]) world space:
 * - P_nose (168) -> absolute bridge position
 * - xAxis = normalize(P_rightTemple - P_leftTemple)
 * - upRaw = normalize(P_forehead - P_chin)
 * - zAxis = normalize(xAxis x upRaw), yAxis = normalize(zAxis x xAxis)
 * - scale = P_leftTemple.distanceTo(P_rightTemple) * 1.04
 */
export function computeFacePoseFromMatrix({
  landmarks,
  mediaWidth,
  mediaHeight,
  mirrored = false,
  containerWidth = 0,
  containerHeight = 0,
}) {
  if (!landmarks || landmarks.length < 468 || !mediaWidth || !mediaHeight) {
    return null;
  }

  const cw = containerWidth > 0 ? containerWidth : mediaWidth;
  const ch = containerHeight > 0 ? containerHeight : mediaHeight;
  const aspect = cw / Math.max(ch, 1);

  const vFov = THREE.MathUtils.degToRad(CAMERA_FOV_DEG);
  const heightAtDepth = 2 * Math.tan(vFov / 2) * CAMERA_DISTANCE;
  const widthAtDepth = heightAtDepth * aspect;

  // CSS object-cover mapping from normalized media [0..1] to container [0..1]
  const coverScale = Math.max(cw / mediaWidth, ch / mediaHeight);
  const renderedW = mediaWidth * coverScale;
  const renderedH = mediaHeight * coverScale;
  const cropOffsetX = (renderedW - cw) * 0.5;
  const cropOffsetY = (renderedH - ch) * 0.5;
  const zWorldScale = (renderedW / cw) * widthAtDepth;

  // Convert normalized landmark (mx = 1 - x if mirrored, my = y, mz = -z) to Three.js camera world space
  const toWorld3D = (lm, out) => {
    const mx = mirrored ? 1 - lm.x : lm.x;
    const my = lm.y;
    const mz = -(lm.z || 0);

    const screenX = (mx * renderedW - cropOffsetX) / cw;
    const screenY = (my * renderedH - cropOffsetY) / ch;

    const wx = (screenX - 0.5) * widthAtDepth;
    const wy = (0.5 - screenY) * heightAtDepth;
    const wz = mz * zWorldScale;
    return out.set(wx, wy, wz);
  };

  const lm168 = landmarks[168];
  const lm234 = landmarks[234];
  const lm454 = landmarks[454];
  const lm10 = landmarks[10];
  const lm152 = landmarks[152];

  // Order screen-left vs screen-right temple so xAxis always points +X (screen-right)
  const mx234 = mirrored ? 1 - lm234.x : lm234.x;
  const mx454 = mirrored ? 1 - lm454.x : lm454.x;
  const leftTempleLm = mx234 <= mx454 ? lm234 : lm454;
  const rightTempleLm = mx234 <= mx454 ? lm454 : lm234;

  toWorld3D(lm168, _pNose);
  toWorld3D(leftTempleLm, _pLeftTemple);
  toWorld3D(rightTempleLm, _pRightTemple);
  toWorld3D(lm10, _pForehead);
  toWorld3D(lm152, _pChin);

  // Orthonormal rigid face basis directly from physical facial vectors (no Euler pitch/yaw/roll)
  _xAxis.subVectors(_pRightTemple, _pLeftTemple).normalize();
  _upRaw.subVectors(_pForehead, _pChin).normalize();
  _zAxis.crossVectors(_xAxis, _upRaw).normalize();
  _yAxis.crossVectors(_zAxis, _xAxis).normalize();

  _rotMatrix.makeBasis(_xAxis, _yAxis, _zAxis);
  _targetQuat.setFromRotationMatrix(_rotMatrix);

  // Invert ONLY Pitch (X-axis) in YXZ order without changing Yaw (Y) or Roll (Z)
  _pitchOnlyEuler.setFromQuaternion(_targetQuat, "YXZ");
  _pitchOnlyEuler.x = -_pitchOnlyEuler.x;
  _targetQuat.setFromEuler(_pitchOnlyEuler);

  const templeDistance = _pLeftTemple.distanceTo(_pRightTemple);
  const worldScale = Math.max(templeDistance * 1.04, 0.25);
  const headHeight = _pForehead.distanceTo(_pChin);
  const headHeightRatio = Math.max(
    1.12,
    Math.min(1.55, headHeight / Math.max(templeDistance, 0.001))
  );

  return {
    position: [_pNose.x, _pNose.y, 0],
    quaternion: [_targetQuat.x, _targetQuat.y, _targetQuat.z, _targetQuat.w],
    scale: worldScale,
    headHeightRatio,
  };
}

/**
 * Compute 6-DoF head pose synchronized to mirrored webcam + CSS object-cover container.
 * Uses orthonormal face basis vectors (leftEyeOuter: 263, rightEyeOuter: 33, noseBridge: 168, chin: 152)
 * converted via THREE.Matrix4.makeBasis -> Quaternion (gimbal-lock free).
 */
export function computeFacePose3D(
  keypoints,
  mediaWidth,
  mediaHeight,
  mirrored = false,
  containerWidth = 0,
  containerHeight = 0
) {
  if (!keypoints || keypoints.length < 468 || !mediaWidth || !mediaHeight) {
    return null;
  }

  // Convert landmark to mirrored screen pixel space (matching CSS scaleX(-1) on <video>)
  const toScreenPt = (kp) => {
    if (!kp) return { x: mediaWidth * 0.5, y: mediaHeight * 0.5, z: 0 };
    return {
      x: mirrored ? mediaWidth - kp.x : kp.x,
      y: kp.y,
      z: kp.z || 0,
    };
  };

  // Convert landmark to Three.js right-handed 3D space (+X screen-right, +Y screen-up, +Z toward camera)
  const toThreeVec = (kp, out) => {
    const sx = mirrored ? mediaWidth - kp.x : kp.x;
    const sy = kp.y;
    const sz = kp.z || 0;
    return out.set(sx, -sy, -sz);
  };

  const bridge168 = toScreenPt(keypoints[168]);
  const bridge6 = toScreenPt(keypoints[6]);

  const eye33 = toScreenPt(keypoints[33]);
  const eye263 = toScreenPt(keypoints[263]);
  // Order screen-left vs screen-right so +X always points toward screen-right
  const leftEyeKp = eye33.x <= eye263.x ? keypoints[33] : keypoints[263];
  const rightEyeKp = eye33.x <= eye263.x ? keypoints[263] : keypoints[33];

  toThreeVec(leftEyeKp, _vLeftEye);
  toThreeVec(rightEyeKp, _vRightEye);
  toThreeVec(keypoints[10], _vForehead);
  toThreeVec(keypoints[152], _vChin);

  // Build orthonormal basis: rightVec (+X), upVec (+Y), forwardVec (+Z)
  _rightVec.subVectors(_vRightEye, _vLeftEye).normalize();
  _rawUpVec.subVectors(_vForehead, _vChin).normalize();
  _forwardVec.crossVectors(_rightVec, _rawUpVec).normalize();

  // Ensure +Z always faces the camera
  if (_forwardVec.z < 0) {
    _forwardVec.negate();
  }
  _upVec.crossVectors(_forwardVec, _rightVec).normalize();

  _basisMat.makeBasis(_rightVec, _upVec, _forwardVec);
  const quat = new THREE.Quaternion().setFromRotationMatrix(_basisMat);

  // Nasal bridge anchor point (blend of 168 and 6 sits right on optical nosepad saddle)
  const bridgeX = bridge168.x * 0.65 + bridge6.x * 0.35;
  const bridgeY = bridge168.y * 0.65 + bridge6.y * 0.35;

  // 3D Euclidean temple-to-temple width (234 <-> 454) * 1.04 so front rim & temples hug naturally
  const kp234 = keypoints[234];
  const kp454 = keypoints[454];
  const templeWidth = Math.hypot(
    kp454.x - kp234.x,
    kp454.y - kp234.y,
    (kp454.z || 0) - (kp234.z || 0)
  );
  const effectiveFaceWidthPx = templeWidth * 1.04;

  // Account for CSS `object-cover` scaling & cropping between media and container viewport
  const cw = containerWidth > 0 ? containerWidth : mediaWidth;
  const ch = containerHeight > 0 ? containerHeight : mediaHeight;
  const coverScale = Math.max(cw / mediaWidth, ch / mediaHeight);
  const renderedW = mediaWidth * coverScale;
  const renderedH = mediaHeight * coverScale;
  const cropOffsetX = (renderedW - cw) * 0.5;
  const cropOffsetY = (renderedH - ch) * 0.5;

  const normX = (bridgeX * coverScale - cropOffsetX) / cw;
  const normY = (bridgeY * coverScale - cropOffsetY) / ch;
  const faceWidthNorm = (effectiveFaceWidthPx * coverScale) / cw;

  return {
    normX,
    normY,
    faceWidthNorm,
    templeWidth,
    quaternion: [quat.x, quat.y, quat.z, quat.w],
    bridgeZ: bridge168.z,
  };
}
