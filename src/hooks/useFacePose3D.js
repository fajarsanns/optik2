"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  analyzeFaceShape,
  computeFacePoseFromMatrix,
} from "@/lib/faceShapeAnalyzer";

const WASM_BASE_URL = "/mediapipe/wasm";
const FACE_LANDMARKER_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

// Module-level Singleton Cache so FaceLandmarker stays warm across modal/mode switches
let cachedLandmarker = null;
let landmarkerPromise = null;
let activeRunningMode = "VIDEO";

/**
 * Filters out MediaPipe WASM's harmless C++ stdout/stderr INFO/WARN messages
 * ("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.") so Next.js dev overlay
 * does not flag them as a runtime error, while keeping all real errors intact.
 */
function shouldIgnoreTFLiteNoise(args) {
  const combined = args
    .map((a) => (typeof a === "string" ? a : String(a ?? "")))
    .join(" ")
    .trimStart();
  return (
    combined.includes("Created TensorFlow Lite XNNPACK delegate") ||
    combined.includes("INFO: Created TensorFlow Lite") ||
    combined.startsWith("INFO:")
  );
}

// Install this before MediaPipe is dynamically imported. Its WASM runtime can
// retain console methods during initialization, so swapping them only around
// detectForVideo() is too late to filter the benign startup message reliably.
if (typeof window !== "undefined" && !window.__optikTFLiteNoiseFiltered) {
  window.__optikTFLiteNoiseFiltered = true;
  const originalError = console.error;
  const originalWarn = console.warn;
  console.error = (...args) => {
    if (!shouldIgnoreTFLiteNoise(args)) originalError.apply(console, args);
  };
  console.warn = (...args) => {
    if (!shouldIgnoreTFLiteNoise(args)) originalWarn.apply(console, args);
  };
}

/**
 * Initializes and caches MediaPipe Tasks Vision FaceLandmarker (GPU delegate + 4x4 transformation matrixes).
 */
export async function warmupFaceMeshDetector(targetMode = "VIDEO") {
  if (cachedLandmarker) {
    if (activeRunningMode !== targetMode) {
      await cachedLandmarker.setOptions({ runningMode: targetMode });
      activeRunningMode = targetMode;
    }
    return cachedLandmarker;
  }

  if (landmarkerPromise) {
    const instance = await landmarkerPromise;
    if (activeRunningMode !== targetMode) {
      await instance.setOptions({ runningMode: targetMode });
      activeRunningMode = targetMode;
    }
    return instance;
  }

  landmarkerPromise = (async () => {
    const vision = await import("@mediapipe/tasks-vision");
    const filesetResolver = await vision.FilesetResolver.forVisionTasks(
      WASM_BASE_URL
    );

    const createWithDelegate = async (delegate) =>
      vision.FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: FACE_LANDMARKER_MODEL_URL,
          delegate,
        },
        runningMode: targetMode,
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });

    let landmarker;
    try {
      landmarker = await createWithDelegate("GPU");
    } catch {
      landmarker = await createWithDelegate("CPU");
    }

    activeRunningMode = targetMode;
    cachedLandmarker = landmarker;
    return landmarker;
  })();

  try {
    return await landmarkerPromise;
  } catch (err) {
    landmarkerPromise = null;
    throw err;
  }
}

const VOTE_TARGET_FRAMES = 15;

/**
 * Custom hook powered by @mediapipe/tasks-vision FaceLandmarker:
 * - Uses native 4x4 facialTransformationMatrixes + landmark 168 frustum projection
 * - Syncs with video.requestVideoFrameCallback (fallback requestAnimationFrame)
 * - Emits snapToken after >3 lost frames and locks face shape via 15-frame voting
 */
