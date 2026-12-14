"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Check,
  ChevronDown,
  Eye,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShoppingBag,
  SlidersHorizontal,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import SpatialFaceBust from "@/components/ui/SpatialFaceBust";
import EyewearRenderer from "@/components/ui/EyewearRenderer";
import TryOnCanvas from "@/components/try-on/TryOnCanvas";
import { preloadGlassesModel } from "@/components/try-on/GlassesModel3D";
import { useFacePose3D } from "@/hooks/useFacePose3D";
import { FACE_UI_TO_ENUM } from "@/lib/frameMapper";
import { LENS_OPTIONS, STUDIO_MODELS } from "@/lib/mock-frames";
import { cn, formatRupiah, SPRING_TRANSITION } from "@/lib/utils";

const FACE_SHAPE_OPTIONS = [
  { value: "AUTO", label: "Deteksi AI Otomatis", shortLabel: "Auto AI" },
  { value: "OVAL", label: "Oval", shortLabel: "Oval" },
  { value: "ROUND", label: "Bulat (Round)", shortLabel: "Bulat" },
  { value: "SQUARE", label: "Kotak (Square)", shortLabel: "Kotak" },
  { value: "HEART", label: "Hati (Heart)", shortLabel: "Hati" },
  { value: "OBLONG", label: "Panjang (Oblong)", shortLabel: "Panjang" },
];

const ENUM_TO_READABLE_SHAPE = {
  OVAL: "Oval",
  ROUND: "Bulat",
  SQUARE: "Kotak",
  HEART: "Hati",
  OBLONG: "Panjang",
};

function getFrameRecommendationRank(frame, faceShapeEnum) {
  if (!frame || !faceShapeEnum) return 0;
  const shapes = Array.isArray(frame.recommendedFaceShapes) && frame.recommendedFaceShapes.length > 0
    ? frame.recommendedFaceShapes.map((s) => String(s).toUpperCase())
    : (frame.recommendedFaces || []).map((s) => FACE_UI_TO_ENUM[s] || String(s).toUpperCase());

  if (shapes[0] === faceShapeEnum) return 2;
  if (shapes.includes(faceShapeEnum)) return 1;
  if (faceShapeEnum === "OBLONG" && shapes.includes("OVAL")) return 1;
  return 0;
}

const LEGACY_FRAME_ALIASES = {
  "kejora-crown-panto": "OPT-PNT-001",
  "aether-panto": "OPT-PNT-001",
  "lumina-square": "OPT-REC-002",
  "halo-round": "OPT-RND-003",
  "velvet-contour": "OPT-CAT-004",
  "zenith-browline": "OPT-CLB-005",
  "forma-hex": "OPT-GEO-006",
  "aero-navigator": "OPT-AVT-007",
  "pure-air-oval": "OPT-RML-008",
};

function matchesFrameIdentifier(frame, targetId) {
  if (!frame || !targetId) return false;
  const aliasSku = LEGACY_FRAME_ALIASES[targetId];
  return (
    frame.id === targetId ||
    frame.slug === targetId ||
    frame.sku === targetId ||
    (aliasSku && frame.sku === aliasSku)
  );
}

