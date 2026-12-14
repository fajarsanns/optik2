"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Box,
  CheckCircle2,
  Glasses,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  ScanFace,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { cn, formatRupiah, SPRING_TRANSITION } from "@/lib/utils";

const MATERIAL_OPTIONS = [
  { value: "ACETATE", label: "Acetate (Bio-Acetate)" },
  { value: "TITANIUM", label: "Titanium (Ultra-Ringan)" },
  { value: "METAL", label: "Metal / Stainless Steel" },
  { value: "TR90", label: "TR90 Polymer" },
  { value: "MIXED", label: "Mixed (Acetate + Titanium)" },
];

const STYLE_OPTIONS = [
  { value: "WAYFARER", label: "Wayfarer / Panto" },
  { value: "AVIATOR", label: "Aviator" },
  { value: "ROUND", label: "Round / Bulat" },
  { value: "RECTANGULAR", label: "Rectangular / Kotak" },
  { value: "CAT_EYE", label: "Cat-Eye" },
  { value: "CLUBMASTER", label: "Clubmaster / Browline" },
  { value: "RIMLESS", label: "Rimless" },
];

const GENDER_OPTIONS = [
  { value: "UNISEX", label: "Unisex" },
  { value: "MEN", label: "Pria" },
  { value: "WOMEN", label: "Wanita" },
  { value: "KIDS", label: "Anak" },
];

const FACE_SHAPE_CHIPS = [
  { value: "OVAL", label: "Oval" },
  { value: "ROUND", label: "Bulat (Round)" },
  { value: "SQUARE", label: "Kotak (Square)" },
  { value: "HEART", label: "Hati (Heart)" },
  { value: "OBLONG", label: "Panjang (Oblong)" },
];

const PRESET_COLORS = [
  { id: "obsidian", name: "Obsidian Ink", hex: "#1D1D1F" },
  { id: "tortoise", name: "Warm Tortoise", hex: "#6B4423" },
  { id: "gold", name: "Champagne Gold", hex: "#B99668" },
  { id: "silver", name: "Brushed Silver", hex: "#8E8E93" },
  { id: "midnight", name: "Midnight Blue", hex: "#1E2D40" },
];

