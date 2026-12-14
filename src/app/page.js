"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Compass,
  Database,
  Loader2,
  Ruler,
  ScanFace,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import FloatingNavbar from "@/components/layout/FloatingNavbar";
import EditorialHero from "@/components/home/EditorialHero";
import SegmentedFilter from "@/components/catalog/SegmentedFilter";
import FrameCard from "@/components/catalog/FrameCard";
import SpatialTryOnStudio from "@/components/try-on/SpatialTryOnStudio";
import EyewearRenderer from "@/components/ui/EyewearRenderer";
import { LENS_OPTIONS, MOCK_FRAMES } from "@/lib/mock-frames";
import { warmupFaceMeshDetector } from "@/hooks/useFacePose3D";
import { formatRupiah, SPRING_TRANSITION } from "@/lib/utils";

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
  const [activeNavTab, setActiveNavTab] = useState("katalog");
  const [selectedCategory, setSelectedCategory] = useState("Semua");

  // Database-backed catalog frames (with automatic MOCK_FRAMES fallback)
  const [catalogFrames, setCatalogFrames] = useState(MOCK_FRAMES);
  const [catalogSource, setCatalogSource] = useState("loading");

  // Active Try-On selection & Modal state
  const [tryOnModalOpen, setTryOnModalOpen] = useState(false);
  const [selectedTryOnFrameId, setSelectedTryOnFrameId] = useState(
    MOCK_FRAMES[0].id
  );
  const [selectedTryOnColorIdx, setSelectedTryOnColorIdx] = useState(0);

  // Shopping Bag Drawer & Cart Checkout state
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState([]);
  const [showCartCheckout, setShowCartCheckout] = useState(false);
  const [cartOrderForm, setCartOrderForm] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    prescriptionNote: "",
  });
  const [cartSubmitting, setCartSubmitting] = useState(false);
  const [cartOrderSuccess, setCartOrderSuccess] = useState(null);
  const [cartOrderError, setCartOrderError] = useState("");

  // Section refs for smooth scroll navigation
  const katalogRef = useRef(null);
  const scanAiRef = useRef(null);
  const panduanRef = useRef(null);

  // Fetch frames from GET /api/frames (MySQL via Prisma, with safe fallback)
  useEffect(() => {
    let cancelled = false;
    async function loadFrames() {
      try {
        const res = await fetch("/api/frames");
        const json = await res.json();
        if (!cancelled && Array.isArray(json.data) && json.data.length > 0) {
          setCatalogFrames(json.data);
          setCatalogSource(json.source || "mysql");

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
          setCatalogSource("mock-fallback");
        }
      }
    }
    loadFrames();
    // Silently warm up TensorFlow FaceMesh + WebGL shaders in the background
    const warmupTimer = setTimeout(() => {
      warmupFaceMeshDetector().catch(() => {});
    }, 600);
    return () => {
      cancelled = true;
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

  const handleAddToCart = (
    frame,
    color = frame.colors[0],
    lens = LENS_OPTIONS[0],
    unitPrice = frame.price
  ) => {
    const key = `${frame.id}-${color.id}-${lens.id}`;
    setCartItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [
        ...prev,
        {
          key,
          frame,
          color,
          lens,
          unitPrice,
          qty: 1,
        },
      ];
    });
  };

  const handleRemoveCartItem = (key) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  };

  const totalCartCount = cartItems.reduce((acc, item) => acc + item.qty, 0);
  const totalCartAmount = cartItems.reduce(
    (acc, item) => acc + item.unitPrice * item.qty,
    0
  );

  const handleCartCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (cartItems.length === 0 || cartSubmitting) return;
    setCartSubmitting(true);
    setCartOrderError("");
    setCartOrderSuccess(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: cartOrderForm.customerName,
          customerPhone: cartOrderForm.customerPhone,
          customerEmail: cartOrderForm.customerEmail,
          prescriptionNote: cartOrderForm.prescriptionNote,
          items: cartItems.map((item) => ({
            frameId: item.frame.id,
            sku: item.frame.sku,
            slug: item.frame.slug,
            name: item.frame.name,
            quantity: item.qty,
            unitPrice: item.unitPrice,
            lensType: item.lens.name,
          })),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setCartOrderSuccess(json.data);
        setCartItems([]);
        setShowCartCheckout(false);
        setCartOrderForm({
          customerName: "",
          customerPhone: "",
          customerEmail: "",
          prescriptionNote: "",
        });
      } else {
        setCartOrderError(json.message || "Gagal memproses pesanan.");
      }
    } catch {
      setCartOrderError("Tidak dapat menghubungi endpoint pemesanan.");
    } finally {
      setCartSubmitting(false);
    }
  };

  return (
    <div className="studio-canvas min-h-screen flex flex-col">
      {/* A. Floating Pill Navigation (Dynamic Island / iOS Floating Bar) */}
      <FloatingNavbar
        activeTab={activeNavTab}
        onTabChange={handleNavChange}
        onOpenTryOn={() => setTryOnModalOpen(true)}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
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
          <div className="mb-8 flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0071E3]">
                Koleksi Optik 2026
              </span>
              {catalogSource !== "loading" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#6E6E73] ring-1 ring-black/[0.06]">
                  <Database className="h-2.5 w-2.5 text-[#0D9488]" />
                  {catalogSource === "mysql" ? "MySQL Prisma" : "Mode Fallback"}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight">
                Dikalibrasi untuk Anatomi Wajah Anda.
              </h2>
              <p className="max-w-md text-[14px] text-[#6E6E73]">
                Pilih bentuk wajah untuk menyaring siluet titanium & bio-acetate,
                atau ketuk kartu untuk mencoba langsung di kamera 3D.
              </p>
            </div>
          </div>

          <SegmentedFilter
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            totalCount={filteredFrames.length}
          />

          <motion.div
            layout
            transition={SPRING_TRANSITION}
            className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            <AnimatePresence mode="popLayout">
              {filteredFrames.map((frame) => (
                <FrameCard
                  key={frame.id}
                  frame={frame}
                  onTryOn={(f, colorIdx) => handleOpenTryOnWithFrame(f, colorIdx)}
                  onQuickAdd={(f, activeColor) =>
                    handleAddToCart(f, activeColor, LENS_OPTIONS[0], f.price)
                  }
                />
              ))}
            </AnimatePresence>
          </motion.div>
        </section>

        {/* D. Studio "3D Virtual Try-On" Inline Stage (Immersive iOS Camera Experience) */}
        <section
          ref={scanAiRef}
          id="scan-ai"
          className="scroll-mt-24 mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20"
        >
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0D9488]">
                Spatial Camera Experience
              </span>
              <h2 className="mt-1.5 text-[28px] sm:text-[36px] font-semibold tracking-[-0.025em] text-[#1D1D1F]">
                Studio 3D Virtual Try-On.
              </h2>
              <p className="mt-1.5 max-w-xl text-[14px] text-[#6E6E73]">
                Geser dial kacamata di bagian bawah layaknya kamera iOS, ketuk kapsul status AI
                di atas untuk membaca rasio biometrik wajah, atau sesuaikan posisi hidung & lensa.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setTryOnModalOpen(true)}
              className="self-start sm:self-auto inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-medium text-[#1D1D1F] shadow-sm ring-1 ring-black/[0.08] hover:bg-white/80"
            >
              <ScanFace className="h-4 w-4 text-[#0071E3]" />
              <span>Mode Layar Penuh</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#6E6E73]" />
            </button>
          </div>

          {/* Render inline camera studio when fullscreen modal is closed so camera stream never duplicates */}
          {!tryOnModalOpen && (
            <SpatialTryOnStudio
              key={`inline-${selectedTryOnFrameId}-${selectedTryOnColorIdx}`}
              frames={catalogFrames}
              initialFrameId={selectedTryOnFrameId}
              initialColorIdx={selectedTryOnColorIdx}
              onAddToCart={handleAddToCart}
              onFrameCalibrationSaved={handleFrameCalibrationSaved}
              isModal={false}
            />
          )}
        </section>

        {/* Panduan Fitting & Biometrik Section */}
        <section
          ref={panduanRef}
          id="panduan"
          className="scroll-mt-24 mx-auto max-w-6xl px-4 pt-8 pb-24 sm:px-6"
        >
          <div className="rounded-[32px] bg-white p-6 sm:p-10 shadow-[0_8px_36px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.05]">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-black/[0.06]">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                  Panduan Proporsi Optik
                </span>
                <h2 className="mt-1.5 text-[26px] sm:text-[32px] font-semibold tracking-[-0.025em] text-[#1D1D1F]">
                  Memahami Harmoni Bentuk Wajah & Dimensi Frame.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#6E6E73]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 py-1.5 font-medium text-[#1D1D1F] tabular-nums">
                  <Ruler className="h-3.5 w-3.5 text-[#0071E3]" />
                  48 □ 21 — 145 (Lensa • Bridge • Tangkai mm)
                </span>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FACE_GUIDE_CARDS.map((item) => (
                <div
                  key={item.shape}
                  className="flex flex-col justify-between rounded-[24px] bg-[#F5F5F7] p-5 ring-1 ring-inset ring-black/[0.03]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[16px] font-semibold tracking-tight text-[#1D1D1F]">
                        Wajah {item.shape}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0071E3] tabular-nums ring-1 ring-black/[0.05]">
                        {item.ratio}
                      </span>
                    </div>
                    <p className="mt-2.5 text-[13px] leading-relaxed text-[#6E6E73]">
                      {item.summary}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-black/[0.06] pt-3.5">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                      Rekomendasi Siluet
                    </span>
                    <p className="mt-0.5 text-[12px] font-semibold text-[#1D1D1F]">
                      {item.idealFrames}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(item.shape);
                        handleNavChange("katalog");
                      }}
                      className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-[#0071E3] hover:underline"
                    >
                      <span>Lihat Frame {item.shape}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Trust & Precision Footer Strip */}
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-black/[0.06] text-[13px] text-[#6E6E73]">
              <div className="flex items-center gap-2.5">
                <Compass className="h-4 w-4 text-[#1D1D1F] shrink-0" />
                <span>Kalibrasi Pupillary Distance (PD) sub-milimeter otomatis</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#1D1D1F] shrink-0" />
                <span>Lensa optik standar UV400, Blueray, dan Photochromic bergaransi</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ScanFace className="h-4 w-4 text-[#1D1D1F] shrink-0" />
                <span>Pemrosesan kamera berlangsung lokal di browser tanpa unggah data wajah</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Minimalist Apple-Style Footer */}
      <footer className="border-t border-black/[0.06] bg-white/60 py-8 px-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#86868B]">
          <p className="font-medium text-[#1D1D1F]">
            AETHER OPTIK — Spatial Eyewear & 3D Virtual Fitting Studio
          </p>
          <p>Dirancang dengan presisi tipografi & Apple Spatial UI</p>
        </div>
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
                onAddToCart={handleAddToCart}
                onFrameCalibrationSaved={handleFrameCalibrationSaved}
                isModal={true}
                onClose={() => setTryOnModalOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FROSTED SHOPPING BAG SHEET */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-sm"
            onClick={() => setCartOpen(false)}
          >
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={SPRING_TRANSITION}
              onClick={(e) => e.stopPropagation()}
              aria-label="Tas Belanja"
              className="flex h-full w-full max-w-md flex-col bg-white/88 p-6 backdrop-blur-2xl backdrop-saturate-150 border-l border-white/50 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-black/[0.07]">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-5 w-5 text-[#1D1D1F]" />
                  <h3 className="text-[18px] font-semibold tracking-tight text-[#1D1D1F]">
                    Tas Optik Anda
                  </h3>
                  <span className="rounded-full bg-[#1D1D1F] px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                    {totalCartCount}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="Tutup Tas"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-[#1D1D1F] hover:bg-black/[0.1]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {cartOrderSuccess && (
                <div className="mt-4 rounded-2xl bg-[#0D9488]/12 p-4 text-[12px] text-[#0D9488]">
                  <p className="font-semibold">
                    Pesanan Tercatat: {cartOrderSuccess.orderNumber}
                  </p>
                  <p className="mt-0.5 text-[#1D1D1F]">
                    Status Lensa: {cartOrderSuccess.lensOrderStatus} • Total{" "}
                    {formatRupiah(cartOrderSuccess.totalAmount)}
                  </p>
                </div>
              )}

              {cartItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center text-center px-6">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F5F7] text-[#86868B]">
                    <ShoppingBag className="h-6 w-6 stroke-[1.6]" />
                  </div>
                  <p className="mt-4 text-[15px] font-semibold text-[#1D1D1F]">
                    Tas Anda masih kosong
                  </p>
                  <p className="mt-1 text-[13px] text-[#6E6E73]">
                    Pilih bingkai dari katalog atau sesuaikan lensa langsung di Studio 3D Virtual Try-On.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      setTryOnModalOpen(true);
                    }}
                    className="mt-5 rounded-full bg-[#1D1D1F] px-5 py-2.5 text-[13px] font-medium text-white"
                  >
                    Coba 3D Try-On
                  </button>
                </div>
              ) : (
                <>
                  <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
                    {cartItems.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 rounded-[20px] bg-[#F5F5F7] p-3.5 ring-1 ring-black/[0.04]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-xl bg-white p-1.5">
                            <EyewearRenderer
                              shapeStyle={item.frame.shapeStyle}
                              color={item.color}
                              showShadow={false}
                              className="w-full h-auto"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-semibold text-[#1D1D1F]">
                              {item.frame.name}
                            </p>
                            <p className="text-[12px] text-[#6E6E73]">
                              {item.color.name} • {item.lens.name}
                            </p>
                            <p className="mt-0.5 text-[13px] font-semibold text-[#1D1D1F] tabular-nums">
                              {item.qty} × {formatRupiah(item.unitPrice)}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveCartItem(item.key)}
                          aria-label={`Hapus ${item.frame.name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#86868B] hover:bg-black/[0.06] hover:text-[#1D1D1F]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 border-t border-black/[0.08] pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] text-[#6E6E73]">
                        Total Pembayaran
                      </span>
                      <span className="text-[18px] font-semibold text-[#1D1D1F] tabular-nums">
                        {formatRupiah(totalCartAmount)}
                      </span>
                    </div>

                    {showCartCheckout ? (
                      <form
                        onSubmit={handleCartCheckoutSubmit}
                        className="space-y-2.5 pt-1"
                      >
                        <input
                          type="text"
                          required
                          placeholder="Nama Lengkap"
                          value={cartOrderForm.customerName}
                          onChange={(e) =>
                            setCartOrderForm((f) => ({
                              ...f,
                              customerName: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2 text-[13px] text-[#1D1D1F] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="tel"
                            required
                            placeholder="No. WhatsApp"
                            value={cartOrderForm.customerPhone}
                            onChange={(e) =>
                              setCartOrderForm((f) => ({
                                ...f,
                                customerPhone: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2 text-[13px] text-[#1D1D1F] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
                          />
                          <input
                            type="email"
                            required
                            placeholder="Email"
                            value={cartOrderForm.customerEmail}
                            onChange={(e) =>
                              setCartOrderForm((f) => ({
                                ...f,
                                customerEmail: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl bg-[#F5F5F7] px-3 py-2 text-[13px] text-[#1D1D1F] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
                          />
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Catatan Resep Minus / Silinder (Opsional)"
                          value={cartOrderForm.prescriptionNote}
                          onChange={(e) =>
                            setCartOrderForm((f) => ({
                              ...f,
                              prescriptionNote: e.target.value,
                            }))
                          }
                          className="w-full resize-none rounded-xl bg-[#F5F5F7] px-3 py-2 text-[13px] text-[#1D1D1F] ring-1 ring-black/[0.06] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
                        />
                        {cartOrderError && (
                          <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-[12px] font-medium text-amber-800">
                            {cartOrderError}
                          </p>
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowCartCheckout(false)}
                            className="rounded-full bg-[#F5F5F7] px-4 py-3 text-[13px] font-semibold text-[#6E6E73]"
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            disabled={cartSubmitting}
                            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#1D1D1F] py-3 text-[13px] font-semibold text-white hover:bg-[#2C2C2E] disabled:opacity-60"
                          >
                            {cartSubmitting ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="h-4 w-4" />
                            )}
                            <span>Buat Pesanan POS</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setCartOrderSuccess(null);
                          setCartOrderError("");
                          setShowCartCheckout(true);
                        }}
                        className="w-full rounded-full bg-[#1D1D1F] py-3.5 text-[14px] font-semibold text-white shadow-[0_8px_24px_rgba(29,29,31,0.2)] hover:bg-[#2C2C2E]"
                      >
                        Lanjut Pemesanan Optik
                      </button>
                    )}
                  </div>
                </>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
