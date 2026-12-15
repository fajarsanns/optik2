"use client";

import React, { Component, Suspense, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";

const TEMPLE_TIP_SCALE_BY_MODEL = {
  "rose-gold-rectangle": 0.78,
  "halo-wire-47": 0.76,
  "solstice-contour": 0.75,
  "zenith-club-50": 0.79,
  "pure-air-rimless": 0.82,
};

export function preloadGlassesModel(modelUrl) {
  if (typeof modelUrl === "string" && modelUrl) useGLTF.preload(modelUrl);
}

/**
 * ErrorBoundary so missing .glb files in public/models/ gracefully fall back
 * to the procedural 3D glasses mesh without crashing the Three.js scene.
 */
class ModelErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error(
      `[GlassesModel3D] Gagal memuat file .glb (${this.props.modelUrl}):`,
      error
    );
  }

  componentDidUpdate(prevProps) {
    if (prevProps.modelUrl !== this.props.modelUrl && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Checks whether the glasses bridge (center-X vertices) lies toward -Z instead of +Z,
 * so Tripo3D models exported facing -Z are rotated 180deg around Y before Box3 normalization.
 */
function isModelFacingNegativeZ(root, box, size, center) {
  let centerSumZ = 0;
  let centerCount = 0;
  const xThreshold = size.x * 0.18;
  const v = new THREE.Vector3();

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const posAttr = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(posAttr.count / 600));
    for (let i = 0; i < posAttr.count; i += step) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      if (Math.abs(v.x - center.x) < xThreshold) {
        centerSumZ += v.z;
        centerCount += 1;
      }
    }
  });

  if (centerCount === 0) return false;
  const bridgeMeanZ = centerSumZ / centerCount;
  return bridgeMeanZ < center.z - size.z * 0.05;
}

function fitTempleTipsToPanto(root, box, size, center, tipScale) {
  if (tipScale >= 0.999) return;

  root.updateMatrixWorld(true);
  const hingeZ = box.min.z + size.z * 0.58;
  const depthRange = Math.max(hingeZ - box.min.z, 0.001);
  const vertex = new THREE.Vector3();
  const inverseWorld = new THREE.Matrix4();

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;

    // Scene clones share geometry with the loader cache, so clone before editing vertices.
    const geometry = obj.geometry.clone();
    obj.geometry = geometry;
    const positions = geometry.attributes.position;
    inverseWorld.copy(obj.matrixWorld).invert();

    for (let i = 0; i < positions.count; i += 1) {
      vertex.fromBufferAttribute(positions, i).applyMatrix4(obj.matrixWorld);
      const tailProgress = THREE.MathUtils.clamp(
        (hingeZ - vertex.z) / depthRange,
        0,
        1
      );
      const smoothProgress = tailProgress * tailProgress * (3 - 2 * tailProgress);
      const lateralScale = 1 - (1 - tipScale) * smoothProgress;
      vertex.x = center.x + (vertex.x - center.x) * lateralScale;
      vertex.applyMatrix4(inverseWorld);
      positions.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }

    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  });
}

/**
 * Loads a Tripo3D .glb model, normalizes width (size.x) to 1.0 unit,
 * ensures front lenses face +Z and temples extend -Z, and locks the pivot (0, 0, 0)
 * strictly at the front center of the nasal bridge (-center.x, -center.y, -box.max.z).
 */