export function useFacePose3D({
  videoRef,
  imageRef,
  mode = "studio", // "studio" | "webcam" | "photo"
  mirrored = true,
  active = true,
}) {
  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "ready" | "error"
  const [errorMessage, setErrorMessage] = useState("");
  const [hasFace, setHasFace] = useState(false);
  const [faceAnalysis, setFaceAnalysis] = useState(null);

  const poseRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(null);
  const rvfcRef = useRef(null);
  const timerRef = useRef(null);
  const lastVideoTimeRef = useRef(-1);
  const lastTimestampMsRef = useRef(0);
  const hasFaceRef = useRef(false);
  const lostTrackingFramesRef = useRef(0);
  const needsSnapRef = useRef(true);
  const snapTokenRef = useRef(0);
  const lastWarnTimeRef = useRef(0);

  // 15-frame voting state to lock face shape classification without flickering
  const votesRef = useRef([]);
  const lockedAnalysisRef = useRef(null);

  const stopLoop = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (rvfcRef.current !== null && videoRef?.current?.cancelVideoFrameCallback) {
      try {
        videoRef.current.cancelVideoFrameCallback(rvfcRef.current);
      } catch {
        // Ignore if video element already unmounted
      }
      rvfcRef.current = null;
    }
    poseRef.current = null;
    hasFaceRef.current = false;
    lostTrackingFramesRef.current = 0;
    needsSnapRef.current = true;
    lastVideoTimeRef.current = -1;
    votesRef.current = [];
    lockedAnalysisRef.current = null;
  }, [videoRef]);

  // Attach cached FaceLandmarker when webcam or photo mode becomes active
  useEffect(() => {
    if (!active || mode === "studio") {
      stopLoop();
      return;
    }

    let cancelled = false;
    const targetMode = mode === "photo" ? "IMAGE" : "VIDEO";

    async function attachLandmarker() {
      await Promise.resolve();
      if (cancelled) return;

      if (!cachedLandmarker) {
        setStatus("loading");
      }
      setErrorMessage("");
      setHasFace(false);
      setFaceAnalysis(null);
      poseRef.current = null;
      hasFaceRef.current = false;
      lostTrackingFramesRef.current = 0;
      needsSnapRef.current = true;
      lastVideoTimeRef.current = -1;
      votesRef.current = [];
      lockedAnalysisRef.current = null;

      try {
        const landmarker = await warmupFaceMeshDetector(targetMode);
        if (cancelled) return;
        landmarkerRef.current = landmarker;
        setStatus("ready");
      } catch (err) {
        if (!cancelled) {
          console.error("[useFacePose3D] Failed initializing FaceLandmarker:", err);
          setStatus("error");
          setErrorMessage(
            "Gagal memuat model AI FaceLandmarker. Pastikan koneksi internet & WebGL aktif."
          );
        }
      }
    }

    attachLandmarker();
    return () => {
      cancelled = true;
      stopLoop();
    };
  }, [active, mode, stopLoop]);

  // Real-time estimation loop using MediaPipe FaceLandmarker
  useEffect(() => {
    if (!active || status !== "ready" || !landmarkerRef.current) return;

    let cancelled = false;
    const videoEl = videoRef?.current;

    const processVotes = (landmarks) => {
      if (lockedAnalysisRef.current) return;
      const sample = analyzeFaceShape(landmarks);
      if (!sample) return;

      votesRef.current.push(sample);

      if (votesRef.current.length === 1) {
        setFaceAnalysis(sample);
      }

      if (votesRef.current.length >= VOTE_TARGET_FRAMES) {
        const counts = {};
        for (const v of votesRef.current) {
          counts[v.faceShape] = (counts[v.faceShape] || 0) + 1;
        }
        let bestShape = sample.faceShape;
        let maxCount = 0;
        for (const [shape, count] of Object.entries(counts)) {
          if (count > maxCount) {
            maxCount = count;
            bestShape = shape;
          }
        }
        const winningSample =
          votesRef.current.find((v) => v.faceShape === bestShape) || sample;
        lockedAnalysisRef.current = winningSample;
        setFaceAnalysis(winningSample);
      }
    };

    const estimateLoop = async () => {
      if (cancelled || !landmarkerRef.current) return;
      const cycleStart = performance.now();

      try {
        if (mode === "webcam") {
          const video = videoRef?.current;
          if (
            video &&
            video.readyState >= 2 &&
            video.videoWidth > 0 &&
            video.videoHeight > 0 &&
            video.currentTime !== lastVideoTimeRef.current
          ) {
            lastVideoTimeRef.current = video.currentTime;
            const nowMs = Math.max(
              Math.round(performance.now()),
              lastTimestampMsRef.current + 1
            );
            lastTimestampMsRef.current = nowMs;

            const result = landmarkerRef.current.detectForVideo(video, nowMs);
            const landmarks = result?.faceLandmarks?.[0];

            if (!cancelled && landmarks && landmarks.length >= 468) {
              const nextPose = computeFacePoseFromMatrix({
                landmarks,
                mediaWidth: video.videoWidth,
                mediaHeight: video.videoHeight,
                mirrored,
                containerWidth: video.clientWidth,
                containerHeight: video.clientHeight,
              });

              if (nextPose) {
                if (needsSnapRef.current || lostTrackingFramesRef.current > 3) {
                  snapTokenRef.current += 1;
                  nextPose.snapToken = snapTokenRef.current;
                  needsSnapRef.current = false;
                }
                lostTrackingFramesRef.current = 0;

                poseRef.current = nextPose;
                if (!hasFaceRef.current) {
                  hasFaceRef.current = true;
                  setHasFace(true);
                }
              }

              processVotes(landmarks);
            } else if (!cancelled) {
              lostTrackingFramesRef.current += 1;
              // Hold last pose during brief 1-3+ transition frames on fast head turns
              // so the glasses never jump to (0, 0, 0)
              if (lostTrackingFramesRef.current > 10) {
                needsSnapRef.current = true;
                if (hasFaceRef.current) {
                  hasFaceRef.current = false;
                  setHasFace(false);
                }
              }
            }
          }
        } else if (mode === "photo") {
          const img = imageRef?.current;
          if (
            img &&
            img.complete &&
            img.naturalWidth > 0 &&
            img.naturalHeight > 0
          ) {
            const result = landmarkerRef.current.detect(img);
            const landmarks = result?.faceLandmarks?.[0];

            if (!cancelled && landmarks && landmarks.length >= 468) {
              const nextPose = computeFacePoseFromMatrix({
                landmarks,
                mediaWidth: img.naturalWidth,
                mediaHeight: img.naturalHeight,
                mirrored: false,
                containerWidth: img.clientWidth,
                containerHeight: img.clientHeight,
              });

              if (nextPose) {
                snapTokenRef.current += 1;
                nextPose.snapToken = snapTokenRef.current;
                poseRef.current = nextPose;
                hasFaceRef.current = true;
                setHasFace(true);
              }

              const analysis = analyzeFaceShape(landmarks);
              if (analysis) {
                lockedAnalysisRef.current = analysis;
                setFaceAnalysis(analysis);
              }
            }
          }
        }
      } catch (err) {
        const now = performance.now();
        if (now - lastWarnTimeRef.current > 3000) {
          lastWarnTimeRef.current = now;
          console.warn("[useFacePose3D] FaceLandmarker frame skipped:", err);
        }
      } finally {
        if (!cancelled && mode === "webcam") {
          const elapsed = performance.now() - cycleStart;
          const waitMs = Math.max(8, 33 - elapsed);
          timerRef.current = setTimeout(() => {
            timerRef.current = null;
            if (cancelled) return;
            const video = videoRef?.current;
            if (video && typeof video.requestVideoFrameCallback === "function") {
              rvfcRef.current = video.requestVideoFrameCallback(() => {
                rvfcRef.current = null;
                estimateLoop();
              });
            } else {
              rafRef.current = requestAnimationFrame(estimateLoop);
            }
          }, waitMs);
        }
      }
    };

    if (mode === "webcam") {
      const video = videoRef?.current;
      if (video && typeof video.requestVideoFrameCallback === "function") {
        rvfcRef.current = video.requestVideoFrameCallback(() => {
          rvfcRef.current = null;
          estimateLoop();
        });
      } else {
        rafRef.current = requestAnimationFrame(estimateLoop);
      }
    } else if (mode === "photo") {
      const img = imageRef?.current;
      if (img && !img.complete) {
        const onLoad = () => estimateLoop();
        img.addEventListener("load", onLoad, { once: true });
        return () => {
          cancelled = true;
          img.removeEventListener("load", onLoad);
        };
      }
      estimateLoop();
    }

    return () => {
      cancelled = true;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (rvfcRef.current !== null && videoEl?.cancelVideoFrameCallback) {
        try {
          videoEl.cancelVideoFrameCallback(rvfcRef.current);
        } catch {
          // Ignore cleanup if video unmounted
        }
        rvfcRef.current = null;
      }
    };
  }, [active, status, mode, mirrored, videoRef, imageRef]);

  const isTrackingActive = active && mode !== "studio";

  return {
    status: isTrackingActive ? status : "idle",
    errorMessage: isTrackingActive ? errorMessage : "",
    hasFace: isTrackingActive ? hasFace : false,
    poseRef,
    faceAnalysis: isTrackingActive ? faceAnalysis : null,
    disposeDetector: stopLoop,
  };
}
