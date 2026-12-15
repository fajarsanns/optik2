"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Box, Pencil, ScanFace, Trash2 } from "lucide-react";
import EyewearRenderer from "@/components/ui/EyewearRenderer";
import { preloadGlassesModel } from "@/components/try-on/GlassesModel3D";
import { cn, formatRupiah, SPRING_TRANSITION } from "@/lib/utils";

export default function FrameCard({ frame, onTryOn, onDelete }) {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const activeColor = frame.colors[selectedColorIdx] || frame.colors[0];

  const handleStagePointerMove = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--spot-x", `${event.clientX - bounds.left}px`);
    event.currentTarget.style.setProperty("--spot-y", `${event.clientY - bounds.top}px`);
  };

  const handleDeleteClick = (e) => {
    e.stopPropagation();
    onDelete?.(frame);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ y: -4 }}
      transition={SPRING_TRANSITION}
      onHoverStart={() => {
        setIsHovered(true);
        preloadGlassesModel(frame.model3dUrl || frame.modelUrl);
      }}
      onHoverEnd={() => setIsHovered(false)}
      className="group relative flex flex-col rounded-[24px] bg-white p-3.5 shadow-[0_4px_20px_rgba(0,0,0,0.035)] hover:shadow-[0_18px_40px_rgba(0,0,0,0.08)] ring-1 ring-inset ring-black/[0.05] transition-shadow"
    >
      {/* Studio Soft Lighting Product Stage */}
      <div
        onClick={() => onTryOn?.(frame, selectedColorIdx)}
        onPointerMove={handleStagePointerMove}
        role="button"
        tabIndex={0}
        onFocus={() => preloadGlassesModel(frame.model3dUrl || frame.modelUrl)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onTryOn?.(frame, selectedColorIdx);
          }
        }}
        aria-label={`Coba ${frame.name} warna ${activeColor.name} di 3D Virtual Try-On`}
        className="frame-card-stage relative aspect-[4/3.1] w-full cursor-pointer overflow-hidden rounded-[18px] bg-[#F4F7FB] ring-1 ring-inset ring-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244F78]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 48%, #FFFFFF 0%, #F4F7FB 68%, #ECECEF 100%)",
        }}
      >
        {/* Top-Left Minimalist Frosted Face Match Pill */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 backdrop-blur-xl border border-white/60 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#244F78] to-[#4D6F8D]" />
          <span className="text-[11px] font-semibold tracking-tight text-[#102A43]">
            Cocok: {frame.primaryFace}
          </span>
        </div>

        {/* Top-Right 3D Cube Badge + Quick Edit / Delete Icons */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
          <Link
            href={`/admin/frames?edit=${encodeURIComponent(frame.id || frame.slug || frame.sku)}`}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Edit ${frame.name}`}
            title={`Edit ${frame.name}`}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-[#102A43] backdrop-blur-xl border border-white/60 shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition-colors hover:bg-[#102A43] hover:text-white"
          >
            <Pencil className="h-3.5 w-3.5 stroke-[1.8]" />
          </Link>
          <button
            type="button"
            onClick={handleDeleteClick}
            aria-label={`Hapus ${frame.name}`}
            title={`Hapus ${frame.name}`}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-red-600 backdrop-blur-xl border border-white/60 shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition-colors hover:bg-red-600 hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5 stroke-[1.8]" />
          </button>
          <div
            title="Mendukung 3D AR Try-On"
            className="flex h-7 items-center gap-1 rounded-full bg-white/80 px-2.5 backdrop-blur-xl border border-white/60 text-[#102A43] shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
          >
            <Box className="h-3.5 w-3.5 stroke-[1.8]" />
            <span className="text-[10px] font-semibold uppercase tracking-wider">
              3D
            </span>
          </div>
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
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-white/82 px-4 py-2 text-[12px] font-semibold text-[#102A43] backdrop-blur-2xl backdrop-saturate-150 border border-white/60 ring-1 ring-inset ring-white/70 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
          >
            <ScanFace className="h-3.5 w-3.5 stroke-[1.9] text-[#244F78]" />
            <span>Coba di Wajah</span>
          </motion.span>
        </div>
      </div>

      {/* Product Details Below Stage */}
      <div className="flex flex-1 flex-col justify-between px-1.5 pt-4 pb-1">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#75889C]">
              {frame.series}
            </span>
            <span className="text-[11px] font-medium text-[#75889C] tabular-nums">
              {frame.weightGram}g
            </span>
          </div>

          <h3 className="mt-1 text-[16px] font-semibold tracking-tight text-[#102A43]">
            {frame.name}
          </h3>
          <p className="mt-0.5 text-[12px] text-[#526579]">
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
                  key={`${color.id ?? color.hex ?? color.name ?? "color"}-${idx}`}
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
            className="sm:hidden text-[12px] font-semibold text-[#244F78]"
          >
            Try-On 3D
          </button>
        </div>

        {/* Price & Direct 3D Try-On CTA */}
        <div className="mt-4 flex items-center justify-between border-t border-black/[0.05] pt-3.5">
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#75889C]">
              {frame.materialEnum || frame.material}
            </span>
            <span className="text-[16px] font-semibold tracking-tight text-[#102A43] tabular-nums">
              {formatRupiah(frame.price)}
            </span>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_TRANSITION}
            onClick={() => onTryOn?.(frame, selectedColorIdx)}
            aria-label={`Coba ${frame.name} di 3D Virtual Try-On`}
            className="flex h-9 items-center gap-1.5 rounded-full bg-[#102A43] px-3.5 text-[12px] font-semibold text-white shadow-[0_4px_12px_rgba(29,29,31,0.18)] transition-colors hover:bg-[#0B1F33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244F78]"
          >
            <ScanFace className="h-3.5 w-3.5 text-[#AFC8DF]" />
            <span>Coba 3D</span>
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
