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
const _basisOrthonormalMat = new THREE.Matrix4();

/**
 * Compute 6-DoF head pose directly from MediaPipe normalized landmarks using a clean
 * orthonormal face basis (rightVec: 234<->454, downVec: 10->152, upVec: -downVec,
 * forwardVec: rightVec x upVec) and nasal bridge landmark 168 projected to mirrored screen.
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

  const lm234 = landmarks[234];
  const lm454 = landmarks[454];
  const lm10 = landmarks[10];
  const lm152 = landmarks[152];
  const lm168 = landmarks[168];

  // Map normalized [0..1] landmark to mirrored Three.js right-handed space (+X right, +Y up, +Z toward camera)
  const toThree = (lm, out) => {
    const sx = (mirrored ? 1 - lm.x : lm.x) * mediaWidth;
    const sy = lm.y * mediaHeight;
    const sz = (lm.z || 0) * mediaWidth;
    return out.set(sx, -sy, -sz);
  };

  // Order screen-left vs screen-right temple so rightVec always points +X (screen-right)
  const x234 = mirrored ? 1 - lm234.x : lm234.x;
  const x454 = mirrored ? 1 - lm454.x : lm454.x;
  const leftTempleLm = x234 <= x454 ? lm234 : lm454;
  const rightTempleLm = x234 <= x454 ? lm454 : lm234;

  toThree(leftTempleLm, _basisLeftTemple);
  toThree(rightTempleLm, _basisRightTemple);
  toThree(lm10, _basisForehead);
  toThree(lm152, _basisChin);

  _basisRight.subVectors(_basisRightTemple, _basisLeftTemple).normalize();
  _basisDown.subVectors(_basisChin, _basisForehead).normalize();
  _basisUp.copy(_basisDown).negate();
  _basisForward.crossVectors(_basisRight, _basisUp).normalize();
  // Re-orthogonalize upVec so (rightVec, upVec, forwardVec) forms a strict orthonormal basis
  _basisUp.crossVectors(_basisForward, _basisRight).normalize();

  _basisOrthonormalMat.makeBasis(_basisRight, _basisUp, _basisForward);
  const quat = new THREE.Quaternion().setFromRotationMatrix(_basisOrthonormalMat);

  // Project nasal bridge landmark 168 onto CSS object-cover viewport [0..1]
  const bridgePxX = (mirrored ? 1 - lm168.x : lm168.x) * mediaWidth;
  const bridgePxY = lm168.y * mediaHeight;

  // 3D Euclidean temple-to-temple width (234 <-> 454) * 1.04 & head height (10 <-> 152)
  const templeWidthPx = Math.hypot(
    (lm454.x - lm234.x) * mediaWidth,
    (lm454.y - lm234.y) * mediaHeight,
    ((lm454.z || 0) - (lm234.z || 0)) * mediaWidth
  );
  const headHeightPx = Math.hypot(
    (lm152.x - lm10.x) * mediaWidth,
    (lm152.y - lm10.y) * mediaHeight,
    ((lm152.z || 0) - (lm10.z || 0)) * mediaWidth
  );
  const headHeightRatio = Math.max(
    1.12,
    Math.min(1.55, headHeightPx / Math.max(templeWidthPx, 1))
  );
  const effectiveFaceWidthPx = templeWidthPx * 1.04;

  // Account for CSS object-cover scaling & cropping
  const cw = containerWidth > 0 ? containerWidth : mediaWidth;
  const ch = containerHeight > 0 ? containerHeight : mediaHeight;
  const coverScale = Math.max(cw / mediaWidth, ch / mediaHeight);
  const renderedW = mediaWidth * coverScale;
  const renderedH = mediaHeight * coverScale;
  const cropOffsetX = (renderedW - cw) * 0.5;
  const cropOffsetY = (renderedH - ch) * 0.5;

  const normX = (bridgePxX * coverScale - cropOffsetX) / cw;
  const normY = (bridgePxY * coverScale - cropOffsetY) / ch;
  const faceWidthNorm = (effectiveFaceWidthPx * coverScale) / cw;

  return {
    normX,
    normY,
    depthZ: 4.2,
    faceWidthNorm,
    templeWidth: templeWidthPx,
    headHeightRatio,
    quaternion: [quat.x, quat.y, quat.z, quat.w],
    bridgeZ: lm168.z || 0,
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