function GLTFGlassesMesh({ modelUrl, frameColorOverride }) {
  const { scene } = useGLTF(modelUrl);

  const normalizedScene = useMemo(() => {
    const clonedScene = scene.clone(true);
    clonedScene.updateMatrixWorld(true);

    let box = new THREE.Box3().setFromObject(clonedScene);
    let size = box.getSize(new THREE.Vector3());
    let center = box.getCenter(new THREE.Vector3());

    // Orient sideways-exported models so horizontal width aligns with X
    if (size.x < size.z * 0.65) {
      clonedScene.rotation.y += Math.PI * 0.5;
      clonedScene.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(clonedScene);
      size = box.getSize(new THREE.Vector3());
      center = box.getCenter(new THREE.Vector3());
    }

    // Flip 180deg if front bridge faces -Z instead of +Z
    if (isModelFacingNegativeZ(clonedScene, box, size, center)) {
      clonedScene.rotation.y += Math.PI;
      clonedScene.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(clonedScene);
      size = box.getSize(new THREE.Vector3());
      center = box.getCenter(new THREE.Vector3());
    }

    const modelKey = modelUrl.split("/").pop()?.replace(/\.glb$/i, "");
    const tipScale = TEMPLE_TIP_SCALE_BY_MODEL[modelKey] ?? 1;
    fitTempleTipsToPanto(clonedScene, box, size, center, tipScale);
    if (tipScale < 0.999) {
      clonedScene.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(clonedScene);
      size = box.getSize(new THREE.Vector3());
      center = box.getCenter(new THREE.Vector3());
    }

    const normScale = (1.0 / Math.max(size.x, 0.001)) * 0.965;
    clonedScene.scale.multiplyScalar(normScale);

    // Lock origin (0, 0, 0) at the front center of the nasal bridge, shifted -0.02 toward -Z
    clonedScene.position.set(
      -center.x * normScale,
      -center.y * normScale,
      -box.max.z * normScale - 0.02
    );

    clonedScene.traverse((obj) => {
      if (obj.isMesh) {
        obj.renderOrder = 10;
        obj.frustumCulled = false;
        if (obj.material) {
          const nameLower = `${obj.name || ""} ${obj.material.name || ""}`.toLowerCase();
          const isLens =
            nameLower.includes("lens") ||
            nameLower.includes("kaca") ||
            nameLower.includes("visor") ||
            (!frameColorOverride && nameLower.includes("glass")) ||
            (!frameColorOverride && obj.material.transparent && obj.material.opacity < 0.92);

          if (isLens) {
            obj.material = new THREE.MeshPhysicalMaterial({
              color: obj.material.color
                ? obj.material.color.clone()
                : new THREE.Color("#E5F2FF"),
              transparent: true,
              opacity: 0.14,
              roughness: 0.08,
              metalness: 0.05,
              reflectivity: 0.92,
              clearcoat: 1.0,
              clearcoatRoughness: 0.06,
              depthWrite: false,
              depthTest: true,
              side: THREE.DoubleSide,
            });
          } else {
            obj.material = obj.material.clone();
            if (frameColorOverride && obj.material.color) {
              obj.material.color.set(frameColorOverride);
              obj.material.metalness = 0.22;
              obj.material.roughness = 0.28;
              obj.material.emissive?.set?.("#000000");
              obj.material.emissiveIntensity = 0;
              obj.material.transparent = false;
              obj.material.opacity = 1;
            }
            obj.material.depthWrite = true;
            obj.material.depthTest = true;
          }
        }
      }
    });

    return clonedScene;
  }, [scene, modelUrl, frameColorOverride]);

  return <primitive object={normalizedScene} />;
}

function normalizeTempleRatio(templeLength) {
  const val = Number(templeLength);
  if (!Number.isFinite(val) || val <= 0) return 1.0;
  return val > 10 ? val / 145 : val;
}

/**
 * Procedural 3D Glasses Fallback (normalized width = 1.0, front facing +Z, temples extending -Z)
 */
