"use client";

import React from "react";
import { motion } from "framer-motion";
import { FACE_CATEGORIES } from "@/lib/mock-frames";
import { cn, SPRING_TRANSITION } from "@/lib/utils";

export default function SegmentedFilter({
  selectedCategory = "Semua",
  onSelectCategory,
  totalCount = 0,
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      {/* Apple iOS Segmented Control */}
      <div
        role="tablist"
        aria-label="Filter bentuk wajah"
        className="inline-flex w-full sm:w-auto items-center overflow-x-auto no-scrollbar rounded-full bg-[#E8E8ED]/90 p-1 ring-1 ring-inset ring-black/[0.05]"
      >
        {FACE_CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory?.(cat.id)}
              className={cn(
                "relative flex-1 sm:flex-initial whitespace-nowrap rounded-full px-4 sm:px-5 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]",
                isActive
                  ? "text-[#1D1D1F]"
                  : "text-[#6E6E73] hover:text-[#1D1D1F]"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="catalog-segmented-indicator"
                  transition={SPRING_TRANSITION}
                  className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04]"
                />
              )}
              <span className="relative z-10">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Precision Result Counter */}
      <div className="flex items-center justify-between sm:justify-end gap-2 text-[12px] text-[#6E6E73]">
        <span className="uppercase tracking-wider text-[11px] font-semibold text-[#86868B]">
          Kurasi Optik
        </span>
        <span className="h-1 w-1 rounded-full bg-[#86868B]/50" />
        <span className="font-semibold text-[#1D1D1F] tabular-nums">
          {totalCount} Model Tersedia
        </span>
      </div>
    </div>
  );
}
