"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import {
  ArrowUpRight,
  Compass,
  Ruler,
  ScanFace,
  ShieldCheck,
  X,
} from "lucide-react";
import FloatingNavbar from "@/components/layout/FloatingNavbar";
import EditorialHero from "@/components/home/EditorialHero";
import SegmentedFilter from "@/components/catalog/SegmentedFilter";
import FrameCard from "@/components/catalog/FrameCard";
import FrameDetailModal from "@/components/catalog/FrameDetailModal";
import SpatialTryOnStudio from "@/components/try-on/SpatialTryOnStudio";
import CursorAura from "@/components/ui/CursorAura";
import KejoraIntro from "@/components/home/KejoraIntro";
import { MOCK_FRAMES } from "@/lib/mock-frames";
import { warmupFaceMeshDetector } from "@/hooks/useFacePose3D";
import { SPRING_TRANSITION } from "@/lib/utils";

const FACE_GUIDE_CARDS = [
  {
    shape: "Oval",
    ratio: "1 : 1.45",
    summary: "Dahi dan rahang melengkung proporsional dengan tulang pipi sedikit lebih tegas.",
    idealFrames: "Crown Panto, Square Halus, Browline",
  },
  {
    shape: "Bulat",
    ratio: "1 : 1.08",
    summary: "Lebar pipi dan panjang wajah hampir setara dengan garis dagu lembut.",
    idealFrames: "Architectural Square, Geometric, Cat-Eye",
  },
  {
    shape: "Kotak",
    ratio: "1 : 1.16",
    summary: "Garis rahang sudut tegas dengan lebar dahi dan tulang pipi sejajar.",
    idealFrames: "Round Titanium, Double-Bridge Aviator, Rimless Oval",
  },
  {
    shape: "Hati",
    ratio: "1 : 1.34",
    summary: "Area dahi dan pelipis lebih lebar yang menyempit anggun menuju dagu.",
    idealFrames: "Contour Cat-Eye, Rimless Air, Light Panto",
  },
];