export default function SpatialTryOnStudio({
  frames: propFrames = [],
  initialFrameId,
  initialColorIdx = 0,
  onAddToCart,
  onFrameCalibrationSaved,
  isModal = false,
  onClose,
}) {
  const [fetchedFrames, setFetchedFrames] = useState([]);
  const [brokenThumbs, setBrokenThumbs] = useState({});

  // Always sync with live MySQL frames (GET /api/frames?isActive=true), using propFrames immediately while loading
  useEffect(() => {
    let cancelled = false;
    async function syncActiveFrames() {
      try {
        const res = await fetch("/api/frames?isActive=true", {
          cache: "no-store",
        });
        const json = await res.json();
        if (!cancelled && json?.success && Array.isArray(json.data) && json.data.length > 0) {
          setFetchedFrames(json.data);
        }
      } catch {
        // Keep propFrames if network/API is unavailable
      }
    }
    syncActiveFrames();
    return () => {
      cancelled = true;
    };
  }, []);

  const rawFrames = useMemo(
    () => (fetchedFrames.length > 0 ? fetchedFrames : propFrames),
    [fetchedFrames, propFrames]
  );

  const [faceShapeMode, setFaceShapeMode] = useState("AUTO"); // "AUTO" | "OVAL" | "ROUND" | "SQUARE" | "HEART" | "OBLONG"
  const [carouselFilterMode, setCarouselFilterMode] = useState("ALL"); // "ALL" | "RECOMMENDED"
  const [selectedFrameId, setSelectedFrameId] = useState(
    () => initialFrameId || propFrames[0]?.id || ""
  );
  const [selectedColorIdx, setSelectedColorIdx] = useState(initialColorIdx);
  const [selectedLensId, setSelectedLensId] = useState("normal");

  // Studio preset vs Live Webcam state
  const [modelIdx, setModelIdx] = useState(0);
  const [showMesh, setShowMesh] = useState(true);
  const [showAnalysisCard, setShowAnalysisCard] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [inspectorTab, setInspectorTab] = useState("kalibrasi"); // "kalibrasi" | "lensa"

  // 3D Spatial Calibration controls
  const [scalePct, setScalePct] = useState(100);
  const [noseOffsetX, setNoseOffsetX] = useState(0); // -15 to +15
  const [noseOffsetY, setNoseOffsetY] = useState(0); // -18 to +18
  const [earDepthZ, setEarDepthZ] = useState(0); // -15 to +15
  const [templePct, setTemplePct] = useState(100); // 85 to 115
  const [invertPitch, setInvertPitch] = useState(false);
  const [pitchOffset, setPitchOffset] = useState(-0.06);
  const [liveOffsetY, setLiveOffsetY] = useState(0);
  const [liveOffsetZ, setLiveOffsetZ] = useState(0);
  const [occluderRadiusX, setOccluderRadiusX] = useState(0.46);
  const [calibrationSaving, setCalibrationSaving] = useState(false);
  const [calibrationNotice, setCalibrationNotice] = useState(null);

  // Face Scan API logging & recommendations state
  const [scanLogging, setScanLogging] = useState(false);
  const [scanRecommendations, setScanRecommendations] = useState([]);
  const [scanNotice, setScanNotice] = useState("");
  const lastLoggedShapeRef = useRef("");

  // Direct Studio POS Order state ("Pesan Frame Ini" -> POST /api/orders)
  const [orderForm, setOrderForm] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    prescriptionNote: "",
  });
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [orderError, setOrderError] = useState("");

  // Webcam & Photo Fallback state
  const [useLiveCamera, setUseLiveCamera] = useState(false);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState("");
  const [facingMode, setFacingMode] = useState("user");
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const imageRef = useRef(null);
  const photoInputRef = useRef(null);
  const streamRef = useRef(null);
  const threeCanvasRef = useRef(null);
  const viewportRef = useRef(null);

  // Shutter snapshot feedback
  const [shutterFlash, setShutterFlash] = useState(false);
  const [lastSnapshot, setLastSnapshot] = useState(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Horizontal Snap-Carousel refs
  const dialRef = useRef(null);
  const itemRefs = useRef([]);
  const isProgrammaticScroll = useRef(false);

  const activeLens =
    LENS_OPTIONS.find((l) => l.id === selectedLensId) || LENS_OPTIONS[0];
  const activeModel = STUDIO_MODELS[modelIdx] || STUDIO_MODELS[0];

  const trackingMode = useLiveCamera
    ? "webcam"
    : uploadedPhotoUrl
    ? "photo"
    : "studio";

  const {
    status: aiStatus,
    errorMessage: aiError,
    hasFace,
    poseRef,
    faceAnalysis: liveAnalysis,
  } = useFacePose3D({
    videoRef,
    imageRef,
    mode: trackingMode,
    mirrored: useLiveCamera && facingMode === "user",
    active: true,
  });

  const displayAnalysis =
    trackingMode !== "studio" && liveAnalysis ? liveAnalysis : activeModel;

  // Active face shape enum: locked to manual selection if user picked one, otherwise follows AI detection
  const activeFaceShapeEnum = useMemo(() => {
    if (faceShapeMode !== "AUTO") return faceShapeMode;
    const rawUiShape = displayAnalysis?.faceShape || "Oval";
    return FACE_UI_TO_ENUM[rawUiShape] || "OVAL";
  }, [faceShapeMode, displayAnalysis?.faceShape]);

  const activeFaceOption = useMemo(
    () =>
      FACE_SHAPE_OPTIONS.find((o) => o.value === faceShapeMode) ||
      FACE_SHAPE_OPTIONS[0],
    [faceShapeMode]
  );

  const activeFaceReadableLabel =
    ENUM_TO_READABLE_SHAPE[activeFaceShapeEnum] || "Oval";

  // Sort ALL frames so recommended frames for activeFaceShapeEnum appear first on the left
  const allSortedFrames = useMemo(() => {
    return rawFrames
      .map((frame, originalIdx) => ({
        frame,
        originalIdx,
        rank: getFrameRecommendationRank(frame, activeFaceShapeEnum),
      }))
      .sort((a, b) => b.rank - a.rank || a.originalIdx - b.originalIdx)
      .map((entry) => entry.frame);
  }, [rawFrames, activeFaceShapeEnum]);

  const recommendedFrames = useMemo(
    () =>
      allSortedFrames.filter(
        (frame) => getFrameRecommendationRank(frame, activeFaceShapeEnum) > 0
      ),
    [allSortedFrames, activeFaceShapeEnum]
  );

  const frames =
    carouselFilterMode === "RECOMMENDED" && recommendedFrames.length > 0
      ? recommendedFrames
      : allSortedFrames;

  const resolvedFrameIdx = frames.findIndex((f) =>
    matchesFrameIdentifier(f, selectedFrameId)
  );
  const activeFrameIdx = resolvedFrameIdx >= 0 ? resolvedFrameIdx : 0;
  const activeFrame = frames[activeFrameIdx] || frames[0];
  useEffect(() => {
    preloadGlassesModel(activeFrame?.model3dUrl || activeFrame?.modelUrl);
  }, [activeFrame?.model3dUrl, activeFrame?.modelUrl]);
  const activeFrameRecommended =
    getFrameRecommendationRank(activeFrame, activeFaceShapeEnum) > 0;

  const setActiveFrameIdx = useCallback(
    (idx) => {
      const target = frames[idx];
      if (target?.id) {
        preloadGlassesModel(target.model3dUrl || target.modelUrl);
        setSelectedFrameId(target.id);
      }
    },
    [frames]
  );

  const safeColorIdx =
    selectedColorIdx < (activeFrame?.colors?.length || 1)
      ? selectedColorIdx
      : 0;
  const activeColor =
    activeFrame?.colors?.[safeColorIdx] || activeFrame?.colors?.[0];

  const totalPrice = (activeFrame?.price || 0) + (activeLens?.priceAdd || 0);

  // Scroll dial item to center (DOM synchronization)
  const scrollToDialIndex = useCallback((idx) => {
    const el = itemRefs.current[idx];
    if (!el || !dialRef.current) return;
    isProgrammaticScroll.current = true;
    const container = dialRef.current;
    const targetLeft =
      el.offsetLeft - container.clientWidth / 2 + el.clientWidth / 2;
    container.scrollTo({ left: targetLeft, behavior: "smooth" });
    setTimeout(() => {
      isProgrammaticScroll.current = false;
    }, 380);
  }, []);

  const initialIndex = Math.max(
    0,
    frames.findIndex((f) =>
      matchesFrameIdentifier(f, initialFrameId || frames[0]?.id)
    )
  );

  // Center the initial frame in the horizontal dial on mount
  useEffect(() => {
    scrollToDialIndex(initialIndex);
  }, [initialIndex, scrollToDialIndex]);

  const handleSelectFaceShapeMode = useCallback(
    (nextMode) => {
      setFaceShapeMode(nextMode);
      const nextEnum =
        nextMode === "AUTO"
          ? FACE_UI_TO_ENUM[displayAnalysis?.faceShape || "Oval"] || "OVAL"
          : nextMode;

      const sortedNext = rawFrames
        .map((frame, originalIdx) => ({
          frame,
          originalIdx,
          rank: getFrameRecommendationRank(frame, nextEnum),
        }))
        .sort((a, b) => b.rank - a.rank || a.originalIdx - b.originalIdx);

      if (sortedNext[0]?.frame?.id) {
        setSelectedFrameId(sortedNext[0].frame.id);
      }
      scrollToDialIndex(0);
    },
    [displayAnalysis.faceShape, rawFrames, scrollToDialIndex]
  );

  // Escape key closes open popovers first, then modal
  useEffect(() => {
    if (!isModal) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (showInspector) setShowInspector(false);
        else if (showAnalysisCard) setShowAnalysisCard(false);
        else onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModal, showInspector, showAnalysisCard, onClose]);

  // Stop webcam stream helper (clears both streamRef and video.srcObject to prevent NotReadableError)
  const stopCameraStream = useCallback(() => {
    const videoEl = videoRef.current;
    const videoStream =
      videoEl && videoEl.srcObject instanceof MediaStream ? videoEl.srcObject : null;

    if (videoStream) {
      videoStream.getTracks().forEach((track) => track.stop());
      videoEl.srcObject = null;
    }

    if (streamRef.current) {
      if (streamRef.current !== videoStream) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      streamRef.current = null;
    }
  }, []);

  // Start or restart webcam when useLiveCamera or facingMode changes
  useEffect(() => {
    if (!useLiveCamera) {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    async function startStream() {
      setCameraError("");
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          const unsupportedErr = new Error(
            "navigator.mediaDevices.getUserMedia tidak tersedia di browser/konteks ini."
          );
          unsupportedErr.name = "NotSupportedError";
          throw unsupportedErr;
        }

        // Always stop any previous stream tracks before opening a new stream (React Strict Mode safe)
        stopCameraStream();

        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode,
              width: { ideal: 640 },
              height: { ideal: 480 },
            },
            audio: false,
          });
        } catch (primaryErr) {
          if (
            primaryErr?.name === "NotAllowedError" ||
            primaryErr?.name === "PermissionDeniedError"
          ) {
            throw primaryErr;
          }

          // Brief delay so Windows/Chrome driver releases any previous Strict Mode handle
          await new Promise((r) => setTimeout(r, 250));
          if (cancelled) return;

          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } catch (fallbackErr) {
            // Try other available videoinput devices (e.g., if default is an inactive virtual cam / IR cam)
            if (navigator.mediaDevices.enumerateDevices) {
              const devices = await navigator.mediaDevices.enumerateDevices();
              const videoInputs = devices.filter(
                (d) => d.kind === "videoinput" && d.deviceId
              );
              for (const device of videoInputs) {
                if (cancelled) return;
                try {
                  stream = await navigator.mediaDevices.getUserMedia({
                    video: { deviceId: { exact: device.deviceId } },
                    audio: false,
                  });
                  if (stream) break;
                } catch {
                  // Continue trying next camera device
                }
              }
            }
            if (!stream) {
              throw fallbackErr;
            }
          }
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          const videoEl = videoRef.current;
          videoEl.srcObject = stream;
          videoEl.onloadedmetadata = () => {
            if (videoEl.videoWidth > 0) {
              videoEl.width = videoEl.videoWidth;
              videoEl.height = videoEl.videoHeight;
            }
            videoEl.play().catch(() => {});
          };
          await videoEl.play().catch(() => {});
        }
      } catch (err) {
        if (!cancelled) {
          const errName = err?.name || "CameraError";
          const errMessage =
            err?.message || "Perangkat kamera tidak dapat diakses.";
          const hint =
            errName === "NotReadableError"
              ? " Tutup aplikasi lain yang memakai kamera (Zoom/Meet/OBS/Camera) atau cek privasi kamera Windows."
              : "";
          setCameraError(
            `Kamera gagal (${errName}: ${errMessage}).${hint} Menampilkan Studio Biometric AI.`
          );
          setUseLiveCamera(false);
        }
      }
    }

    startStream();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [useLiveCamera, facingMode, stopCameraStream]);

  // Detect centered frame automatically on horizontal drag/scroll
  const handleDialScroll = () => {
    if (isProgrammaticScroll.current || !dialRef.current) return;
    const container = dialRef.current;
    const center = container.scrollLeft + container.clientWidth / 2;

    let closestIdx = activeFrameIdx;
    let minDistance = Infinity;

    itemRefs.current.forEach((el, idx) => {
      if (!el) return;
      const elCenter = el.offsetLeft + el.clientWidth / 2;
      const dist = Math.abs(center - elCenter);
      if (dist < minDistance) {
        minDistance = dist;
        closestIdx = idx;
      }
    });

    if (closestIdx !== activeFrameIdx) {
      setActiveFrameIdx(closestIdx);
    }
  };

  // Flip camera or toggle studio face shape preset
  const handleFlipCamera = () => {
    if (useLiveCamera) {
      setFacingMode((prev) => (prev === "user" ? "environment" : "user"));
    } else {
      setModelIdx((prev) => (prev + 1) % STUDIO_MODELS.length);
    }
  };

  // Handle fallback photo upload
  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setUseLiveCamera(false);
        setUploadedPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Classic iOS Shutter Snapshot (composites webcam/photo + Three.js 3D canvas & downloads .png)
  const handleTakeSnapshot = () => {
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 220);

    try {
      const containerEl = viewportRef.current;
      const threeEl = threeCanvasRef.current;
      const mediaEl =
        trackingMode === "webcam"
          ? videoRef.current
          : trackingMode === "photo"
          ? imageRef.current
          : null;

      if (containerEl && threeEl && mediaEl) {
        const w = containerEl.clientWidth || 720;
        const h = containerEl.clientHeight || 670;
        const outCanvas = document.createElement("canvas");
        outCanvas.width = w;
        outCanvas.height = h;
        const ctx = outCanvas.getContext("2d");

        if (ctx) {
          const mediaW =
            trackingMode === "webcam"
              ? mediaEl.videoWidth
              : mediaEl.naturalWidth;
          const mediaH =
            trackingMode === "webcam"
              ? mediaEl.videoHeight
              : mediaEl.naturalHeight;

          if (mediaW > 0 && mediaH > 0) {
            const scale = Math.max(w / mediaW, h / mediaH);
            const drawW = mediaW * scale;
            const drawH = mediaH * scale;
            const dx = (w - drawW) / 2;
            const dy = (h - drawH) / 2;

            ctx.save();
            if (trackingMode === "webcam" && facingMode === "user") {
              ctx.translate(w, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(mediaEl, dx, dy, drawW, drawH);
            ctx.restore();
          }

          // Composite transparent Three.js 3D glasses layer on top
          ctx.drawImage(threeEl, 0, 0, w, h);

          const dataUrl = outCanvas.toDataURL("image/png");
          const link = document.createElement("a");
          link.href = dataUrl;
          link.download = `kejora-tryon-${activeFrame?.id || "frame"}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      }
    } catch {
      // Fallback safely to toast feedback if canvas export is blocked
    }

    const now = new Date();
    const timeLabel = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    setLastSnapshot({
      frameName: activeFrame?.name,
      colorName: activeColor?.name,
      lensName: activeLens?.name,
      faceShape: displayAnalysis.faceShape,
      timestamp: timeLabel,
    });
  };

  const handleResetCalibration = () => {
    setScalePct(100);
    setNoseOffsetX(0);
    setNoseOffsetY(0);
    setEarDepthZ(0);
    setTemplePct(100);
    setInvertPitch(false);
    setPitchOffset(-0.06);
    setLiveOffsetY(0);
    setLiveOffsetZ(0);
    setOccluderRadiusX(0.46);
    setCalibrationNotice(null);
  };

  // PATCH /api/frames/[id]/calibration — save current 3D slider offsets as new DB default
  const handleSaveDefaultCalibration = async () => {
    if (!activeFrame || calibrationSaving) return;
    setCalibrationSaving(true);
    setCalibrationNotice(null);

    const baseScale = activeFrame.defaultScale ?? 1.0;
    const baseOffX = activeFrame.offsetX ?? 0.0;
    const baseOffY = activeFrame.offsetY ?? 0.0;
    const baseOffZ = activeFrame.offsetZ ?? 0.0;
    const rawBaseTemple = Number(activeFrame.templeLength ?? 1.0);
    const baseTemple = rawBaseTemple > 10 ? rawBaseTemple / 145 : rawBaseTemple;

    const payload = {
      defaultScale: Number((baseScale * (scalePct / 100)).toFixed(4)),
      offsetX: Number((baseOffX + noseOffsetX * 0.012).toFixed(4)),
      offsetY: Number((baseOffY + noseOffsetY * 0.012).toFixed(4)),
      offsetZ: Number((baseOffZ - earDepthZ * 0.015).toFixed(4)),
      templeLength: Number((baseTemple * (templePct / 100)).toFixed(4)),
    };

    try {
      const targetId = activeFrame.id || activeFrame.slug || activeFrame.sku;
      const res = await fetch(
        `/api/frames/${encodeURIComponent(targetId)}/calibration`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();

      if (res.ok && json.success) {
        onFrameCalibrationSaved?.(json.data);
        setScalePct(100);
        setNoseOffsetX(0);
        setNoseOffsetY(0);
        setEarDepthZ(0);
        setTemplePct(100);
        setCalibrationNotice({
          type: "success",
          text: "Kalibrasi 3D default berhasil disimpan ke MySQL.",
        });
      } else {
        setCalibrationNotice({
          type: "warning",
          text: json.message || "Gagal menyimpan kalibrasi ke database.",
        });
      }
    } catch {
      setCalibrationNotice({
        type: "warning",
        text: "Gagal menghubungi endpoint kalibrasi.",
      });
    } finally {
      setCalibrationSaving(false);
    }
  };

  // POST /api/face-scans — persist AI face scan analysis & get top 3 recommended frames
  const handleSaveFaceScan = useCallback(
    async (analysisToLog) => {
      const target = analysisToLog || displayAnalysis;
      if (!target || scanLogging) return;
      setScanLogging(true);
      setScanNotice("");

      let sessionId = "optik-guest";
      try {
        const stored = window.localStorage.getItem("optik_session_id");
        if (stored) {
          sessionId = stored;
        } else {
          sessionId = `sess-${Math.random().toString(36).slice(2, 10)}`;
          window.localStorage.setItem("optik_session_id", sessionId);
        }
      } catch {
        // Ignore localStorage restrictions
      }

      try {
        const res = await fetch("/api/face-scans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            detectedFaceShape: target.faceShape,
            confidenceScore:
              target.confidenceScore ?? Number(((target.matchScore || 96) / 100).toFixed(2)),
            faceMetrics: target.faceMetrics || {
              faceLength: 188.4,
              foreheadWidth: 126.0,
              cheekboneWidth: target.bizygomaticMm || 134.2,
              jawWidth: 112.5,
            },
            triedFrameId: activeFrame?.id || null,
          }),
        });
        const json = await res.json();
        if (json.recommendations) {
          setScanRecommendations(json.recommendations);
        }
        setScanNotice(
          json.persisted
            ? "Tersimpan ke FaceScanLog MySQL"
            : "Rekomendasi AI siap (mode lokal)"
        );
      } catch {
        setScanNotice("Gagal memuat rekomendasi server.");
      } finally {
        setScanLogging(false);
      }
    },
    [activeFrame, displayAnalysis, scanLogging]
  );

  // Automatically log once when live TensorFlow detects a new face shape
  useEffect(() => {
    if (
      trackingMode !== "studio" &&
      liveAnalysis?.faceShape &&
      lastLoggedShapeRef.current !== liveAnalysis.faceShape
    ) {
      lastLoggedShapeRef.current = liveAnalysis.faceShape;
      handleSaveFaceScan(liveAnalysis);
    }
  }, [trackingMode, liveAnalysis, handleSaveFaceScan]);

  // POST /api/orders — direct order submission from Studio 3D Drawer ("Pesan Frame Ini")
  const handleSubmitDirectOrder = async (e) => {
    e.preventDefault();
    if (!activeFrame || orderSubmitting) return;
    setOrderSubmitting(true);
    setOrderError("");
    setOrderResult(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: orderForm.customerName,
          customerPhone: orderForm.customerPhone,
          customerEmail: orderForm.customerEmail,
          prescriptionNote: orderForm.prescriptionNote,
          items: [
            {
              frameId: activeFrame.id,
              sku: activeFrame.sku,
              slug: activeFrame.slug,
              name: activeFrame.name,
              quantity: 1,
              unitPrice: totalPrice,
              lensType: activeLens.name,
            },
          ],
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setOrderResult(json.data);
        setOrderForm({
          customerName: "",
          customerPhone: "",
          customerEmail: "",
          prescriptionNote: "",
        });
      } else {
        setOrderError(json.message || "Gagal membuat pesanan.");
      }
    } catch {
      setOrderError("Tidak dapat terhubung ke server pemesanan.");
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleAddConfiguredToCart = () => {
    if (!activeFrame) return;
    onAddToCart?.(activeFrame, activeColor, activeLens, totalPrice);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1400);
  };

  // Compute dynamic 3D transform from Skala, Tinggi Hidung Y, Kedalaman Telinga Z
  const computedScale = (scalePct / 100) * (1 - earDepthZ * 0.006);
  const computedShadowBlur = Math.max(8, 16 + earDepthZ * 0.6);

  return (
    <div
      className={cn(
        "relative w-full",
        isModal ? "mx-auto max-w-5xl" : "mx-auto max-w-6xl"
      )}
    >
      {/* Main Full-Bleed Rounded Camera Viewport (rounded-[32px]) */}
      <div
        ref={viewportRef}
        className="relative h-[620px] sm:h-[670px] w-full overflow-hidden rounded-[32px] bg-[#141519] shadow-[0_28px_80px_rgba(0,0,0,0.22)] ring-1 ring-black/10"
      >
        {/* Specular Inner Rim */}
        <div className="pointer-events-none absolute inset-0 z-40 rounded-[32px] ring-1 ring-inset ring-white/45" />

        {/* Live Webcam / Uploaded Photo + Three.js 3D Canvas OR Studio Sculpted Biometric Face */}
        {trackingMode !== "studio" ? (
          <div className="relative h-full w-full">
            {trackingMode === "webcam" ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  "h-full w-full object-cover",
                  facingMode === "user" && "-scale-x-100"
                )}
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                ref={imageRef}
                src={uploadedPhotoUrl}
                alt="Foto wajah untuk 3D Virtual Try-On"
                className="h-full w-full object-cover"
              />
            )}

            {activeFrame && (
              <TryOnCanvas
                poseRef={poseRef}
                frame={activeFrame}
                color={activeColor}
                lensTint={activeLens.tint}
                scalePct={scalePct}
                noseOffsetX={noseOffsetX}
                noseOffsetY={noseOffsetY}
                earDepthZ={earDepthZ}
                templeMultiplier={templePct / 100}
                invertPitch={invertPitch}
                pitchOffset={pitchOffset}
                liveOffsetY={liveOffsetY}
                liveOffsetZ={liveOffsetZ}
                occluderRadiusX={occluderRadiusX}
                onCanvasReady={(el) => {
                  threeCanvasRef.current = el;
                }}
              />
            )}
          </div>
        ) : (
          <SpatialFaceBust
            faceShape={activeModel.faceShape}
            showMesh={showMesh}
            darkStage={true}
            className="h-full w-full pb-12 sm:pb-8"
            eyewearOverlay={
              activeFrame ? (
                <motion.div
                  key={activeFrame.id}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{
                    opacity: 1,
                    scale: computedScale,
                    y: -noseOffsetY * 1.4,
                  }}
                  transition={SPRING_TRANSITION}
                  style={{
                    filter: `drop-shadow(0 ${Math.round(
                      computedShadowBlur * 0.65
                    )}px ${Math.round(computedShadowBlur)}px rgba(0,0,0,0.34))`,
                  }}
                >
                  <EyewearRenderer
                    shapeStyle={activeFrame.shapeStyle}
                    color={activeColor}
                    lensTint={activeLens.tint}
                    lensSheen={activeLens.sheen}
                    isTryOn={true}
                    className="w-full h-auto"
                  />
                </motion.div>
              ) : null
            }
          />
        )}

        {/* Subtle Top & Bottom Camera Vignette for Legibility */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-black/40 via-black/10 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-52 bg-gradient-to-t from-black/68 via-black/28 to-transparent" />

        {/* Shutter Flash Overlay */}
        <AnimatePresence>
          {shutterFlash && (
            <motion.div
              initial={{ opacity: 0.92 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-none absolute inset-0 z-50 bg-white"
            />
          )}
        </AnimatePresence>

        {/* TOP BAR: Left Controls + Center Dynamic Status Pill + Right Close */}
        <div className="absolute inset-x-4 top-4 z-30 flex items-start justify-between gap-2">
          {/* Left Utility Pills: Live Webcam, Photo Fallback & AI Mesh Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setUploadedPhotoUrl("");
                setUseLiveCamera((v) => !v);
              }}
              className="flex h-9 items-center gap-1.5 rounded-full bg-white/75 px-3 text-[12px] font-semibold text-[#102A43] backdrop-blur-2xl backdrop-saturate-150 border border-white/45 ring-1 ring-inset ring-white/50 shadow-[0_8px_32px_rgba(0,0,0,0.08)] transition-transform active:scale-95"
            >
              {useLiveCamera ? (
                <>
                  <Video className="h-3.5 w-3.5 text-[#4D6F8D]" />
                  <span className="hidden sm:inline">Kamera Aktif</span>
                </>
              ) : (
                <>
                  <VideoOff className="h-3.5 w-3.5 text-[#526579]" />
                  <span className="hidden sm:inline">Kamera Live</span>
                </>
              )}
            </button>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                if (uploadedPhotoUrl) {
                  setUploadedPhotoUrl("");
                } else {
                  photoInputRef.current?.click();
                }
              }}
              title={uploadedPhotoUrl ? "Kembali ke Mode Studio" : "Unggah Foto Wajah (Fallback)"}
              className={cn(
                "flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold backdrop-blur-2xl backdrop-saturate-150 border transition-all active:scale-95",
                uploadedPhotoUrl
                  ? "bg-white/85 text-[#244F78] border-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.08)]"
                  : "bg-white/75 text-[#102A43] border-white/45 ring-1 ring-inset ring-white/50 shadow-[0_8px_32px_rgba(0,0,0,0.08)]"
              )}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {uploadedPhotoUrl ? "Reset Foto" : "Foto"}
              </span>
            </button>

            {trackingMode === "studio" && (
              <button
                type="button"
                onClick={() => setShowMesh((v) => !v)}
                aria-pressed={showMesh}
                title="Tampilkan / Sembunyikan Garis AI Face Landmark"
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold backdrop-blur-2xl backdrop-saturate-150 border transition-all active:scale-95",
                  showMesh
                    ? "bg-white/80 text-[#102A43] border-white/55 ring-1 ring-inset ring-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.08)]"
                    : "bg-neutral-900/65 text-white/85 border-white/20"
                )}
              >
                <Eye className="h-3.5 w-3.5 text-[#244F78]" />
                <span className="hidden md:inline">Mesh</span>
              </button>
            )}
          </div>

          {/* CENTER: Top Dynamic Status Pill (Tap to toggle Face Analysis Card) */}
          <div className="flex flex-col items-center">
            <motion.button
              type="button"
              layout
              whileTap={{ scale: 0.97 }}
              transition={SPRING_TRANSITION}
              onClick={() => setShowAnalysisCard((prev) => !prev)}
              aria-expanded={showAnalysisCard}
              className="flex items-center gap-2 rounded-full bg-white/78 px-4 py-2 text-[#102A43] backdrop-blur-2xl backdrop-saturate-150 border border-white/50 ring-1 ring-inset ring-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.12)]"
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#244F78] opacity-70" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gradient-to-r from-[#244F78] to-[#4D6F8D]" />
              </span>
              <span className="text-[12px] sm:text-[13px] font-semibold tracking-tight whitespace-nowrap">
                {faceShapeMode !== "AUTO"
                  ? `Wajah: ${activeFaceOption.shortLabel}`
                  : trackingMode !== "studio" && aiStatus === "loading"
                  ? "Memuat AI FaceMesh..."
                  : trackingMode !== "studio" && !hasFace
                  ? "Mencari Landmark Wajah..."
                  : trackingMode !== "studio" && liveAnalysis?.faceShape
                  ? `Wajah: ${liveAnalysis.faceShape}`
                  : `AI Tracking Aktif • Wajah: ${displayAnalysis.faceShape}`}
              </span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-[#526579] transition-transform duration-200",
                  showAnalysisCard && "rotate-180"
                )}
              />
            </motion.button>

            {/* Expandable Face Shape Dropdown & Biometric Analysis Card */}
            <AnimatePresence>
              {showAnalysisCard && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={SPRING_TRANSITION}
                  className="mt-2.5 w-[300px] sm:w-[348px] rounded-[24px] bg-white/86 p-4 text-[#102A43] backdrop-blur-2xl backdrop-saturate-150 border border-white/55 ring-1 ring-inset ring-white/65 shadow-[0_16px_44px_rgba(0,0,0,0.18)]"
                >
                  {/* Interactive Face Shape Mode Selector */}
                  <div className="pb-3 border-b border-black/[0.06]">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#244F78]">
                        Pilih Bentuk Wajah & Rekomendasi
                      </p>
                      <span className="text-[10px] font-medium text-[#526579]">
                        {faceShapeMode === "AUTO" ? "Mode AI" : "Terkunci Manual"}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {FACE_SHAPE_OPTIONS.map((opt) => {
                        const isSelected = faceShapeMode === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleSelectFaceShapeMode(opt.value)}
                            className={cn(
                              "flex items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-all",
                              isSelected
                                ? "bg-gradient-to-r from-[#244F78] to-[#4D6F8D] text-white shadow-sm"
                                : "bg-[#F4F7FB] text-[#102A43] hover:bg-black/[0.07]"
                            )}
                          >
                            {isSelected && <Check className="h-3 w-3 shrink-0" />}
                            <span className="truncate">{opt.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between pb-2.5 border-b border-black/[0.06]">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#244F78]">
                        Biometric Face Analysis
                      </p>
                      <p className="text-[14px] font-semibold text-[#102A43]">
                        Anatomi Wajah{" "}
                        {faceShapeMode !== "AUTO"
                          ? activeFaceOption.shortLabel
                          : displayAnalysis.faceShape}
                      </p>
                    </div>
                    <span className="rounded-full bg-gradient-to-r from-[#244F78] to-[#4D6F8D] px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                      {displayAnalysis.matchScore}% Akurat
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-[#F4F7FB]/85 p-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#526579]">
                        Jarak Pupil (PD)
                      </span>
                      <p className="mt-0.5 text-[14px] font-semibold text-[#102A43] tabular-nums">
                        {displayAnalysis.pdMm} mm
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F4F7FB]/85 p-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#526579]">
                        Lebar Zygomatic
                      </span>
                      <p className="mt-0.5 text-[14px] font-semibold text-[#102A43] tabular-nums">
                        {displayAnalysis.bizygomaticMm} mm
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F4F7FB]/85 p-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#526579]">
                        Rasio Wajah
                      </span>
                      <p className="mt-0.5 text-[14px] font-semibold text-[#102A43] tabular-nums">
                        {displayAnalysis.jawRatio}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F4F7FB]/85 p-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#526579]">
                        Indeks Simetri
                      </span>
                      <p className="mt-0.5 text-[14px] font-semibold text-[#4D6F8D] tabular-nums">
                        {displayAnalysis.symmetry}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-[12px] leading-relaxed text-[#526579]">
                    {displayAnalysis.recommendation}
                  </p>

                  {/* Save Scan to FaceScanLog & Top 3 DB Recommendations */}
                  <div className="mt-3 border-t border-black/[0.06] pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={scanLogging}
                        onClick={() => handleSaveFaceScan(displayAnalysis)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#102A43] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0B1F33] disabled:opacity-60"
                      >
                        {scanLogging ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Save className="h-3 w-3" />
                        )}
                        <span>Simpan Scan & Top 3 Frame</span>
                      </button>
                      {scanNotice && (
                        <span className="text-[10px] font-medium text-[#4D6F8D]">
                          {scanNotice}
                        </span>
                      )}
                    </div>

                    {scanRecommendations.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {scanRecommendations.map((rec) => (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => {
                              const targetIdx = frames.findIndex(
                                (f) =>
                                  f.id === rec.id ||
                                  f.sku === rec.sku ||
                                  f.slug === rec.slug
                              );
                              if (targetIdx !== -1) {
                                setActiveFrameIdx(targetIdx);
                                scrollToDialIndex(targetIdx);
                                setShowAnalysisCard(false);
                              }
                            }}
                            className="rounded-full bg-[#F4F7FB] px-2.5 py-1 text-[11px] font-semibold text-[#102A43] ring-1 ring-black/[0.06] hover:bg-[#244F78] hover:text-white transition-colors"
                          >
                            {rec.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Action: Close Modal OR Quick Price/Buy Trigger */}
          <div className="flex items-center gap-2">
            {isModal && onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup Studio 3D Try-On"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/78 text-[#102A43] backdrop-blur-2xl backdrop-saturate-150 border border-white/50 ring-1 ring-inset ring-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.12)] transition-transform active:scale-95"
              >
                <X className="h-4 w-4 stroke-[2]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setInspectorTab("lensa");
                  setShowInspector((prev) => !prev);
                }}
                className="flex h-9 items-center gap-1.5 rounded-full bg-white/78 px-3.5 text-[12px] font-semibold text-[#102A43] backdrop-blur-2xl backdrop-saturate-150 border border-white/50 ring-1 ring-inset ring-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.12)] transition-transform active:scale-95"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline tabular-nums">
                  {formatRupiah(totalPrice)}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Camera / AI Error Notice (if webcam denied or TF.js failed) */}
        <AnimatePresence>
          {(cameraError || aiError) && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="absolute top-16 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-xs z-30 rounded-2xl bg-white/85 p-3 text-[12px] text-[#102A43] backdrop-blur-xl border border-white/50 shadow-lg flex items-start justify-between gap-2"
            >
              <span>{cameraError || aiError}</span>
              <button
                type="button"
                onClick={() => setCameraError("")}
                aria-label="Tutup pesan"
                className="shrink-0 text-[#526579] hover:text-[#102A43]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Snapshot Toast Pill (Top-left/Bottom-left subtle confirmation when shutter clicked) */}
        <AnimatePresence>
          {lastSnapshot && !showInspector && (
            <motion.div
              initial={{ opacity: 0, x: -12, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -12, scale: 0.95 }}
              transition={SPRING_TRANSITION}
              className="absolute left-4 bottom-44 z-30 hidden sm:flex items-center gap-2.5 rounded-2xl bg-white/80 px-3.5 py-2.5 text-[#102A43] backdrop-blur-2xl border border-white/50 shadow-[0_8px_28px_rgba(0,0,0,0.14)]"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#102A43] text-white">
                <Camera className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#102A43]">
                  Snapshot Tersimpan • <span className="tabular-nums">{lastSnapshot.timestamp}</span>
                </p>
                <p className="text-[11px] text-[#526579]">
                  {lastSnapshot.frameName} ({lastSnapshot.lensName})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLastSnapshot(null)}
                aria-label="Tutup pratinjau snapshot"
                className="ml-1 text-[#75889C] hover:text-[#102A43]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* iOS FROSTED GLASS FLOATING INSPECTOR / BOTTOM SHEET (Hidden until Calibration/Lens tapped) */}
        <AnimatePresence>
          {showInspector && activeFrame && (
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={SPRING_TRANSITION}
              className="absolute right-4 left-4 sm:left-auto sm:w-[360px] bottom-40 z-30 rounded-[24px] bg-white/82 p-4 text-[#102A43] backdrop-blur-2xl backdrop-saturate-150 border border-white/55 ring-1 ring-inset ring-white/65 shadow-[0_20px_50px_rgba(0,0,0,0.22)]"
            >
              {/* Inspector Header + Segmented Switch */}
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex flex-1 items-center rounded-full bg-[#102A43]/[0.06] p-1">
                  {[
                    { id: "kalibrasi", label: "Kalibrasi 3D" },
                    { id: "lensa", label: "Lensa" },
                    { id: "pesan", label: "Pesan" },
                  ].map((tab) => {
                    const active = inspectorTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setInspectorTab(tab.id)}
                        className={cn(
                          "relative flex-1 rounded-full py-1.5 text-[12px] font-semibold transition-colors",
                          active ? "text-[#102A43]" : "text-[#526579]"
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="inspector-tab-pill"
                            transition={SPRING_TRANSITION}
                            className="absolute inset-0 rounded-full bg-white shadow-sm"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowInspector(false)}
                  aria-label="Tutup panel kalibrasi"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/[0.06] text-[#102A43] hover:bg-black/[0.1]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {inspectorTab === "kalibrasi" ? (
                <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
                  {/* Live Invert Pitch Toggle */}
                  <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#F4F7FB]/85 px-3 py-2">
                    <span className="text-[12px] font-medium text-[#102A43]">
                      Invert Pitch (Sumbu X)
                    </span>
                    <input
                      type="checkbox"
                      checked={invertPitch}
                      onChange={(e) => setInvertPitch(e.target.checked)}
                      className="h-4 w-4 accent-[#244F78] rounded"
                    />
                  </label>

                  {/* Pitch Offset / Pantoscopic Tilt */}
                  <div>
                    <div className="flex items-center justify-between text-[12px] mb-1">
                      <span className="font-medium text-[#102A43]">
                        Pitch Offset / Pantoscopic Tilt
                      </span>
                      <span className="font-semibold text-[#244F78] tabular-nums">
                        {pitchOffset > 0 ? `+${pitchOffset.toFixed(2)}` : pitchOffset.toFixed(2)} rad
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.5}
                      max={0.5}
                      step={0.01}
                      value={pitchOffset}
                      onChange={(e) => setPitchOffset(Number(e.target.value))}
                      className="ios-slider w-full"
                    />
                  </div>

                  {/* Offset Y (Naik/Turun Bridge) */}
                  <div>
                    <div className="flex items-center justify-between text-[12px] mb-1">
                      <span className="font-medium text-[#102A43]">
                        Offset Y (Naik/Turun Bridge)
                      </span>
                      <span className="font-semibold text-[#244F78] tabular-nums">
                        {liveOffsetY > 0 ? `+${liveOffsetY.toFixed(3)}` : liveOffsetY.toFixed(3)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.2}
                      max={0.2}
                      step={0.005}
                      value={liveOffsetY}
                      onChange={(e) => setLiveOffsetY(Number(e.target.value))}
                      className="ios-slider w-full"
                    />
                  </div>

                  {/* Offset Z (Masuk/Keluar Wajah) */}
                  <div>
                    <div className="flex items-center justify-between text-[12px] mb-1">
                      <span className="font-medium text-[#102A43]">
                        Offset Z (Masuk/Keluar Wajah)
                      </span>
                      <span className="font-semibold text-[#244F78] tabular-nums">
                        {liveOffsetZ > 0 ? `+${liveOffsetZ.toFixed(3)}` : liveOffsetZ.toFixed(3)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.2}
                      max={0.2}
                      step={0.005}
                      value={liveOffsetZ}
                      onChange={(e) => setLiveOffsetZ(Number(e.target.value))}
                      className="ios-slider w-full"
                    />
                  </div>

                  {/* Lebar Occluder (radiusX) */}
                  <div>
                    <div className="flex items-center justify-between text-[12px] mb-1">
                      <span className="font-medium text-[#102A43]">
                        Lebar Occluder (radiusX)
                      </span>
                      <span className="font-semibold text-[#244F78] tabular-nums">
                        {occluderRadiusX.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={0.55}
                      step={0.01}
                      value={occluderRadiusX}
                      onChange={(e) => setOccluderRadiusX(Number(e.target.value))}
                      className="ios-slider w-full"
                    />
                  </div>

                  <div className="border-t border-black/[0.06] pt-2">
                    <div className="flex items-center justify-between text-[12px] mb-1">
                      <span className="font-medium text-[#102A43]">Skala Bingkai</span>
                      <span className="font-semibold text-[#244F78] tabular-nums">
                        {scalePct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={85}
                      max={115}
                      value={scalePct}
                      onChange={(e) => setScalePct(Number(e.target.value))}
                      className="ios-slider w-full"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-medium text-[#102A43]">Posisi X</span>
                        <span className="font-semibold text-[#244F78] tabular-nums">
                          {noseOffsetX > 0 ? `+${noseOffsetX}` : noseOffsetX}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-15}
                        max={15}
                        value={noseOffsetX}
                        onChange={(e) => setNoseOffsetX(Number(e.target.value))}
                        className="ios-slider w-full"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-medium text-[#102A43]">Tangkai</span>
                        <span className="font-semibold text-[#244F78] tabular-nums">
                          {templePct}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={85}
                        max={115}
                        value={templePct}
                        onChange={(e) => setTemplePct(Number(e.target.value))}
                        className="ios-slider w-full"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[12px] mb-1">
                      <span className="font-medium text-[#102A43]">Tinggi Hidung (Y)</span>
                      <span className="font-semibold text-[#244F78] tabular-nums">
                        {noseOffsetY > 0 ? `+${noseOffsetY}` : noseOffsetY} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-18}
                      max={18}
                      value={noseOffsetY}
                      onChange={(e) => setNoseOffsetY(Number(e.target.value))}
                      className="ios-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[12px] mb-1">
                      <span className="font-medium text-[#102A43]">Kedalaman Telinga (Z)</span>
                      <span className="font-semibold text-[#244F78] tabular-nums">
                        {earDepthZ > 0 ? `+${earDepthZ}` : earDepthZ} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={15}
                      value={earDepthZ}
                      onChange={(e) => setEarDepthZ(Number(e.target.value))}
                      className="ios-slider w-full"
                    />
                  </div>

                  {calibrationNotice && (
                    <p
                      className={cn(
                        "rounded-xl px-2.5 py-1.5 text-[11px] font-medium",
                        calibrationNotice.type === "success"
                          ? "bg-[#4D6F8D]/12 text-[#4D6F8D]"
                          : "bg-amber-500/15 text-amber-800"
                      )}
                    >
                      {calibrationNotice.text}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleResetCalibration}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#526579] hover:text-[#102A43]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>

                    <button
                      type="button"
                      disabled={calibrationSaving}
                      onClick={handleSaveDefaultCalibration}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#244F78] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-[#183E63] disabled:opacity-60"
                    >
                      {calibrationSaving ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Save className="h-3 w-3" />
                      )}
                      <span>Simpan Kalibrasi Default</span>
                    </button>
                  </div>
                </div>
              ) : inspectorTab === "lensa" ? (
                <div className="space-y-3">
                  {/* Color Swatches */}
                  <div className="flex items-center justify-between rounded-2xl bg-[#F4F7FB]/85 px-3 py-2.5">
                    <span className="text-[12px] font-medium text-[#102A43]">
                      Warna: <strong className="font-semibold">{activeColor?.name}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      {activeFrame.colors.map((c, cIdx) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedColorIdx(cIdx)}
                          aria-label={c.name}
                          className={cn(
                            "h-4 w-4 rounded-full transition-transform",
                            cIdx === safeColorIdx
                              ? "ring-2 ring-offset-2 ring-neutral-900 scale-105"
                              : "ring-1 ring-black/15"
                          )}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Lens Options: Normal, Blueray, Photochromic */}
                  <div className="space-y-1.5">
                    {LENS_OPTIONS.map((lens) => {
                      const selected = lens.id === selectedLensId;
                      return (
                        <button
                          key={lens.id}
                          type="button"
                          onClick={() => setSelectedLensId(lens.id)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition-all",
                            selected
                              ? "bg-[#102A43] text-white shadow-sm"
                              : "bg-[#F4F7FB]/85 text-[#102A43] hover:bg-[#E7EDF4]"
                          )}
                        >
                          <div>
                            <p className="text-[12px] font-semibold">{lens.name}</p>
                            <p
                              className={cn(
                                "text-[11px]",
                                selected ? "text-white/75" : "text-[#526579]"
                              )}
                            >
                              {lens.subtitle}
                            </p>
                          </div>
                          <span className="text-[12px] font-semibold tabular-nums">
                            {lens.priceAdd === 0
                              ? "Gratis"
                              : `+${formatRupiah(lens.priceAdd)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Direct POS Order Drawer Tab ("Pesan Frame Ini" -> POST /api/orders) */
                <form onSubmit={handleSubmitDirectOrder} className="space-y-2.5">
                  <div className="rounded-2xl bg-[#F4F7FB]/85 px-3 py-2 text-[11px] text-[#526579]">
                    <span className="font-semibold text-[#102A43]">
                      {activeFrame.name}
                    </span>{" "}
                    • {activeColor?.name} • {activeLens.name}
                  </div>

                  <input
                    type="text"
                    required
                    placeholder="Nama Lengkap Pelanggan"
                    value={orderForm.customerName}
                    onChange={(e) =>
                      setOrderForm((f) => ({ ...f, customerName: e.target.value }))
                    }
                    className="w-full rounded-xl bg-[#F4F7FB] px-3 py-2 text-[12px] text-[#102A43] placeholder:text-[#75889C] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#244F78]"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      required
                      placeholder="No. WhatsApp"
                      value={orderForm.customerPhone}
                      onChange={(e) =>
                        setOrderForm((f) => ({
                          ...f,
                          customerPhone: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl bg-[#F4F7FB] px-3 py-2 text-[12px] text-[#102A43] placeholder:text-[#75889C] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#244F78]"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Email"
                      value={orderForm.customerEmail}
                      onChange={(e) =>
                        setOrderForm((f) => ({
                          ...f,
                          customerEmail: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl bg-[#F4F7FB] px-3 py-2 text-[12px] text-[#102A43] placeholder:text-[#75889C] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#244F78]"
                    />
                  </div>

                  <textarea
                    rows={2}
                    placeholder="Catatan Resep Minus / Silinder / PD (Opsional)"
                    value={orderForm.prescriptionNote}
                    onChange={(e) =>
                      setOrderForm((f) => ({
                        ...f,
                        prescriptionNote: e.target.value,
                      }))
                    }
                    className="w-full resize-none rounded-xl bg-[#F4F7FB] px-3 py-2 text-[12px] text-[#102A43] placeholder:text-[#75889C] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#244F78]"
                  />

                  {orderError && (
                    <p className="rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                      {orderError}
                    </p>
                  )}

                  {orderResult && (
                    <div className="rounded-xl bg-[#4D6F8D]/12 px-3 py-2 text-[11px] text-[#4D6F8D]">
                      <p className="font-semibold">
                        Pesanan Berhasil: {orderResult.orderNumber}
                      </p>
                      <p className="text-[#102A43]/80">
                        Status: {orderResult.lensOrderStatus} •{" "}
                        {formatRupiah(orderResult.totalAmount)}
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={orderSubmitting}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#102A43] py-2.5 text-[12px] font-semibold text-white shadow-sm hover:bg-[#0B1F33] disabled:opacity-60"
                  >
                    {orderSubmitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Konfirmasi Pesan Frame Ini</span>
                  </button>
                </form>
              )}

              {/* Inspector Purchase Footer */}
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-black/[0.07] pt-3">
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#526579]">
                    Total Estimasi
                  </span>
                  <span className="text-[15px] font-semibold text-[#102A43] tabular-nums">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={handleAddConfiguredToCart}
                    title="Tambah ke Tas"
                    className={cn(
                      "inline-flex h-9 items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition-colors",
                      addedFeedback
                        ? "bg-[#4D6F8D] text-white"
                        : "bg-[#F4F7FB] text-[#102A43] ring-1 ring-black/[0.08] hover:bg-[#E5EDF5]"
                    )}
                  >
                    {addedFeedback ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <ShoppingBag className="h-3.5 w-3.5" />
                    )}
                    <span>Tas</span>
                  </motion.button>

                  {inspectorTab !== "pesan" && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setOrderResult(null);
                        setOrderError("");
                        setInspectorTab("pesan");
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#102A43] px-3.5 text-[12px] font-semibold text-white hover:bg-[#0B1F33]"
                    >
                      <span>Pesan Frame Ini</span>
                    </motion.button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* BOTTOM CAMERA CONTROLS: Filter Tabs + Active Frame Label + Horizontal Snap-Carousel Dial + iOS Shutter Bar */}
        <div className="absolute inset-x-0 bottom-4 z-30 flex flex-col items-center">
          {/* Top Row above Carousel: Quick Filter Tabs ("Semua" vs "Cocok untuk [Wajah]") + Active Frame Readout Pill */}
          <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5 px-3">
            <div className="inline-flex items-center gap-1 rounded-full bg-neutral-900/72 p-0.5 backdrop-blur-xl border border-white/15 shadow-sm">
              <button
                type="button"
                onClick={() => setCarouselFilterMode("ALL")}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all tabular-nums",
                  carouselFilterMode === "ALL"
                    ? "bg-white text-[#102A43] shadow-sm"
                    : "text-white/75 hover:text-white"
                )}
              >
                Semua ({allSortedFrames.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setCarouselFilterMode("RECOMMENDED");
                  if (
                    !activeFrameRecommended &&
                    recommendedFrames[0]?.id
                  ) {
                    setSelectedFrameId(recommendedFrames[0].id);
                    scrollToDialIndex(0);
                  }
                }}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all tabular-nums",
                  carouselFilterMode === "RECOMMENDED"
                    ? "bg-gradient-to-r from-[#244F78] to-[#4D6F8D] text-white shadow-sm"
                    : "text-white/80 hover:text-white"
                )}
              >
                Cocok untuk {activeFaceReadableLabel} ({recommendedFrames.length})
              </button>
            </div>

            {activeFrame && (
              <button
                type="button"
                onClick={() => {
                  setInspectorTab("lensa");
                  setShowInspector((prev) => !prev);
                }}
                className="inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-neutral-900/72 px-3.5 py-1 text-[12px] font-medium text-white backdrop-blur-xl border border-white/15 shadow-sm hover:bg-neutral-900/85"
              >
                {activeFrameRecommended ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#244F78] to-[#4D6F8D] px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                    ✓ Cocok untuk Wajah {activeFaceReadableLabel}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white/75">
                    Alternatif
                  </span>
                )}
                <span className="font-semibold">{activeFrame.name}</span>
                <span className="text-white/40">•</span>
                <span className="text-white/85 tabular-nums">
                  {formatRupiah(totalPrice)}
                </span>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#AFC8DF]">
                  {activeLens.id === "normal" ? "UV400" : activeLens.id}
                </span>
              </button>
            )}
          </div>

          {/* Horizontal Snap-Carousel Frame Dial (100% synced with catalog / MySQL frames & sorted by active face shape) */}
          <div
            ref={dialRef}
            onScroll={handleDialScroll}
            className="no-scrollbar flex w-full max-w-lg snap-x snap-mandatory items-center gap-4 overflow-x-auto px-[calc(50%-28px)] py-3"
            role="listbox"
            aria-label="Pemilih Frame 3D"
          >
            {frames.map((frame, idx) => {
              const isSelected = idx === activeFrameIdx;
              const isRecommended =
                getFrameRecommendationRank(frame, activeFaceShapeEnum) > 0;
              const previewColor =
                isSelected && activeColor ? activeColor : frame.colors?.[0];
              const hasValidThumb =
                Boolean(frame.thumbnailUrl) &&
                frame.thumbnailUrl !== "/images/default-frame.png" &&
                !brokenThumbs[frame.id];

              return (
                <motion.button
                  key={frame.id || frame.sku || idx}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveFrameIdx(idx);
                    scrollToDialIndex(idx);
                  }}
                  animate={{
                    scale: isSelected ? 1.15 : 0.92,
                    opacity: isRecommended ? 1 : isSelected ? 0.9 : 0.45,
                  }}
                  transition={SPRING_TRANSITION}
                  className={cn(
                    "relative flex h-14 w-14 shrink-0 snap-center flex-col items-center justify-center rounded-full backdrop-blur-2xl transition-all focus-visible:outline-none",
                    isSelected
                      ? isRecommended
                        ? "bg-white text-[#102A43] ring-2 ring-blue-500 ring-offset-2 ring-offset-black/60 shadow-[0_8px_24px_rgba(0,113,227,0.38)]"
                        : "bg-white text-[#102A43] ring-2 ring-white/80 ring-offset-2 ring-offset-black/50 shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
                      : isRecommended
                        ? "bg-white/35 text-white ring-2 ring-blue-500 shadow-[0_4px_14px_rgba(0,113,227,0.25)] hover:bg-white/50"
                        : "bg-white/15 text-white/80 border border-white/20 hover:opacity-75"
                  )}
                  title={
                    isRecommended
                      ? `${frame.name} — Cocok untuk Wajah ${activeFaceReadableLabel}`
                      : `${frame.name} — Alternatif`
                  }
                >
                  {isRecommended && (
                    <span
                      aria-label="Direkomendasikan"
                      className="pointer-events-none absolute -bottom-2 z-10 rounded-full bg-gradient-to-r from-[#244F78] to-[#4D6F8D] px-1.5 py-[1px] text-[9px] font-bold tracking-tight text-white shadow-sm ring-1 ring-white/80"
                    >
                      Cocok
                    </span>
                  )}
                  <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
                    {hasValidThumb ? (
                      <img
                        src={frame.thumbnailUrl}
                        alt={frame.name}
                        onError={() =>
                          setBrokenThumbs((prev) => ({ ...prev, [frame.id]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="w-10 px-0.5">
                        <EyewearRenderer
                          shapeStyle={frame.shapeStyle}
                          color={previewColor}
                          showShadow={false}
                          className="w-full h-auto"
                        />
                      </div>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Classic iOS Camera Bottom Row: Flip Camera (Left) • White Double-Ring Shutter (Center) • 3D Calibration Slider (Right) */}
          <div className="mt-2.5 flex w-full max-w-xs items-center justify-between px-6">
            {/* Left: Flip Camera / Switch Face Preset */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92, rotate: 90 }}
              transition={SPRING_TRANSITION}
              onClick={handleFlipCamera}
              aria-label={
                useLiveCamera
                  ? "Putar Kamera Depan/Belakang"
                  : "Ganti Preset Bentuk Wajah Studio"
              }
              title={
                useLiveCamera
                  ? "Flip Kamera"
                  : `Ganti Preset Wajah (${
                      modelIdx === 0 ? "Oval → Kotak" : "Kotak → Oval"
                    })`
              }
              className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-900/65 text-white backdrop-blur-2xl border border-white/20 shadow-md hover:bg-neutral-900/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <RefreshCw className="h-4 w-4 stroke-[1.9]" />
            </motion.button>

            {/* Center: Classic iOS Double-Ring White Shutter Button */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.91 }}
              transition={SPRING_TRANSITION}
              onClick={handleTakeSnapshot}
              aria-label="Ambil Foto Snapshot Try-On"
              className="group flex h-[66px] w-[66px] items-center justify-center rounded-full border-[3.5px] border-white bg-transparent p-1 shadow-[0_8px_28px_rgba(0,0,0,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244F78]"
            >
              <span className="h-full w-full rounded-full bg-white transition-transform duration-150 group-active:scale-90" />
            </motion.button>

            {/* Right: 3D Calibration & Lens Inspector Toggle */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={SPRING_TRANSITION}
              onClick={() => setShowInspector((prev) => !prev)}
              aria-expanded={showInspector}
              aria-label="Buka Panel Kalibrasi 3D dan Pilihan Lensa"
              title="Kalibrasi Posisi 3D & Pilihan Lensa"
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-2xl border shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                showInspector
                  ? "bg-white text-[#102A43] border-white"
                  : "bg-neutral-900/65 text-white border-white/20 hover:bg-neutral-900/80"
              )}
            >
              <SlidersHorizontal className="h-4 w-4 stroke-[1.9]" />
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}
