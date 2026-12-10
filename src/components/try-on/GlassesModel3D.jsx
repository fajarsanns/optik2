"use client";

import React, { Component, Suspense, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";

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
 * Loads a Tripo3D .glb model and normalizes its pivot & scale via THREE.Box3
 * so the nasal bridge sits at origin (0, 0, 0) with front lenses facing +Z
 * and temple arms extending toward -Z.
 */
function GLTFGlassesMesh({ modelUrl }) {
  const { scene } = useGLTF(modelUrl);

  const normalizedScene = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // If a GLB model has depth along X instead of Z (width < depth * 0.65), rotate it to face +Z
    if (size.x < size.z * 0.65) {
      cloned.rotation.y = Math.PI * 0.5;
      cloned.updateMatrixWorld(true);
      box.setFromObject(cloned);
      box.getSize(size);
      box.getCenter(center);
    }

    const maxWidth = Math.max(size.x, 0.001);
    const scaleFactor = 1.0 / maxWidth;

    cloned.scale.multiplyScalar(scaleFactor);

    // Pivot locked strictly at the front center of the nasal bridge:
    // x = -center.x, y = -center.y, z = -box.max.z
    cloned.position.set(
      -center.x * scaleFactor,
      -center.y * scaleFactor,
      -box.max.z * scaleFactor
    );

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.renderOrder = 1;
        obj.frustumCulled = false;
        if (obj.material) {
          const nameLower = `${obj.name || ""} ${obj.material.name || ""}`.toLowerCase();
          const isLens =
            nameLower.includes("lens") ||
            nameLower.includes("glass") ||
            nameLower.includes("kaca") ||
            nameLower.includes("visor") ||
            (obj.material.transparent && obj.material.opacity < 0.92);

          if (isLens) {
            obj.material = new THREE.MeshPhysicalMaterial({
              color: obj.material.color ? obj.material.color.clone() : new THREE.Color("#E5F2FF"),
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
            obj.material.depthWrite = true;
            obj.material.depthTest = true;
          }
        }
      }
    });

    return cloned;
  }, [scene]);

  return <primitive object={normalizedScene} />;
}

function normalizeTempleRatio(templeLength) {
  const val = Number(templeLength);
  if (!Number.isFinite(val) || val <= 0) return 1.0;
  return val > 10 ? val / 145 : val;
}

/**
 * Procedural 3D Glasses Fallback (normalized width = 1.0, front facing +Z, temples extending -Z)
 * Rendered automatically when a frame's .glb file is not yet placed in public/models/.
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
      return { color: "#38BDF8", opacity: 0.24 };
    }
    if (lensTint.includes("29, 29, 31")) {
      return { color: "#1D1D1F", opacity: 0.56 };
    }
    return { color: "#E5F2FF", opacity: 0.16 };
  }, [lensTint]);

  const isSquare = shapeStyle === "square" || shapeStyle === "browline";
  const isAviator = shapeStyle === "aviator";
  const rimRadius = isSquare ? 0.16 : 0.175;
  const tubeRadius =
    shapeStyle === "round" || shapeStyle === "oval" ? 0.014 : 0.022;

  return (
    <group renderOrder={1}>
      {[-0.24, 0.24].map((xPos, idx) => (
        <group key={idx} position={[xPos, -0.02, 0]}>
          {isSquare ? (
            <mesh renderOrder={1}>
              <torusGeometry args={[rimRadius, tubeRadius, 16, 4]} />
              <meshStandardMaterial
                color={frameColor}
                roughness={0.28}
                metalness={0.45}
              />
            </mesh>
          ) : (
            <mesh renderOrder={1}>
              <torusGeometry args={[rimRadius, tubeRadius, 18, 42]} />
              <meshStandardMaterial
                color={frameColor}
                roughness={0.22}
                metalness={0.68}
              />
            </mesh>
          )}

          <mesh position={[0, 0, -0.004]} renderOrder={1}>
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

/**
 * Procedural soft-feathered radial shadow texture for natural contact shadows
 * under the front rim and along the temples.
 */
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
 * Subtle Ambient Occlusion / Soft Contact Shadows (opacity: 0.22) behind the lower rims
 * and along the inner sides of both temple arms for realistic skin contact.
 */
