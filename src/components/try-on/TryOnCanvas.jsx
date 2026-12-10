"use client";

import React, { Component, Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import GlassesModel3D, {
  FaceContactShadows,
  HeadOccluder,
} from "@/components/try-on/GlassesModel3D";
import {
  OneEuroFilter,
  OneEuroQuaternionFilter,
} from "@/lib/oneEuroFilter";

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
}) {
  const rigRef = useRef(null);
  const occluderRef = useRef(null);
  const hasInitializedPoseRef = useRef(false);
  const lastSnapTokenRef = useRef(null);
  const { camera, size } = useThree();

  // One-Euro Filters for zero-jitter stillness & zero-lag fast head turns
  const filterX = useRef(new OneEuroFilter(1.2, 0.14));
  const filterY = useRef(new OneEuroFilter(1.2, 0.14));
  const filterZ = useRef(new OneEuroFilter(1.0, 0.1));
  const filterScale = useRef(new OneEuroFilter(1.1, 0.12));
  const filterQuat = useRef(new OneEuroQuaternionFilter(1.4, 0.2));

  const targetPos = useRef(new THREE.Vector3());
  const targetQuat = useRef(new THREE.Quaternion());
  const filteredQuat = useRef(new THREE.Quaternion());

  useFrame((_, delta) => {
    if (!rigRef.current) return;

    const pose = poseRef?.current;
    const frameScale = frame?.defaultScale ?? 1;
    const userScale = scalePct / 100;
    const offX = (frame?.offsetX ?? 0) + noseOffsetX * 0.012;
    const baseOffsetY = 0.015 + (frame?.offsetY ?? 0);
    const baseOffsetZ = -0.07;

    const aspect = size.width / Math.max(size.height, 1);
    const halfFovRad = THREE.MathUtils.degToRad((camera.fov || 45) * 0.5);

    if (pose) {
      // 1:1 PerspectiveCamera frustum projection at the real Z depth from MediaPipe's matrix
      const depthZ = pose.depthZ ?? 4.2;
      const frustumHeight = 2 * depthZ * Math.tan(halfFovRad);
      const frustumWidth = frustumHeight * aspect;

      const baseWorldWidth = Math.max(
        pose.faceWidthNorm * frustumWidth,
        0.4
      );
      const finalScale = baseWorldWidth * frameScale * userScale;

      const worldX = (pose.normX - 0.5) * frustumWidth + offX * finalScale;
      const worldY =
        (0.5 - pose.normY) * frustumHeight +
        baseOffsetY * finalScale +
        noseOffsetY * 0.012 * finalScale;
      const worldZ =
        -depthZ + baseOffsetZ * finalScale - earDepthZ * 0.015 * finalScale;

      if (pose.quaternion) {
        targetQuat.current.set(
          pose.quaternion[0],
          pose.quaternion[1],
          pose.quaternion[2],
          pose.quaternion[3]
        );
      }

      // Dynamically adapt HeadOccluder vertical height to landmark 10 <-> 152 ratio
      if (occluderRef.current && pose.headHeightRatio) {
        const heightScale = pose.headHeightRatio / 1.32;
        occluderRef.current.scale.set(1, heightScale, 1);
      }

      const isNewSnap =
        pose.snapToken != null && pose.snapToken !== lastSnapTokenRef.current;

      if (!hasInitializedPoseRef.current || isNewSnap) {
        hasInitializedPoseRef.current = true;
        lastSnapTokenRef.current = pose.snapToken ?? null;

        filterX.current.reset(worldX);
        filterY.current.reset(worldY);
        filterZ.current.reset(worldZ);
        filterScale.current.reset(finalScale);
        filterQuat.current.reset(targetQuat.current);

        rigRef.current.position.set(worldX, worldY, worldZ);
        rigRef.current.quaternion.copy(targetQuat.current);
        rigRef.current.scale.setScalar(finalScale);
        return;
      }

      targetPos.current.set(worldX, worldY, worldZ);
      rigRef.current.position.lerp(targetPos.current, 0.65);
      rigRef.current.quaternion.slerp(targetQuat.current, 0.55);

      const nextScale = THREE.MathUtils.lerp(
        rigRef.current.scale.x,
        finalScale,
        0.6
      );
      rigRef.current.scale.setScalar(nextScale);
    } else {
      hasInitializedPoseRef.current = false;
      const depthZ = 4.2;
      const frustumHeight = 2 * depthZ * Math.tan(halfFovRad);
      const fallbackScale = 1.45 * frameScale * userScale;

      const fx = filterX.current.filter(offX, delta);
      const fy = filterY.current.filter(
        0.08 * frustumHeight + baseOffsetY * fallbackScale + noseOffsetY * 0.012,
        delta
      );
      const fz = filterZ.current.filter(-depthZ, delta);
      const fs = filterScale.current.filter(fallbackScale, delta);
      targetQuat.current.identity();
      filterQuat.current.filter(targetQuat.current, delta, filteredQuat.current);

      rigRef.current.position.set(fx, fy, fz);
      rigRef.current.quaternion.copy(filteredQuat.current);
      rigRef.current.scale.setScalar(fs);
    }
  });

  return (
    <group ref={rigRef}>
      <group ref={occluderRef}>
        <HeadOccluder />
      </group>
      <FaceContactShadows />
      <GlassesModel3D
        frame={frame}
        color={color}
        lensTint={lensTint}
        templeMultiplier={templeMultiplier}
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
        camera={{ position: [0, 0, 0], fov: 45, near: 0.1, far: 50 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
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
        />
      </Canvas>
    </div>
  );
}
