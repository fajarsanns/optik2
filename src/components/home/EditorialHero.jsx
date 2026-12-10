"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownRight, Box, CheckCircle2, ScanFace, Sparkles } from "lucide-react";
import SpatialFaceBust from "@/components/ui/SpatialFaceBust";
import EyewearRenderer from "@/components/ui/EyewearRenderer";
import { formatRupiah, SPRING_TRANSITION } from "@/lib/utils";

export default function EditorialHero({
  featuredFrames = [],
  onStartScan,
  onScrollCatalog,
  onTryFrame,
}) {
  const [scanStage, setScanStage] = useState("scanning"); // "scanning" | "matched"
  const [activeHeroIdx, setActiveHeroIdx] = useState(0);

  const currentFrame = featuredFrames[activeHeroIdx] || featuredFrames[0];
  const currentColor = currentFrame?.colors?.[0];

  // Cycle Dynamic Pill Badge between "Mendeteksi Pola Wajah..." and "Oval • 98% Cocok"
  useEffect(() => {
    const timer = setInterval(() => {
      setScanStage((prev) => (prev === "scanning" ? "matched" : "scanning"));
    }, 3600);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6 lg:pt-12 lg:pb-24">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left Editorial Typography Column */}
        <div className="lg:col-span-6 space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3.5 py-1.5 backdrop-blur-xl border border-white/60 ring-1 ring-black/[0.04] shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
            <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[#0071E3] to-[#0D9488]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1D1D1F]">
              Spatial AR Fitting • AI Biometric Scan
            </span>
          </div>

          <div className="space-y-4">
            <h1 className="text-[40px] sm:text-[52px] lg:text-[58px] font-semibold leading-[1.06] tracking-[-0.028em] text-[#1D1D1F]">
              Presisi di Setiap
              <br />
              Sudut Wajah.
            </h1>
            <p className="max-w-xl text-[16px] sm:text-[17px] leading-[1.6] text-[#6E6E73] font-normal">
              Pemindaian anatomi wajah 3D AR secara real-time memetakan jarak pupil,
              lebar tulang pipi, dan kurva hidung untuk merekomendasikan bingkai
              dengan proporsi optik paling akurat.
            </p>
          </div>

          {/* Dual Capsule Action Buttons */}
          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={SPRING_TRANSITION}
              onClick={() => onStartScan?.(currentFrame)}
              className="inline-flex h-12 items-center gap-2.5 rounded-full bg-[#1D1D1F] px-6 text-[14px] font-medium text-white shadow-[0_10px_28px_rgba(29,29,31,0.18)] ring-1 ring-inset ring-white/15 transition-colors hover:bg-[#2C2C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
            >
              <ScanFace className="h-4 w-4 stroke-[1.8]" />
              <span>Mulai Scan Wajah</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={SPRING_TRANSITION}
              onClick={onScrollCatalog}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[14px] font-medium text-[#1D1D1F] shadow-[0_4px_16px_rgba(0,0,0,0.05)] ring-1 ring-inset ring-black/[0.08] transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
            >
              <span>Lihat Koleksi</span>
              <ArrowDownRight className="h-4 w-4 stroke-[1.8] text-[#6E6E73]" />
            </motion.button>
          </div>

          {/* Precision Optical Telemetry Specs */}
          <div className="grid grid-cols-3 gap-4 border-t border-black/[0.07] pt-6 max-w-lg">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                Presisi Pupil
              </p>
              <p className="mt-1 text-[20px] font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
                ±0.4 mm
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                Mesh Landmark
              </p>
              <p className="mt-1 text-[20px] font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
                468 Titik
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                Rasio Kecocokan
              </p>
              <p className="mt-1 text-[20px] font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
                98.4%
              </p>
            </div>
          </div>
        </div>

        {/* Right Interactive Spatial iPad/iPhone Frame Showcase */}
        <div className="lg:col-span-6">
          <div className="relative mx-auto max-w-[470px]">
            {/* Viewport Hardware Squircle Frame */}
            <div className="relative aspect-[4/4.7] w-full overflow-hidden rounded-[32px] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.10)] ring-1 ring-black/[0.08]">
              {/* Inner Specular Bezel */}
              <div className="pointer-events-none absolute inset-0 z-30 rounded-[32px] ring-1 ring-inset ring-white/60" />

              {/* 3D Sculpted Face Bust + Co-registered 3D Eyewear Overlay */}
              <SpatialFaceBust
                faceShape="Oval"
                showMesh={true}
                eyewearOverlay={
                  currentFrame ? (
                    <motion.div
                      key={currentFrame.id}
                      initial={{ opacity: 0, scale: 0.93, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={SPRING_TRANSITION}
                      className="drop-shadow-[0_10px_16px_rgba(0,0,0,0.16)]"
                    >
                      <EyewearRenderer
                        shapeStyle={currentFrame.shapeStyle}
                        color={currentColor}
                        lensTint="rgba(0, 113, 227, 0.10)"
                        isTryOn={true}
                        className="w-full h-auto"
                      />
                    </motion.div>
                  ) : null
                }
              />

              {/* Top Dynamic Pill Badge (Animated State Cycling) */}
              <div className="absolute top-4 inset-x-0 z-20 flex justify-center px-4">
                <motion.div
                  layout
                  transition={SPRING_TRANSITION}
                  className="flex items-center gap-2.5 rounded-full bg-white/78 px-4 py-2 backdrop-blur-2xl backdrop-saturate-150 border border-white/55 ring-1 ring-inset ring-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.08)]"
                >
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0071E3] opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gradient-to-r from-[#0071E3] to-[#0D9488]" />
                  </span>

                  <AnimatePresence mode="wait">
                    {scanStage === "scanning" ? (
                      <motion.span
                        key="scanning"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.2 }}
                        className="text-[12px] font-medium text-[#1D1D1F]"
                      >
                        Mendeteksi Pola Wajah...
                      </motion.span>
                    ) : (
                      <motion.span
                        key="matched"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.2 }}
                        className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1D1D1F] tabular-nums"
                      >
                        <span>Oval • {currentFrame?.matchScore || 98}% Cocok</span>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488]" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.div>
              </div>

              {/* Subtle PD & Fit Telemetry Readout on Right Edge */}
              <div className="absolute right-4 top-1/2 -translate-y-1/2 z-20 hidden sm:flex flex-col gap-2 rounded-2xl bg-white/70 p-2.5 backdrop-blur-xl border border-white/50 shadow-sm text-right">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                    PD Wajah
                  </p>
                  <p className="text-[12px] font-semibold text-[#1D1D1F] tabular-nums">
                    62.5 mm
                  </p>
                </div>
                <div className="h-px bg-black/[0.06]" />
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                    Rasio
                  </p>
                  <p className="text-[12px] font-semibold text-[#0D9488] tabular-nums">
                    1 : 1.42
                  </p>
                </div>
              </div>

              {/* Floating Frosted Eyewear Preview Card at Bottom */}
              {currentFrame && (
                <div className="absolute inset-x-4 bottom-4 z-20">
                  <motion.div
                    layout
                    transition={SPRING_TRANSITION}
                    className="flex items-center justify-between gap-3 rounded-[24px] bg-white/78 p-3.5 backdrop-blur-2xl backdrop-saturate-150 border border-white/55 ring-1 ring-inset ring-white/60 shadow-[0_12px_36px_rgba(0,0,0,0.10)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#F5F5F7] p-1.5 ring-1 ring-inset ring-black/[0.04]">
                        <EyewearRenderer
                          shapeStyle={currentFrame.shapeStyle}
                          color={currentColor}
                          showShadow={false}
                          className="w-full h-auto"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0071E3]">
                            3D Preview Aktif
                          </span>
                        </div>
                        <p className="truncate text-[14px] font-semibold tracking-tight text-[#1D1D1F]">
                          {currentFrame.name}
                        </p>
                        <p className="text-[12px] font-medium text-[#6E6E73] tabular-nums">
                          {formatRupiah(currentFrame.price)} • {currentFrame.dimensions}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Quick Frame Switcher Dots */}
                      <div className="hidden sm:flex items-center gap-1.5 mr-1">
                        {featuredFrames.slice(0, 3).map((item, idx) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveHeroIdx(idx)}
                            aria-label={`Preview ${item.name}`}
                            className={`h-2 rounded-full transition-all ${
                              activeHeroIdx === idx
                                ? "w-5 bg-[#1D1D1F]"
                                : "w-2 bg-[#1D1D1F]/25 hover:bg-[#1D1D1F]/45"
                            }`}
                          />
                        ))}
                      </div>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => onTryFrame?.(currentFrame)}
                        className="flex h-9 items-center gap-1.5 rounded-full bg-[#1D1D1F] px-3.5 text-[12px] font-medium text-white shadow-sm hover:bg-[#2C2C2E]"
                      >
                        <Box className="h-3.5 w-3.5 stroke-[1.8]" />
                        <span>Buka Studio</span>
                      </motion.button>
                    </div>
                  </motion.div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