export function FaceContactShadows() {
  const shadowTex = useMemo(() => createSoftShadowTexture(), []);

  if (!shadowTex) return null;

  return (
    <group renderOrder={0}>
      {/* Soft shadow right behind left & right lower rims */}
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
            opacity={0.22}
            depthWrite={false}
            depthTest={true}
          />
        </mesh>
      ))}

      {/* Soft contact shadows along inner left & right temples */}
      {[-0.45, 0.45].map((xPos, idx) => (
        <mesh
          key={`temple-shadow-${idx}`}
          position={[xPos, -0.02, -0.29]}
          rotation={[0, xPos < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
          renderOrder={0}
        >
          <planeGeometry args={[0.5, 0.09]} />
          <meshBasicMaterial
            map={shadowTex}
            transparent
            opacity={0.22}
            depthWrite={false}
            depthTest={true}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Invisible Anatomical Head & Ear Occluder
 * (colorWrite: false, depthWrite: true, depthTest: true, renderOrder: -1)
 * Automatically scales vertically in TryOnCanvas via landmark 10<->152 / 234<->454 ratio.
 *
 * 1. Nasal Bridge & Front Cheek Contour (z = -0.02 to -0.24): blends tightly with nose pads.
 * 2. Ear-Level Side-Head Occluder (z = -0.38 to -1.30, radiusX = 0.44): lets front temple
 *    arms remain thinly visible from the front, reach the top of the ear when turning,
 *    and clip cleanly behind the ear.
 */
export function HeadOccluder() {
  return (
    <group renderOrder={-1}>
      {/* Nasal Bridge Contour Occluder: front at z = -0.02, back at z = -0.24 */}
      <mesh
        position={[0, -0.055, -0.13]}
        scale={[0.14, 0.24, 0.11]}
        renderOrder={-1}
      >
        <sphereGeometry args={[1, 24, 24]} />
        <meshBasicMaterial
          colorWrite={false}
          depthWrite={true}
          depthTest={true}
        />
      </mesh>

      {/* Front Cheek Contour Occluder: z = -0.08 to -0.24 */}
      <mesh
        position={[0, -0.13, -0.16]}
        scale={[0.34, 0.26, 0.08]}
        renderOrder={-1}
      >
        <sphereGeometry args={[1, 24, 24]} />
        <meshBasicMaterial
          colorWrite={false}
          depthWrite={true}
          depthTest={true}
        />
      </mesh>

      {/* Ear-Level Side-Head Cylinder: z = -0.38 to z = -1.30 (length 0.92, center -0.84) */}
      <mesh
        position={[0, -0.02, -0.84]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[1, 1, 1.18]}
        renderOrder={-1}
      >
        <cylinderGeometry args={[0.44, 0.415, 0.92, 36]} />
        <meshBasicMaterial
          colorWrite={false}
          depthWrite={true}
          depthTest={true}
        />
      </mesh>

      {/* Cranium / Back-Head Dome Cap (front edge at -0.84 + 0.44*1.04 = -0.3824) */}
      <mesh
        position={[0, 0.04, -0.84]}
        scale={[1, 1.16, 1.04]}
        renderOrder={-1}
      >
        <sphereGeometry args={[0.44, 32, 32]} />
        <meshBasicMaterial
          colorWrite={false}
          depthWrite={true}
          depthTest={true}
        />
      </mesh>
    </group>
  );
}

export default function GlassesModel3D({
  frame,
  color,
  lensTint,
  templeMultiplier = 1.0,
}) {
  const baseTempleRatio = normalizeTempleRatio(frame?.templeLength ?? 1.0);
  const effectiveTemple = baseTempleRatio * templeMultiplier;
  const modelSrc = frame?.model3dUrl || frame?.modelUrl;

  const fallback = (
    <ProceduralGlasses3D
      shapeStyle={frame?.shapeStyle}
      frameColor={color?.hex || "#1D1D1F"}
      lensTint={lensTint}
      templeLength={effectiveTemple}
    />
  );

  if (!modelSrc) {
    return fallback;
  }

  return (
    <ModelErrorBoundary modelUrl={modelSrc} fallback={fallback}>
      <Suspense fallback={fallback}>
        <group scale={[1, 1, effectiveTemple]}>
          <GLTFGlassesMesh modelUrl={modelSrc} />
        </group>
      </Suspense>
    </ModelErrorBoundary>
  );
}