export default function HomePage() {
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 28,
    restDelta: 0.001,
  });
  const scrollProgress = reduceMotion ? scrollYProgress : smoothScrollProgress;
  const reveal = (delay = 0) => ({
    initial: { opacity: 0, y: reduceMotion ? 0 : 22 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.18 },
    transition: { duration: reduceMotion ? 0 : 0.65, delay, ease: [0.22, 1, 0.36, 1] },
  });
  const [activeNavTab, setActiveNavTab] = useState("katalog");
  const [selectedCategory, setSelectedCategory] = useState("Semua");

  // Database-backed catalog frames (with automatic MOCK_FRAMES fallback)
  const [catalogFrames, setCatalogFrames] = useState(MOCK_FRAMES);

  // Active Try-On selection & Modal state
  const [tryOnModalOpen, setTryOnModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [selectedTryOnFrameId, setSelectedTryOnFrameId] = useState(
    MOCK_FRAMES[0].id
  );
  const [selectedTryOnColorIdx, setSelectedTryOnColorIdx] = useState(0);

  // Section refs for smooth scroll navigation
  const katalogRef = useRef(null);
  const scanAiRef = useRef(null);
  const panduanRef = useRef(null);

  // Fetch frames from GET /api/frames (MySQL via Prisma, with safe fallback)
  useEffect(() => {
    let cancelled = false;
    async function loadFrames() {
      try {
        const res = await fetch("/api/frames", { cache: "no-store" });
        const json = await res.json();
        if (!cancelled && Array.isArray(json.data) && json.data.length > 0) {
          setCatalogFrames(json.data);

          const tryOnParam =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("tryOn")
              : null;

          if (tryOnParam) {
            const matched = json.data.find(
              (f) => f.slug === tryOnParam || f.id === tryOnParam || f.sku === tryOnParam
            );
            setSelectedTryOnFrameId(matched ? matched.id : json.data[0].id);
            setSelectedTryOnColorIdx(0);
            setTryOnModalOpen(true);
          } else {
            setSelectedTryOnFrameId((prevId) => {
              const exists = json.data.some((f) => f.id === prevId);
              return exists ? prevId : json.data[0].id;
            });
          }
        }
      } catch {
        if (!cancelled) {
        }
      }
    }
    loadFrames();
    const handleVisibilityRefresh = () => {
      if (document.visibilityState === "visible") {
        loadFrames();
      }
    };
    window.addEventListener("focus", loadFrames);
    document.addEventListener("visibilitychange", handleVisibilityRefresh);

    // Silently warm up TensorFlow FaceMesh + WebGL shaders in the background
    const warmupTimer = setTimeout(() => {
      warmupFaceMeshDetector().catch(() => {});
    }, 600);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", loadFrames);
      document.removeEventListener("visibilitychange", handleVisibilityRefresh);
      clearTimeout(warmupTimer);
    };
  }, []);

  const handleFrameCalibrationSaved = useCallback((updatedFrame) => {
    if (!updatedFrame?.id) return;
    setCatalogFrames((prev) =>
      prev.map((f) =>
        f.id === updatedFrame.id || f.sku === updatedFrame.sku
          ? { ...f, ...updatedFrame }
          : f
      )
    );
  }, []);

  const filteredFrames = useMemo(() => {
    if (selectedCategory === "Semua") return catalogFrames;
    return catalogFrames.filter((frame) =>
      frame.recommendedFaces.includes(selectedCategory)
    );
  }, [catalogFrames, selectedCategory]);

  const handleNavChange = (tabId) => {
    setActiveNavTab(tabId);
    const map = {
      katalog: katalogRef,
      "scan-ai": scanAiRef,
      panduan: panduanRef,
    };
    const targetRef = map[tabId];
    if (targetRef?.current) {
      targetRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleOpenTryOnWithFrame = (frame, colorIdx = 0) => {
    if (frame?.id) {
      setSelectedTryOnFrameId(frame.id);
      setSelectedTryOnColorIdx(colorIdx);
    }
    setTryOnModalOpen(true);
  };

  const handleCloseDetails = useCallback(() => setSelectedDetail(null), []);

  const handleDeleteFrame = useCallback(async (frame) => {
    if (!frame?.id) return;
    if (!window.confirm("Yakin ingin menghapus frame ini?")) return;

    try {
      const res = await fetch(`/api/frames/${encodeURIComponent(frame.id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        window.alert(json.error || "Gagal menghapus frame.");
        return;
      }

      setCatalogFrames((prev) => prev.filter((f) => f.id !== frame.id));
    } catch {
      window.alert("Tidak dapat menghubungi server untuk menghapus frame.");
    }
  }, []);

  return (
    <div className="studio-canvas min-h-screen flex flex-col">
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[120] h-[3px] origin-left bg-gradient-to-r from-[#102A43] via-[#4D6F8D] to-[#a45135]"
        style={{ scaleX: scrollProgress }}
      />
      <KejoraIntro frames={catalogFrames.slice(0, 4)} />
      <CursorAura />
      {/* A. Floating Pill Navigation (Dynamic Island / iOS Floating Bar) */}
      <FloatingNavbar
        activeTab={activeNavTab}
        onTabChange={handleNavChange}
        onOpenTryOn={() => setTryOnModalOpen(true)}
      />

      <main className="flex-1">
        {/* B. Editorial Apple-Style Hero Section */}
        <EditorialHero
          featuredFrames={catalogFrames.slice(0, 3)}
          onStartScan={(frame) => handleOpenTryOnWithFrame(frame, 0)}
          onScrollCatalog={() => handleNavChange("katalog")}
          onTryFrame={(frame) => handleOpenTryOnWithFrame(frame, 0)}
        />

        {/* C. Katalog Grid & Apple-Style Segmented Filter */}
        <section
          ref={katalogRef}
          id="katalog"
          className="scroll-mt-24 mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16"
        >
          <motion.div {...reveal()} className="mb-8 flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#244F78]">
                Koleksi Optik 2026
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.025em] text-[#102A43] leading-tight">
                Frame yang pas. Gaya yang terasa milikmu.
              </h2>
            </div>
          </motion.div>

          <motion.div {...reveal(0.08)}>
            <SegmentedFilter
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              totalCount={filteredFrames.length}
            />
          </motion.div>

          <motion.div {...reveal(0.12)}>
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {React.Children.toArray(filteredFrames.map((frame, index) => (
                <FrameCard
                  key={`${frame.id ?? frame.sku ?? frame.slug ?? frame.name ?? "frame"}-${index}`}
                  frame={frame}
                  onTryOn={(f, colorIdx) => handleOpenTryOnWithFrame(f, colorIdx)}
                  onOpenDetails={(f, colorIdx) => setSelectedDetail({ frame: f, colorIdx })}
                  onDelete={handleDeleteFrame}
                />
              )))}
            </div>
          </motion.div>
        </section>

        {/* D. Studio "3D Virtual Try-On" Inline Stage (Immersive iOS Camera Experience) */}
        <section
          ref={scanAiRef}
          id="scan-ai"
          className="scroll-mt-24 mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20"
        >
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <motion.div {...reveal()}>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4D6F8D]">
                Cermin virtual Kejora
              </span>
              <h2 className="mt-1.5 text-[28px] sm:text-[36px] font-semibold tracking-[-0.025em] text-[#102A43]">
                Lihat dirimu dengan pilihan baru.
              </h2>
              <p className="mt-1.5 max-w-xl text-[14px] text-[#526579]">
                Coba berbagai frame secara langsung dari kamera. Pilih warna dan bentuk yang paling cocok dengan gayamu—semua dari rumah.
              </p>
            </motion.div>

            <motion.button
              {...reveal(0.1)}
              type="button"
              onClick={() => setTryOnModalOpen(true)}
              className="self-start sm:self-auto inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-medium text-[#102A43] shadow-sm ring-1 ring-black/[0.08] hover:bg-white/80"
            >
              <ScanFace className="h-4 w-4 text-[#244F78]" />
              <span>Mode Layar Penuh</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#526579]" />
            </motion.button>
          </div>

          {/* Render inline camera studio when fullscreen modal is closed so camera stream never duplicates */}
          {!tryOnModalOpen && (
            <motion.div {...reveal(0.12)}>
              <SpatialTryOnStudio
                key={`inline-${selectedTryOnFrameId}-${selectedTryOnColorIdx}`}
                frames={catalogFrames}
                initialFrameId={selectedTryOnFrameId}
                initialColorIdx={selectedTryOnColorIdx}
                onFrameCalibrationSaved={handleFrameCalibrationSaved}
                isModal={false}
              />
            </motion.div>
          )}
        </section>

        {/* Panduan Fitting & Biometrik Section */}
        <section
          ref={panduanRef}
          id="panduan"
          className="scroll-mt-24 mx-auto max-w-6xl px-4 pt-8 pb-24 sm:px-6"
        >
          <motion.div {...reveal()} className="rounded-[32px] bg-white p-6 sm:p-10 shadow-[0_8px_36px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.05]">
            <motion.div {...reveal()} className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-black/[0.06]">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#75889C]">
                  Panduan Proporsi Optik
                </span>
                <h2 className="mt-1.5 text-[26px] sm:text-[32px] font-semibold tracking-[-0.025em] text-[#102A43]">
                  Gaya berbeda, sama-sama kamu.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#526579]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F7FB] px-3.5 py-1.5 font-medium text-[#102A43] tabular-nums">
                  <Ruler className="h-3.5 w-3.5 text-[#244F78]" />
                  48 □ 21 — 145 (Lensa • Bridge • Tangkai mm)
                </span>
              </div>
            </motion.div>

            <motion.div {...reveal(0.12)}>
              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {React.Children.toArray(FACE_GUIDE_CARDS.map((item, index) => (
                <div
                  key={`${item.shape}-${index}`}
                  className="flex flex-col justify-between rounded-[24px] bg-[#F4F7FB] p-5 ring-1 ring-inset ring-black/[0.03]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[16px] font-semibold tracking-tight text-[#102A43]">
                        Wajah {item.shape}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#244F78] tabular-nums ring-1 ring-black/[0.05]">
                        {item.ratio}
                      </span>
                    </div>
                    <p className="mt-2.5 text-[13px] leading-relaxed text-[#526579]">
                      {item.summary}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-black/[0.06] pt-3.5">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#75889C]">
                      Rekomendasi Siluet
                    </span>
                    <p className="mt-0.5 text-[12px] font-semibold text-[#102A43]">
                      {item.idealFrames}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(item.shape);
                        handleNavChange("katalog");
                      }}
                      className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-[#244F78] hover:underline"
                    >
                      <span>Lihat Frame {item.shape}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )))}
              </div>
            </motion.div>

            {/* Trust & Precision Footer Strip */}
            <motion.div {...reveal(0.16)} className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-black/[0.06] text-[13px] text-[#526579]">
              <div className="flex items-center gap-2.5">
                <Compass className="h-4 w-4 text-[#102A43] shrink-0" />
                <span>Kalibrasi Pupillary Distance (PD) sub-milimeter otomatis</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#102A43] shrink-0" />
                <span>Lensa optik standar UV400, Blueray, dan Photochromic bergaransi</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ScanFace className="h-4 w-4 text-[#102A43] shrink-0" />
                <span>Pemrosesan kamera berlangsung lokal di browser tanpa unggah data wajah</span>
              </div>
            </motion.div>
          </motion.div>
        </section>
      </main>

      {/* Minimalist Apple-Style Footer */}
      <footer className="border-t border-black/[0.06] bg-white/60 py-8 px-4 sm:px-6">
        <motion.div {...reveal()} className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#75889C]">
          <p className="font-medium text-[#102A43]">
            KEJORA OPTIK — Spatial Eyewear & 3D Virtual Fitting Studio
          </p>
          <p>Dirancang dengan presisi tipografi & Apple Spatial UI</p>
        </motion.div>
      </footer>

      {/* IMMERSIVE FULLSCREEN MODAL: 3D Virtual Try-On Studio */}
      <AnimatePresence>
        {tryOnModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-xl overflow-y-auto"
            onClick={() => setTryOnModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              transition={SPRING_TRANSITION}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl"
            >
              <SpatialTryOnStudio
                key={`modal-${selectedTryOnFrameId}-${selectedTryOnColorIdx}`}
                frames={catalogFrames}
                initialFrameId={selectedTryOnFrameId}
                initialColorIdx={selectedTryOnColorIdx}
                onFrameCalibrationSaved={handleFrameCalibrationSaved}
                isModal={true}
                onClose={() => setTryOnModalOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <FrameDetailModal
        frame={selectedDetail?.frame}
        colorIndex={selectedDetail?.colorIdx ?? 0}
        onClose={handleCloseDetails}
        onTryOn={(frame, colorIdx) => {
          setSelectedDetail(null);
          handleOpenTryOnWithFrame(frame, colorIdx);
        }}
      />
    </div>
  );
}
