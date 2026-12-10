"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Box, Check, Plus, ScanFace } from "lucide-react";
import EyewearRenderer from "@/components/ui/EyewearRenderer";
import { cn, formatRupiah, SPRING_TRANSITION } from "@/lib/utils";

export default function FrameCard({ frame, onTryOn, onQuickAdd }) {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const activeColor = frame.colors[selectedColorIdx] || frame.colors[0];

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    onQuickAdd?.(frame, activeColor);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -4 }}
      transition={SPRING_TRANSITION}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="group relative flex flex-col rounded-[24px] bg-white p-3.5 shadow-[0_4px_20px_rgba(0,0,0,0.035)] hover:shadow-[0_18px_40px_rgba(0,0,0,0.08)] ring-1 ring-inset ring-black/[0.05] transition-shadow"
    >
      {/* Studio Soft Lighting Product Stage */}
      <div
        onClick={() => onTryOn?.(frame, selectedColorIdx)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onTryOn?.(frame, selectedColorIdx);
          }
        }}
        aria-label={`Coba ${frame.name} warna ${activeColor.name} di 3D Virtual Try-On`}
        className="relative aspect-[4/3.1] w-full cursor-pointer overflow-hidden rounded-[18px] bg-[#F5F5F7] ring-1 ring-inset ring-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 48%, #FFFFFF 0%, #F5F5F7 68%, #ECECEF 100%)",
        }}
      >
        {/* Top-Left Minimalist Frosted Face Match Pill */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 backdrop-blur-xl border border-white/60 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#0071E3] to-[#0D9488]" />
          <span className="text-[11px] font-semibold tracking-tight text-[#1D1D1F]">
            Cocok: {frame.primaryFace}
          </span>
        </div>

        {/* Top-Right 3D Cube Badge */}
        <div
          title="Mendukung 3D AR Try-On"
          className="absolute top-3 right-3 z-10 flex h-7 items-center gap-1 rounded-full bg-white/80 px-2.5 backdrop-blur-xl border border-white/60 text-[#1D1D1F] shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
        >
          <Box className="h-3.5 w-3.5 stroke-[1.8]" />
          <span className="text-[10px] font-semibold uppercase tracking-wider">
            3D
          </span>
        </div>

        {/* Eyewear Vector Silhouette with Smooth Spring Hover Scale */}
        <motion.div
          animate={{ scale: isHovered ? 1.045 : 1 }}
          transition={SPRING_TRANSITION}
          className="flex h-full w-full items-center justify-center px-6 pt-3"
        >
          <EyewearRenderer
            shapeStyle={frame.shapeStyle}
            color={activeColor}
            showShadow={true}
            className="w-full max-w-[235px] h-auto"
          />
        </motion.div>

        {/* Hover Frosted Glass Capsule CTA ("Coba di Wajah") */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
          <motion.span
            initial={false}
            animate={{
              opacity: isHovered ? 1 : 0,
              y: isHovered ? 0 : 8,
              scale: isHovered ? 1 : 0.96,
            }}
            transition={SPRING_TRANSITION}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-white/82 px-4 py-2 text-[12px] font-semibold text-[#1D1D1F] backdrop-blur-2xl backdrop-saturate-150 border border-white/60 ring-1 ring-inset ring-white/70 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
          >
            <ScanFace className="h-3.5 w-3.5 stroke-[1.9] text-[#0071E3]" />
            <span>Coba di Wajah</span>
          </motion.span>
        </div>
      </div>

      {/* Product Details Below Stage */}
      <div className="flex flex-1 flex-col justify-between px-1.5 pt-4 pb-1">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
              {frame.series}
            </span>
            <span className="text-[11px] font-medium text-[#86868B] tabular-nums">
              {frame.weightGram}g
            </span>
          </div>

          <h3 className="mt-1 text-[16px] font-semibold tracking-tight text-[#1D1D1F]">
            {frame.name}
          </h3>
          <p className="mt-0.5 text-[12px] text-[#6E6E73]">
            {activeColor.name} • <span className="tabular-nums">{frame.dimensions}</span>
          </p>
        </div>

        {/* Apple-Style Color Dot Swatches */}
        <div className="mt-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5" role="radiogroup" aria-label={`Pilihan warna ${frame.name}`}>
            {frame.colors.map((color, idx) => {
              const active = idx === selectedColorIdx;
              return (
                <button
                  key={color.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={color.name}
                  title={color.name}
                  onClick={() => setSelectedColorIdx(idx)}
                  className={cn(
                    "h-4 w-4 rounded-full transition-transform duration-150 focus-visible:outline-none",
                    active
                      ? "ring-2 ring-offset-2 ring-neutral-900 scale-105"
                      : "ring-1 ring-black/15 hover:scale-110"
                  )}
                  style={{ backgroundColor: color.hex }}
                />
              );
            })}
          </div>

          {/* Mobile quick Try-On text button (since touch devices don't hover) */}
          <button
            type="button"
            onClick={() => onTryOn?.(frame, selectedColorIdx)}
            className="sm:hidden text-[12px] font-semibold text-[#0071E3]"
          >
            Try-On 3D
          </button>
        </div>

        {/* Price & Tactile Quick-Add (+) Button */}
        <div className="mt-4 flex items-center justify-between border-t border-black/[0.05] pt-3.5">
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
              Frame + Lensa Standar
            </span>
            <span className="text-[16px] font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
              {formatRupiah(frame.price)}
            </span>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            transition={SPRING_TRANSITION}
            onClick={handleQuickAdd}
            aria-label={`Tambah ${frame.name} ke tas`}
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]",
              justAdded
                ? "bg-[#0D9488] text-white shadow-sm"
                : "bg-[#1D1D1F] text-white hover:bg-[#2C2C2E] shadow-[0_4px_12px_rgba(29,29,31,0.18)]"
            )}
          >
            {justAdded ? (
              <Check className="h-4 w-4 stroke-[2.2]" />
            ) : (
              <Plus className="h-4 w-4 stroke-[2]" />
            )}
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