export default function AdminFramesPage() {
  const [form, setForm] = useState({
    name: "",
    sku: "",
    brand: "Kejora Studio",
    price: "650000",
    stock: "20",
    material: "ACETATE",
    frameStyle: "WAYFARER",
    gender: "UNISEX",
    description: "",
    defaultScale: "1.0",
    offsetX: "0.0",
    offsetY: "0.0",
    offsetZ: "0.0",
    templeLength: "1.0",
  });

  const [selectedShapes, setSelectedShapes] = useState(["OVAL"]);
  const [colors, setColors] = useState([
    {
      id: "obsidian",
      name: "Obsidian Ink",
      hex: "#1D1D1F",
      rimHex: "#2C2C2E",
      bridgeHex: "#A1A1A6",
    },
  ]);
  const [customColorHex, setCustomColorHex] = useState("#2A1E17");
  const [customColorName, setCustomColorName] = useState("");

  const [modelFile, setModelFile] = useState(null);
  const [isDraggingGlb, setIsDraggingGlb] = useState(false);
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPreview, setThumbnailPreview] = useState("");
  const [showCalibration, setShowCalibration] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [createdFrame, setCreatedFrame] = useState(null);
  const [actionNotice, setActionNotice] = useState("");

  // Database frame list + Edit/Delete state
  const [framesList, setFramesList] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [editingFrame, setEditingFrame] = useState(null);
  const [deletingId, setDeletingId] = useState("");

  const glbInputRef = useRef(null);
  const thumbInputRef = useRef(null);

  const startEditFrame = useCallback((frame) => {
    if (!frame) return;
    setEditingFrame(frame);
    setCreatedFrame(null);
    setErrorMessage("");
    setActionNotice("");
    setForm({
      name: frame.name || "",
      sku: frame.sku || "",
      brand: frame.brand || frame.series || "Kejora Studio",
      price: String(frame.price ?? 0),
      stock: String(frame.stock ?? 0),
      material: frame.materialEnum || "ACETATE",
      frameStyle: frame.frameStyle || "WAYFARER",
      gender: frame.gender || "UNISEX",
      description: frame.description || "",
      defaultScale: String(frame.defaultScale ?? 1.0),
      offsetX: String(frame.offsetX ?? 0.0),
      offsetY: String(frame.offsetY ?? 0.0),
      offsetZ: String(frame.offsetZ ?? 0.0),
      templeLength: String(frame.templeLength ?? 1.0),
    });

    const rawShapes =
      Array.isArray(frame.recommendedFaceShapes) &&
      frame.recommendedFaceShapes.length > 0
        ? frame.recommendedFaceShapes.map((s) => String(s).toUpperCase())
        : ["OVAL"];
    setSelectedShapes(rawShapes);

    if (Array.isArray(frame.colors) && frame.colors.length > 0) {
      setColors(frame.colors);
    }

    setModelFile(null);
    setThumbnailFile(null);
    setThumbnailPreview("");
    setShowCalibration(true);

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const cancelEditFrame = useCallback(() => {
    setEditingFrame(null);
    setForm({
      name: "",
      sku: "",
      brand: "Kejora Studio",
      price: "650000",
      stock: "20",
      material: "ACETATE",
      frameStyle: "WAYFARER",
      gender: "UNISEX",
      description: "",
      defaultScale: "1.0",
      offsetX: "0.0",
      offsetY: "0.0",
      offsetZ: "0.0",
      templeLength: "1.0",
    });
    setSelectedShapes(["OVAL"]);
    setModelFile(null);
    setThumbnailFile(null);
    setThumbnailPreview("");
    setErrorMessage("");
  }, []);

  const fetchFramesList = useCallback(async (autoEditId = null) => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/frames", { cache: "no-store" });
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setFramesList(json.data);
        if (autoEditId) {
          const legacySkuMap = {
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
          const mappedSku = legacySkuMap[autoEditId];
          const matched = json.data.find(
            (f) =>
              f.id === autoEditId ||
              f.slug === autoEditId ||
              f.sku === autoEditId ||
              (mappedSku && f.sku === mappedSku)
          );
          if (matched) {
            startEditFrame(matched);
          }
        }
      }
    } catch {
      // Keep current list on network error
    } finally {
      setLoadingList(false);
    }
  }, [startEditFrame]);

  useEffect(() => {
    let cancelled = false;
    const editParam =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("edit")
        : null;
    Promise.resolve().then(() => {
      if (!cancelled) {
        fetchFramesList(editParam);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchFramesList]);

  const handleDeleteFrame = async (frame) => {
    if (!frame?.id || deletingId) return;
    const confirmed = window.confirm("Yakin ingin menghapus frame ini?");
    if (!confirmed) return;

    setDeletingId(frame.id);
    setErrorMessage("");
    setActionNotice("");
    try {
      const res = await fetch(`/api/frames/${encodeURIComponent(frame.id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal menghapus frame.");
      }

      if (editingFrame?.id === frame.id) {
        cancelEditFrame();
      }
      setActionNotice(
        json.message || `Frame "${frame.name}" berhasil dihapus dari katalog.`
      );
      await fetchFramesList();
    } catch (err) {
      setErrorMessage(err?.message || "Gagal menghapus frame.");
    } finally {
      setDeletingId("");
    }
  };

  const handleFieldChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const toggleFaceShape = (shape) => {
    setSelectedShapes((prev) => {
      if (prev.includes(shape)) {
        return prev.length > 1 ? prev.filter((s) => s !== shape) : prev;
      }
      return [...prev, shape];
    });
  };

  const togglePresetColor = (preset) => {
    setColors((prev) => {
      const exists = prev.some((c) => c.hex.toLowerCase() === preset.hex.toLowerCase());
      if (exists) {
        return prev.length > 1
          ? prev.filter((c) => c.hex.toLowerCase() !== preset.hex.toLowerCase())
          : prev;
      }
      return [
        ...prev,
        {
          id: preset.id,
          name: preset.name,
          hex: preset.hex,
          rimHex: preset.hex,
          bridgeHex: "#A1A1A6",
        },
      ];
    });
  };

  const handleAddCustomColor = () => {
    const label = customColorName.trim() || customColorHex.toUpperCase();
    setColors((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: label,
        hex: customColorHex,
        rimHex: customColorHex,
        bridgeHex: "#A1A1A6",
      },
    ]);
    setCustomColorName("");
  };

  const validateAndSetGlb = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".glb")) {
      setErrorMessage("File model 3D wajib berekstensi .glb (hasil export Tripo3D/Meshy).");
      return;
    }
    setErrorMessage("");
    setModelFile(file);
  };

  const handleThumbnailSelect = (file) => {
    if (!file) return;
    const ext = file.name.toLowerCase();
    if (
      !ext.endsWith(".jpg") &&
      !ext.endsWith(".jpeg") &&
      !ext.endsWith(".png") &&
      !ext.endsWith(".webp")
    ) {
      setErrorMessage("Thumbnail harus berformat .jpg, .png, atau .webp.");
      return;
    }
    setErrorMessage("");
    setThumbnailFile(file);
    if (thumbnailPreview) {
      URL.revokeObjectURL(thumbnailPreview);
    }
    setThumbnailPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setErrorMessage("");
    setCreatedFrame(null);
    setActionNotice("");

    if (!form.name.trim() || !form.sku.trim() || !form.brand.trim()) {
      setErrorMessage("Nama Frame, SKU, dan Brand wajib diisi.");
      return;
    }

    if (!editingFrame && !modelFile) {
      setErrorMessage("Silakan unggah file model 3D (.glb) terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append("name", form.name.trim());
      payload.append("sku", form.sku.trim().toUpperCase());
      payload.append("brand", form.brand.trim());
      payload.append("price", String(Number(form.price) || 0));
      payload.append("stock", String(Number.parseInt(form.stock, 10) || 0));
      payload.append("material", form.material);
      payload.append("frameStyle", form.frameStyle);
      payload.append("gender", form.gender);
      payload.append("description", form.description.trim());
      payload.append("recommendedFaceShapes", JSON.stringify(selectedShapes));
      payload.append("colors", JSON.stringify(colors));
      payload.append("defaultScale", form.defaultScale || "1.0");
      payload.append("offsetX", form.offsetX || "0.0");
      payload.append("offsetY", form.offsetY || "0.0");
      payload.append("offsetZ", form.offsetZ || "0.0");
      payload.append("templeLength", form.templeLength || "1.0");
      if (modelFile) {
        payload.append("model3dFile", modelFile);
      }
      if (thumbnailFile) {
        payload.append("thumbnailFile", thumbnailFile);
      }

      const isEdit = Boolean(editingFrame?.id);
      const endpoint = isEdit
        ? `/api/frames/${encodeURIComponent(editingFrame.id)}`
        : "/api/frames";
      const res = await fetch(endpoint, {
        method: isEdit ? "PUT" : "POST",
        body: payload,
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(
          json.error ||
            (isEdit ? "Gagal menyimpan perubahan frame." : "Gagal menyimpan frame baru.")
        );
      }

      setCreatedFrame(json.data);
      setActionNotice(
        isEdit
          ? `Perubahan pada "${json.data.name}" berhasil disimpan.`
          : `Frame baru "${json.data.name}" berhasil dipublikasikan.`
      );
      setEditingFrame(null);
      setForm((prev) => ({
        ...prev,
        name: "",
        sku: "",
        description: "",
      }));
      setModelFile(null);
      setThumbnailFile(null);
      if (thumbnailPreview) {
        URL.revokeObjectURL(thumbnailPreview);
        setThumbnailPreview("");
      }
      await fetchFramesList();
    } catch (err) {
      setErrorMessage(err?.message || "Terjadi kesalahan saat mengunggah frame.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#102A43] pb-16">
      {/* Top Floating Navigation Bar */}
      <header className="sticky top-4 z-40 px-4 sm:px-6">
        <nav className="mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-full bg-white/75 px-3 py-2 backdrop-blur-2xl backdrop-saturate-150 border border-white/50 ring-1 ring-inset ring-white/50 shadow-[0_8px_32px_rgba(0,0,0,0.08)]">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-full bg-[#102A43]/[0.05] px-3.5 py-1.5 text-[13px] font-medium text-[#102A43] transition-colors hover:bg-[#102A43]/[0.1]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Katalog</span>
          </Link>

          <div className="hidden sm:flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#102A43] text-white">
              <Glasses className="h-3.5 w-3.5" />
            </span>
            <span className="text-[13px] font-semibold tracking-tight">
              Admin Studio • Tambah Frame 3D
            </span>
          </div>

          <Link
            href="/?tryOn=open"
            className="flex h-9 items-center gap-2 rounded-full bg-[#102A43] px-4 text-[13px] font-medium text-white shadow-[0_4px_14px_rgba(29,29,31,0.2)] hover:bg-[#0B1F33]"
          >
            <ScanFace className="h-4 w-4 text-[#AFC8DF]" />
            <span>3D Try-On</span>
          </Link>
        </nav>
      </header>

      <main className="mx-auto mt-8 max-w-5xl px-4 sm:px-6">
        {/* Editorial Heading */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#244F78]">
              CATALOG & 3D ASSET PIPELINE
            </p>
            <h1 className="mt-1.5 text-3xl sm:text-4xl font-semibold tracking-tight text-[#102A43]">
              {editingFrame ? `Edit Frame: ${editingFrame.name}` : "Tambah & Kelola Frame 3D"}
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] text-[#526579]">
              {editingFrame
                ? "Perbarui detail frame, kalibrasi 3D, atau unggah file .glb baru untuk menggantikan model lama."
                : "Unggah model 3D .glb dari Tripo3D atau Meshy beserta detail produk, atau pilih frame di bawah untuk diedit."}
            </p>
          </div>
          {editingFrame && (
            <button
              type="button"
              onClick={cancelEditFrame}
              className="self-start rounded-full bg-white px-4 py-2 text-[13px] font-medium text-[#102A43] shadow-sm ring-1 ring-black/10 hover:bg-black/[0.04]"
            >
              Batal Edit • Mode Tambah Baru
            </button>
          )}
        </div>

        {/* Action Toast */}
        <AnimatePresence>
          {actionNotice && !createdFrame && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-6 flex items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-[13px] font-medium text-emerald-700 ring-1 ring-emerald-200"
            >
              <span>{actionNotice}</span>
              <button
                type="button"
                onClick={() => setActionNotice("")}
                className="rounded-full p-1 hover:bg-emerald-100"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Success Notification Card */}
        <AnimatePresence>
          {createdFrame && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={SPRING_TRANSITION}
              className="mb-6 rounded-[24px] bg-white p-5 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.06)] ring-1 ring-emerald-500/30"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#102A43]">
                      {createdFrame.name} berhasil dipublikasikan!
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#526579] tabular-nums">
                      SKU: {createdFrame.sku} • {formatRupiah(createdFrame.price)} • Model:{" "}
                      <span className="font-medium text-[#102A43]">
                        {createdFrame.model3dUrl}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/"
                    className="rounded-full bg-[#102A43]/[0.06] px-4 py-2 text-[13px] font-medium text-[#102A43] hover:bg-[#102A43]/[0.11]"
                  >
                    Lihat di Katalog
                  </Link>
                  <Link
                    href={`/?tryOn=${encodeURIComponent(createdFrame.slug || createdFrame.id)}`}
                    className="flex items-center gap-2 rounded-full bg-[#102A43] px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-[#0B1F33]"
                  >
                    <ScanFace className="h-4 w-4 text-[#AFC8DF]" />
                    <span>Coba di 3D Virtual Try-On</span>
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error Alert */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-6 flex items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700 ring-1 ring-red-200"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage("")}
                className="rounded-full p-1 hover:bg-red-100"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Product Information */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-[24px] bg-white p-6 shadow-[0_8px_32px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.04]">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#526579]">
                Informasi Produk
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    Nama Frame <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => handleFieldChange("name", e.target.value)}
                    placeholder="Contoh: Halo Wire 47 Titanium"
                    className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-[14px] text-[#102A43] placeholder:text-[#8E8E93] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    SKU Unik <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => handleFieldChange("sku", e.target.value)}
                    placeholder="OPT-NEW-009"
                    className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-[14px] uppercase text-[#102A43] placeholder:text-[#8E8E93] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    Brand / Seri <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.brand}
                    onChange={(e) => handleFieldChange("brand", e.target.value)}
                    placeholder="Kyoto Titanium"
                    className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-[14px] text-[#102A43] placeholder:text-[#8E8E93] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    Harga (Rp) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    required
                    value={form.price}
                    onChange={(e) => handleFieldChange("price", e.target.value)}
                    className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-[14px] tabular-nums text-[#102A43] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    Stok Awal
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={(e) => handleFieldChange("stock", e.target.value)}
                    className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-[14px] tabular-nums text-[#102A43] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    Material
                  </label>
                  <select
                    value={form.material}
                    onChange={(e) => handleFieldChange("material", e.target.value)}
                    className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-[14px] text-[#102A43] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  >
                    {MATERIAL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    Gaya Frame
                  </label>
                  <select
                    value={form.frameStyle}
                    onChange={(e) => handleFieldChange("frameStyle", e.target.value)}
                    className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-[14px] text-[#102A43] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  >
                    {STYLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    Gender
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {GENDER_OPTIONS.map((opt) => {
                      const active = form.gender === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleFieldChange("gender", opt.value)}
                          className={cn(
                            "rounded-full py-2 text-[12px] font-medium transition-all",
                            active
                              ? "bg-[#102A43] text-white shadow-sm"
                              : "bg-[#F4F7FB] text-[#526579] hover:text-[#102A43]"
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[12px] font-medium text-[#102A43]">
                    Deskripsi Frame
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => handleFieldChange("description", e.target.value)}
                    placeholder="Ceritakan karakter desain, kenyamanan nosepad, atau keunggulan material frame ini..."
                    className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3.5 py-2.5 text-[14px] text-[#102A43] placeholder:text-[#8E8E93] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Face Shape & Color Swatches Card */}
            <div className="rounded-[24px] bg-white p-6 shadow-[0_8px_32px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.04]">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#526579]">
                Rekomendasi Bentuk Wajah & Warna
              </h2>

              <div className="mt-4">
                <label className="mb-2 block text-[12px] font-medium text-[#102A43]">
                  Bentuk Wajah yang Cocok
                </label>
                <div className="flex flex-wrap gap-2">
                  {FACE_SHAPE_CHIPS.map((chip) => {
                    const active = selectedShapes.includes(chip.value);
                    return (
                      <button
                        key={chip.value}
                        type="button"
                        onClick={() => toggleFaceShape(chip.value)}
                        className={cn(
                          "rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-all",
                          active
                            ? "bg-gradient-to-r from-[#244F78] to-[#4D6F8D] text-white shadow-sm"
                            : "bg-[#F4F7FB] text-[#526579] hover:text-[#102A43]"
                        )}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 border-t border-black/[0.06] pt-4">
                <label className="mb-2 block text-[12px] font-medium text-[#102A43]">
                  Pilihan Warna Swatch
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {PRESET_COLORS.map((preset) => {
                    const active = colors.some(
                      (c) => c.hex.toLowerCase() === preset.hex.toLowerCase()
                    );
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => togglePresetColor(preset)}
                        className={cn(
                          "flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all",
                          active
                            ? "border-[#102A43] bg-[#102A43]/[0.05] text-[#102A43]"
                            : "border-black/10 bg-white text-[#526579]"
                        )}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span>{preset.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Color Picker */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    value={customColorHex}
                    onChange={(e) => setCustomColorHex(e.target.value)}
                    aria-label="Pilih warna kustom"
                    className="h-9 w-11 cursor-pointer rounded-lg border border-black/10 bg-white p-0.5"
                  />
                  <input
                    type="text"
                    value={customColorName}
                    onChange={(e) => setCustomColorName(e.target.value)}
                    placeholder="Nama warna (mis. Rose Gold)"
                    className="flex-1 min-w-[160px] rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3 py-1.5 text-[13px] text-[#102A43] placeholder:text-[#8E8E93] focus:border-[#244F78] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomColor}
                    className="flex items-center gap-1 rounded-full bg-[#102A43]/[0.07] px-3.5 py-2 text-[12px] font-medium text-[#102A43] hover:bg-[#102A43]/[0.12]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Warna</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: .glb Upload, Thumbnail Upload & 3D Calibration */}
          <div className="lg:col-span-5 space-y-6">
            {/* .glb 3D Model Upload Card */}
            <div className="rounded-[24px] bg-white p-6 shadow-[0_8px_32px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.04]">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#526579]">
                  Aset Model 3D (.GLB) <span className="text-red-500">*</span>
                </h2>
                <span className="rounded-full bg-[#244F78]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#244F78]">
                  Tripo3D / Meshy
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingGlb(true);
                }}
                onDragLeave={() => setIsDraggingGlb(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingGlb(false);
                  const dropped = e.dataTransfer.files?.[0];
                  validateAndSetGlb(dropped);
                }}
                onClick={() => glbInputRef.current?.click()}
                className={cn(
                  "mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all",
                  isDraggingGlb
                    ? "border-[#244F78] bg-[#244F78]/[0.05]"
                    : modelFile
                      ? "border-emerald-500/50 bg-emerald-500/[0.04]"
                      : "border-black/15 bg-[#F4F7FB]/60 hover:border-[#102A43]/40"
                )}
              >
                <input
                  ref={glbInputRef}
                  type="file"
                  accept=".glb"
                  onChange={(e) => validateAndSetGlb(e.target.files?.[0])}
                  className="hidden"
                />

                {modelFile ? (
                  <>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
                      <Box className="h-5 w-5" />
                    </span>
                    <p className="mt-2.5 text-[13px] font-semibold text-[#102A43] break-all">
                      {modelFile.name}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#526579] tabular-nums">
                      {(modelFile.size / (1024 * 1024)).toFixed(2)} MB • Siap diunggah ke /models/
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setModelFile(null);
                      }}
                      className="mt-3 flex items-center gap-1 rounded-full bg-black/[0.06] px-3 py-1 text-[11px] font-medium text-[#102A43] hover:bg-black/[0.12]"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Ganti File</span>
                    </button>
                  </>
                ) : (
                  <>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#102A43] shadow-sm ring-1 ring-black/[0.06]">
                      <UploadCloud className="h-5 w-5" />
                    </span>
                    <p className="mt-2.5 text-[13px] font-medium text-[#102A43]">
                      Klik atau tarik file <span className="font-semibold">.glb</span> ke sini
                    </p>
                    <p className="mt-1 text-[11px] text-[#526579]">
                      Otomatis tersimpan ke <code className="text-[#102A43]">public/models/</code>
                    </p>
                  </>
                )}
              </div>

              {/* Optional Thumbnail Upload */}
              <div className="mt-5">
                <label className="mb-2 block text-[12px] font-medium text-[#102A43]">
                  Foto Thumbnail (Opsional)
                </label>
                <div
                  onClick={() => thumbInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-3.5 rounded-2xl border border-black/10 bg-[#F4F7FB]/60 p-3 transition-colors hover:bg-[#F4F7FB]"
                >
                  <input
                    ref={thumbInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    onChange={(e) => handleThumbnailSelect(e.target.files?.[0])}
                    className="hidden"
                  />
                  {thumbnailPreview ? (
                    <img
                      src={thumbnailPreview}
                      alt="Preview thumbnail"
                      className="h-14 w-14 rounded-xl object-cover ring-1 ring-black/10"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white text-[#526579] ring-1 ring-black/[0.06]">
                      <ImagePlus className="h-5 w-5" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-[#102A43]">
                      {thumbnailFile ? thumbnailFile.name : "Pilih foto produk (.jpg / .png / .webp)"}
                    </p>
                    <p className="text-[11px] text-[#526579]">
                      {thumbnailFile
                        ? `${(thumbnailFile.size / 1024).toFixed(0)} KB • Disimpan ke public/images/`
                        : "Opsional — klik untuk memilih gambar"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Optional Initial 3D Calibration Card */}
            <div className="rounded-[24px] bg-white p-6 shadow-[0_8px_32px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.04]">
              <button
                type="button"
                onClick={() => setShowCalibration((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[#526579]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#526579]">
                    Kalibrasi 3D Awal (Opsional)
                  </span>
                </div>
                <span className="text-[12px] font-medium text-[#244F78]">
                  {showCalibration ? "Sembunyikan" : "Atur"}
                </span>
              </button>

              {showCalibration && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    { key: "defaultScale", label: "Default Scale", step: "0.01" },
                    { key: "templeLength", label: "Temple Length", step: "0.01" },
                    { key: "offsetX", label: "Offset X", step: "0.01" },
                    { key: "offsetY", label: "Offset Y", step: "0.01" },
                    { key: "offsetZ", label: "Offset Z", step: "0.01" },
                  ].map((item) => (
                    <div key={item.key}>
                      <label className="mb-1 block text-[11px] font-medium text-[#526579]">
                        {item.label}
                      </label>
                      <input
                        type="number"
                        step={item.step}
                        value={form[item.key]}
                        onChange={(e) => handleFieldChange(item.key, e.target.value)}
                        className="w-full rounded-xl border border-black/10 bg-[#F4F7FB]/60 px-3 py-2 text-[13px] tabular-nums text-[#102A43] focus:border-[#244F78] focus:bg-white focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              <motion.button
                type="submit"
                disabled={submitting}
                whileTap={{ scale: 0.98 }}
                transition={SPRING_TRANSITION}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#102A43] px-6 py-3.5 text-[14px] font-semibold text-white shadow-[0_6px_20px_rgba(29,29,31,0.22)] transition-colors hover:bg-[#0B1F33] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Mengunggah & Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-4 w-4 text-[#AFC8DF]" />
                    <span>
                      {editingFrame ? "Simpan Perubahan" : "Simpan & Publikasikan Frame"}
                    </span>
                  </>
                )}
              </motion.button>

              {editingFrame && !modelFile && (
                <p className="mt-2.5 text-center text-[11px] text-[#526579]">
                  Model 3D saat ini:{" "}
                  <span className="font-semibold text-[#102A43]">
                    {(editingFrame.model3dUrl || editingFrame.modelUrl || "").split("/").pop()}
                  </span>{" "}
                  (biarkan kosong jika tidak ingin mengganti)
                </p>
              )}
            </div>
          </div>
        </form>

        {/* Database Frames Management List */}
        <section className="mt-10 rounded-[24px] bg-white p-6 shadow-[0_8px_32px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.04]">
          <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#244F78]">
                INVENTARIS DATABASE MYSQL
              </p>
              <h2 className="mt-0.5 text-[18px] font-semibold tracking-tight text-[#102A43]">
                Daftar Seluruh Frame ({framesList.length})
              </h2>
            </div>
          </div>

          {loadingList ? (
            <div className="flex items-center justify-center py-10 text-[13px] text-[#526579]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Memuat daftar frame...
            </div>
          ) : framesList.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#526579]">
              Belum ada frame di database. Silakan tambahkan frame baru melalui form di atas.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-black/[0.05]">
              {framesList.map((item) => {
                const glbName =
                  (item.model3dUrl || item.modelUrl || "").split("/").pop() ||
                  "Belum ada .glb";
                const isBeingEdited = editingFrame?.id === item.id;
                return (
                  <div
                    key={item.id || item.sku}
                    className={cn(
                      "flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 rounded-2xl transition-colors",
                      isBeingEdited ? "bg-[#244F78]/[0.06]" : "hover:bg-[#F4F7FB]/70"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-semibold text-[#102A43]">
                          {item.name}
                        </span>
                        <span className="rounded-full bg-[#F4F7FB] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#526579] ring-1 ring-black/[0.05]">
                          {item.sku}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#244F78]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#244F78]">
                          <Box className="h-3 w-3" />
                          <span className="truncate max-w-[220px]">{glbName}</span>
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-[#526579] tabular-nums">
                        {item.brand || item.series} • {formatRupiah(item.price)} • Stok:{" "}
                        {item.stock ?? 0} • {item.frameStyle || item.shapeStyle}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditFrame(item)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F7FB] px-3.5 py-1.5 text-[12px] font-semibold text-[#102A43] ring-1 ring-black/[0.06] hover:bg-[#102A43] hover:text-white transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDeleteFrame(item)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-1.5 text-[12px] font-semibold text-red-600 ring-1 ring-red-200/70 hover:bg-red-600 hover:text-white transition-colors disabled:opacity-60"
                      >
                        {deletingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