function ProceduralGlasses3D({
  shapeStyle = "panto",
  frameColor = "#1D1D1F",
  lensTint = "rgba(255,255,255,0.12)",
  templeLength = 1.0,
}) {
  const templeDepth = useMemo(
    () => 0.62 * normalizeTempleRatio(templeLength),
    [templeLength]
  );

  const parsedLens = useMemo(() => {
    if (lensTint.includes("0, 113, 227")) {
      return { color: "#38BDF8" };
    }
    if (lensTint.includes("29, 29, 31")) {
      return { color: "#1D1D1F" };
    }
    return { color: "#E5F2FF" };
  }, [lensTint]);

  const isSquare = shapeStyle === "square" || shapeStyle === "browline";
  const isAviator = shapeStyle === "aviator";
  const rimRadius = isSquare ? 0.16 : 0.175;
  const tubeRadius =
    shapeStyle === "round" || shapeStyle === "oval" ? 0.014 : 0.022;

  return (
    <group renderOrder={10}>
      {[-0.24, 0.24].map((xPos, idx) => (
        <group key={idx} position={[xPos, -0.02, 0]}>
          {isSquare ? (
            <mesh renderOrder={10}>
              <torusGeometry args={[rimRadius, tubeRadius, 16, 4]} />
              <meshStandardMaterial
                color={frameColor}
                roughness={0.28}
                metalness={0.45}
              />
            </mesh>
          ) : (
            <mesh renderOrder={10}>
              <torusGeometry args={[rimRadius, tubeRadius, 18, 42]} />
              <meshStandardMaterial
                color={frameColor}
                roughness={0.22}
                metalness={0.68}
              />
            </mesh>
          )}

          <mesh position={[0, 0, -0.004]} renderOrder={10}>
            <circleGeometry args={[rimRadius * 0.94, 32]} />
            <meshPhysicalMaterial
              color={parsedLens.color}
              transparent
              opacity={0.14}
              roughness={0.08}
              metalness={0.05}
              reflectivity={0.92}
              clearcoat={1}
              clearcoatRoughness={0.06}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* Nasal Bridge at (0, 0, 0) */}
      <mesh position={[0, 0.01, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={1}>
        <cylinderGeometry args={[0.012, 0.012, 0.16, 12]} />
        <meshStandardMaterial color={frameColor} roughness={0.25} metalness={0.65} />
      </mesh>

      {isAviator && (
        <mesh position={[0, 0.1, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={1}>
          <cylinderGeometry args={[0.009, 0.009, 0.28, 12]} />
          <meshStandardMaterial color={frameColor} roughness={0.22} metalness={0.75} />
        </mesh>
      )}

      {/* Left & Right Temple Arms extending backward along -Z */}
      {[-0.44, 0.44].map((xPos, idx) => (
        <group key={idx} position={[xPos, 0.01, 0]}>
          <mesh
            position={[0, 0, -templeDepth * 0.5]}
            rotation={[Math.PI / 2, 0, 0]}
            renderOrder={1}
          >
            <cylinderGeometry args={[0.012, 0.01, templeDepth, 12]} />
            <meshStandardMaterial
              color={frameColor}
              roughness={0.28}
              metalness={0.55}
            />
          </mesh>
          <mesh
            position={[0, -0.045, -templeDepth - 0.02]}
            rotation={[Math.PI / 3.2, 0, 0]}
            renderOrder={1}
          >
            <cylinderGeometry args={[0.011, 0.009, 0.11, 10]} />
            <meshStandardMaterial color={frameColor} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function createSoftShadowTexture() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, "rgba(10, 10, 15, 1)");
  grad.addColorStop(0.55, "rgba(10, 10, 15, 0.42)");
  grad.addColorStop(1, "rgba(10, 10, 15, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft Contact Shadow (opacity: 0.16) directly beneath the lower lens rims
 * so the 3D frame blends naturally into the user's skin lighting.
 */
export function FaceContactShadows() {
  const shadowTex = useMemo(() => createSoftShadowTexture(), []);

  if (!shadowTex) return null;

  return (
    <group renderOrder={0}>
      {[-0.22, 0.22].map((xPos, idx) => (
        <mesh
          key={`rim-shadow-${idx}`}
          position={[xPos, -0.105, -0.035]}
          rotation={[-Math.PI * 0.08, 0, 0]}
          renderOrder={0}
        >
          <planeGeometry args={[0.36, 0.14]} />
          <meshBasicMaterial
            map={shadowTex}
            transparent
            opacity={0.16}
            depthWrite={false}
            depthTest={true}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Invisible Anatomical Head & Ear Occluder
 * (colorWrite: false, depthWrite: true, depthTest: true, renderOrder: -1)
 * Placed inside the same rotating group as the glasses (glasses meshes use renderOrder = 1).
 * Uses radiusX = 0.405, radiusY = 0.68 with front edge at z = -0.38 (-0.72 + 0.34 = -0.38)
 * so temple hinges & outer arms remain thinly visible from the front while ear hooks
 * clip cleanly behind the ears.
 */
/**
 * Invisible Anatomical Head & Ear Occluder
 * (colorWrite: false, depthWrite: true, depthTest: true, side: THREE.FrontSide, renderOrder: -10)
 * Placed inside the same rotating group as the glasses (glasses meshes use renderOrder = 10).
 * Spans z = -0.15 to -1.15 with radiusX = 0.46 so the far temple arm is clipped cleanly
 * by the depth buffer behind the head at side angles.
 */
export function HeadOccluder({ radiusX = 0.46 }) {
  const backRadius = Math.max(0.32, radiusX - 0.03);
  return (
    <group renderOrder={-10}>
      <mesh
        position={[0, -0.02, -0.65]}
        scale={[radiusX, 0.75, 0.5]}
        renderOrder={-10}
      >
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial
          colorWrite={false}
          depthWrite={true}
          depthTest={true}
          side={THREE.FrontSide}
        />
      </mesh>

      <mesh
        position={[0, -0.02, -0.65]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[1, 1, 0.75 / radiusX]}
        renderOrder={-10}
      >
        <cylinderGeometry args={[radiusX, backRadius, 1.0, 36]} />
        <meshBasicMaterial
          colorWrite={false}
          depthWrite={true}
          depthTest={true}
          side={THREE.FrontSide}
        />
      </mesh>
    </group>
  );
}

export default function GlassesModel3D({
  frame,
  color,
  frameColorOverride,
  lensTint,
  templeMultiplier = 1.0,
  pitchOffset = -0.06,
  liveOffsetY = 0,
  liveOffsetZ = 0,
}) {
  const frameKey = [frame?.sku, frame?.id, frame?.slug]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const forceBlackFrame = /opt-avt-007|aero-double-bridge|opt-rml-008|pure-air-rimless|opt-rnd-003|halo-wire-47|opt-rec-002|lumina-sculpt-02/.test(frameKey);
  const resolvedFrameColor = forceBlackFrame ? "#111214" : frameColorOverride;
  const baseTempleRatio = normalizeTempleRatio(frame?.templeLength ?? 1.0);
  const effectiveTemple = baseTempleRatio * templeMultiplier;
  const modelSrc = frame?.model3dUrl || frame?.modelUrl;

  const fallback = (
    <ProceduralGlasses3D
      shapeStyle={frame?.shapeStyle}
      frameColor={resolvedFrameColor || color?.hex || "#1D1D1F"}
      lensTint={lensTint}
      templeLength={effectiveTemple}
    />
  );

  if (!modelSrc) {
    console.error(
      "[GlassesModel3D] model3dUrl kosong untuk frame:",
      frame?.name || frame?.id
    );
    return (
      <group position={[0, liveOffsetY, liveOffsetZ]} rotation={[pitchOffset, 0, 0]}>
        {fallback}
      </group>
    );
  }

  return (
    <ModelErrorBoundary key={modelSrc} modelUrl={modelSrc} fallback={fallback}>
      <Suspense fallback={null}>
        {/* Natural optical pantoscopic tilt & live Y/Z fine-tuning */}
        <group
          position={[0, liveOffsetY, liveOffsetZ]}
          rotation={[pitchOffset, 0, 0]}
          scale={[1, 1, effectiveTemple]}
        >
      <GLTFGlassesMesh key={modelSrc} modelUrl={modelSrc} frameColorOverride={resolvedFrameColor} />
        </group>
      </Suspense>
    </ModelErrorBoundary>
  );
}
