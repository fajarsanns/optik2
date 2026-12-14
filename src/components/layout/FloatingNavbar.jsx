"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Glasses, Plus, ScanFace, ShoppingBag } from "lucide-react";
import { cn, SPRING_TRANSITION } from "@/lib/utils";

const NAV_ITEMS = [
  { id: "katalog", label: "Katalog" },
  { id: "scan-ai", label: "Scan Wajah AI" },
  { id: "panduan", label: "Panduan" },
];

export default function FloatingNavbar({
  activeTab = "katalog",
  onTabChange,
  onOpenTryOn,
  cartCount = 0,
  onOpenCart,
}) {
  return (
    <header className="sticky top-4 z-40 px-4 sm:px-6">
      <nav
        aria-label="Navigasi Utama"
        className="mx-auto flex max-w-5xl items-center justify-between gap-2 rounded-full bg-white/75 px-3 py-2 backdrop-blur-2xl backdrop-saturate-150 border border-white/50 ring-1 ring-inset ring-white/50 shadow-[0_8px_32px_rgba(0,0,0,0.08)]"
      >
        {/* Brand Mark */}
        <button
          type="button"
          onClick={() => onTabChange?.("katalog")}
          className="group flex items-center gap-2.5 rounded-full py-1 pl-2 pr-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1D1D1F] text-white shadow-sm ring-1 ring-inset ring-white/20 transition-transform duration-150 group-active:scale-95">
            <Glasses className="h-4 w-4 stroke-[1.8]" />
          </span>
          <div className="flex flex-col">
            <span className="text-[13px] font-semibold tracking-tight text-[#1D1D1F] leading-none">
              AETHER OPTIK
            </span>
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73] leading-none">
              Spatial Studio
            </span>
          </div>
        </button>

        {/* iOS Segmented Control Navigation */}
        <div
          role="tablist"
          aria-label="Menu Bagian"
          className="hidden md:flex items-center rounded-full bg-[#1D1D1F]/[0.05] p-1 ring-1 ring-inset ring-black/[0.04]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange?.(item.id)}
                className={cn(
                  "relative rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]",
                  isActive ? "text-[#1D1D1F]" : "text-[#6E6E73] hover:text-[#1D1D1F]"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-segment"
                    transition={SPRING_TRANSITION}
                    className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Actions: Admin Link + Bag Pill + Primary "3D Try-On" Capsule */}
        <div className="flex items-center gap-2">
          <Link
            href="/admin/frames"
            className="hidden sm:flex h-9 items-center gap-1.5 rounded-full bg-[#1D1D1F]/[0.05] px-3 text-[12px] font-medium text-[#1D1D1F] transition-colors hover:bg-[#1D1D1F]/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2]" />
            <span>Tambah Frame</span>
          </Link>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Tas Belanja (${cartCount} item)`}
            className="relative flex h-9 items-center gap-1.5 rounded-full bg-[#1D1D1F]/[0.05] px-3 text-[13px] font-medium text-[#1D1D1F] transition-transform duration-150 hover:bg-[#1D1D1F]/[0.09] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
          >
            <ShoppingBag className="h-4 w-4 stroke-[1.75]" />
            <span className="tabular-nums text-[12px] font-semibold">{cartCount}</span>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING_TRANSITION}
            onClick={onOpenTryOn}
            className="flex h-9 items-center gap-2 rounded-full bg-[#1D1D1F] px-4 text-[13px] font-medium text-white shadow-[0_4px_14px_rgba(29,29,31,0.22)] ring-1 ring-inset ring-white/15 transition-colors hover:bg-[#2C2C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
          >
            <ScanFace className="h-4 w-4 stroke-[1.8] text-[#38BDF8]" />
            <span>3D Try-On</span>
          </motion.button>
        </div>
      </nav>

      {/* Mobile Compact Segmented Control */}
      <div className="mx-auto mt-2.5 flex max-w-md md:hidden items-center justify-between rounded-full bg-white/75 p-1 backdrop-blur-xl border border-white/50 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange?.(item.id)}
              className={cn(
                "relative flex-1 rounded-full py-1.5 text-center text-[12px] font-medium transition-colors",
                isActive ? "text-[#1D1D1F]" : "text-[#6E6E73]"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="navbar-mobile-segment"
                  transition={SPRING_TRANSITION}
                  className="absolute inset-0 rounded-full bg-white shadow-sm ring-1 ring-black/[0.04]"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
