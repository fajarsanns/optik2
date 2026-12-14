"use client";

import React, { Component, Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import GlassesModel3D, {
  FaceContactShadows,
  HeadOccluder,
} from "@/components/try-on/GlassesModel3D";

class EnvErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const _livePitchEuler = new THREE.Euler(0, 0, 0, "YXZ");

function TrackedGlassesRig({
  poseRef,
  frame,
  color,
  lensTint,
  scalePct = 100,
  noseOffsetX = 0,
  noseOffsetY = 0,
  earDepthZ = 0,
  templeMultiplier = 1.0,
  invertPitch = false,
  pitchOffset = -0.06,
  liveOffsetY = 0,
  liveOffsetZ = 0,
  occluderRadiusX = 0.46,
}) {
  const rigRef = useRef(null);
  const occluderRef = useRef(null);
  const hasInitializedPoseRef = useRef(false);
  const lastSnapTokenRef = useRef(null);

  const targetPos = useRef(new THREE.Vector3());
  const targetQuat = useRef(new THREE.Quaternion());

  useFrame(() => {
    if (!rigRef.current) return;

    const pose = poseRef?.current;
    const frameScale = frame?.defaultScale ?? 1;
    const userScale = scalePct / 100;
    const offX = (frame?.offsetX ?? 0) + noseOffsetX * 0.012;
    const offY = frame?.offsetY ?? 0;
    const offZ = frame?.offsetZ ?? 0;

    if (pose && pose.position && pose.quaternion) {
      const finalScale = pose.scale * frameScale * userScale;

      targetPos.current.set(
        pose.position[0] + offX * finalScale,
        pose.position[1] + offY * finalScale + noseOffsetY * 0.012 * finalScale,
        pose.position[2] + (offZ - 0.03) * finalScale - earDepthZ * 0.015 * finalScale
      );

      targetQuat.current.set(
        pose.quaternion[0],
        pose.quaternion[1],
        pose.quaternion[2],
        pose.quaternion[3]
      );

      if (invertPitch) {
        _livePitchEuler.setFromQuaternion(targetQuat.current, "YXZ");
        _livePitchEuler.x = -_livePitchEuler.x;
        targetQuat.current.setFromEuler(_livePitchEuler);
      }

      if (occluderRef.current && pose.headHeightRatio) {
        const heightScale = pose.headHeightRatio / 1.32;
        occluderRef.current.scale.set(1, heightScale, 1);
      }

      const isNewSnap =
        pose.snapToken != null && pose.snapToken !== lastSnapTokenRef.current;

      // Instant snap (alpha = 1.0) on first detection or after face re-appears
      if (!hasInitializedPoseRef.current || isNewSnap) {
        hasInitializedPoseRef.current = true;
        lastSnapTokenRef.current = pose.snapToken ?? null;
        rigRef.current.position.copy(targetPos.current);
        rigRef.current.quaternion.copy(targetQuat.current);
        rigRef.current.scale.setScalar(finalScale);
        return;
      }

      // Velocity-adaptive smoothing: alpha = 0.85 when moving, 0.45 when still
      const posDelta = rigRef.current.position.distanceTo(targetPos.current);
      const rotDelta = rigRef.current.quaternion.angleTo(targetQuat.current);
      const isMoving = posDelta > 0.018 || rotDelta > 0.05;
      const alpha = isMoving ? 0.85 : 0.45;

      rigRef.current.position.lerp(targetPos.current, alpha);
      rigRef.current.quaternion.slerp(targetQuat.current, alpha);
      rigRef.current.scale.setScalar(
        THREE.MathUtils.lerp(rigRef.current.scale.x, finalScale, alpha)
      );
    } else {
      hasInitializedPoseRef.current = false;
      const fallbackScale = 0.68 * frameScale * userScale;
      targetPos.current.set(
        offX,
        0.12 + offY * fallbackScale + noseOffsetY * 0.012,
        0
      );
      targetQuat.current.identity();

      rigRef.current.position.lerp(targetPos.current, 0.45);
      rigRef.current.quaternion.slerp(targetQuat.current, 0.45);
      rigRef.current.scale.setScalar(
        THREE.MathUtils.lerp(rigRef.current.scale.x, fallbackScale, 0.45)
      );
    }
  });

  return (
    <group ref={rigRef}>
      <group ref={occluderRef}>
        <HeadOccluder radiusX={occluderRadiusX} />
      </group>
      <FaceContactShadows />
      <GlassesModel3D
        frame={frame}
        color={color}
        lensTint={lensTint}
        templeMultiplier={templeMultiplier}
        pitchOffset={pitchOffset}
        liveOffsetY={liveOffsetY}
        liveOffsetZ={liveOffsetZ}
      />
    </group>
  );
}

/**
 * Transparent Three.js WebGL overlay aligned 1:1 with the webcam <video> frustum.
 */
export default function TryOnCanvas({
  poseRef,
  frame,
  color,
  lensTint,
  scalePct,
  noseOffsetX = 0,
  noseOffsetY,
  earDepthZ,
  templeMultiplier = 1.0,
  invertPitch = false,
  pitchOffset = -0.06,
  liveOffsetY = 0,
  liveOffsetZ = 0,
  occluderRadiusX = 0.46,
  onCanvasReady,
  className = "",
}) {
  const glRef = useRef(null);

  useEffect(() => {
    return () => {
      if (glRef.current) {
        try {
          glRef.current.dispose();
        } catch {
          // Ignore WebGL cleanup error if context already lost
        }
        glRef.current = null;
      }
    };
  }, []);

  return (
    <div className={`pointer-events-none absolute inset-0 z-20 ${className}`}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ fov: 45, near: 0.01, far: 100, position: [0, 0, 2] }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.sortObjects = true;
          glRef.current = gl;
          onCanvasReady?.(gl.domElement);
        }}
      >
        <ambientLight intensity={0.95} />
        <directionalLight position={[2.5, 3.5, 4]} intensity={1.5} />
        <directionalLight
          position={[-2.5, 1.5, 2]}
          intensity={0.75}
          color="#E0F2FE"
        />

        {/* Studio Environment lighting with procedural Lightformer fallback */}
        <EnvErrorBoundary
          fallback={
            <Environment resolution={128}>
              <Lightformer
                form="rect"
                intensity={2.2}
                color="#FFFFFF"
                position={[0, 4, 3]}
                scale={[6, 2, 1]}
              />
              <Lightformer
                form="rect"
                intensity={1.2}
                color="#E0F2FE"
                position={[-4, 1, 2]}
                scale={[3, 4, 1]}
              />
              <Lightformer
                form="rect"
                intensity={1.0}
                color="#FFFFFF"
                position={[4, 0, 2]}
                scale={[3, 4, 1]}
              />
            </Environment>
          }
        >
          <Suspense fallback={null}>
            <Environment preset="studio" resolution={128} />
          </Suspense>
        </EnvErrorBoundary>

        <TrackedGlassesRig
          poseRef={poseRef}
          frame={frame}
          color={color}
          lensTint={lensTint}
          scalePct={scalePct}
          noseOffsetX={noseOffsetX}
          noseOffsetY={noseOffsetY}
          earDepthZ={earDepthZ}
          templeMultiplier={templeMultiplier}
          invertPitch={invertPitch}
          pitchOffset={pitchOffset}
          liveOffsetY={liveOffsetY}
          liveOffsetZ={liveOffsetZ}
          occluderRadiusX={occluderRadiusX}
        />
      </Canvas>
    </div>
  );
}
