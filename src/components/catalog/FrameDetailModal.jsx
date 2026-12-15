"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Canvas, useFrame } from "@react-three/fiber";
import { ArrowUpRight, Check, Move3D, ScanFace, X } from "lucide-react";
import GlassesModel3D from "@/components/try-on/GlassesModel3D";
import { formatRupiah, SPRING_TRANSITION } from "@/lib/utils";

const FRAME_STYLE_LABELS = {
  aviator: "Aviator",
  panto: "Panto",
  square: "Kotak",
  round: "Bulat",
  cateye: "Cat-eye",
  browline: "Browline",
  geometric: "Geometric",
  oval: "Oval tanpa bingkai",
};

function getFrameStyle(frame) {
  const key = String(frame.frameStyle || frame.shapeStyle || "").toLowerCase();
  if (FRAME_STYLE_LABELS[key]) return FRAME_STYLE_LABELS[key];
  return key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Optik";
}

function RotatingFrame({ frame, color }) {
  const group = useRef(null);
  useFrame((state, delta) => {
    if (!group.current) return;
    const time = state.clock.elapsedTime;
    const ease = 1 - Math.exp(-delta * 2.4);
    const targetX = Math.sin(time * 0.48) * 0.38;
    const targetY = time * 0.32;
    const targetZ = Math.sin(time * 0.36) * 0.16;
    group.current.rotation.x += (targetX - group.current.rotation.x) * ease;
    group.current.rotation.y += (targetY - group.current.rotation.y) * ease;
    group.current.rotation.z += (targetZ - group.current.rotation.z) * ease;
  });

  return (
    <group ref={group}>
      <GlassesModel3D frame={frame} color={color} lensTint="rgba(36, 79, 120, 0.12)" />
    </group>
  );
}

export default function FrameDetailModal({ frame, colorIndex = 0, onClose, onTryOn }) {
  const color = frame?.colors?.[colorIndex] || frame?.colors?.[0];

  useEffect(() => {
    if (!frame) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [frame, onClose]);

  return (
    <AnimatePresence>
      {frame && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[#102A43]/55 p-3 backdrop-blur-md sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="frame-detail-title"
            className="my-auto grid w-full max-w-6xl overflow-hidden rounded-[30px] bg-[#f6f2e9] shadow-[0_32px_100px_rgba(0,0,0,.3)] ring-1 ring-white/50 lg:grid-cols-[1.1fr_.9fr]"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={SPRING_TRANSITION}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative min-h-[330px] overflow-hidden bg-[radial-gradient(ellipse_at_50%_45%,#fff_0%,#f0e8da_74%,#e9dfd0_100%)] sm:min-h-[460px]">
              <div className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: "radial-gradient(#102A43 0.7px, transparent 0.7px)", backgroundSize: "18px 18px", maskImage: "linear-gradient(transparent, black 40%, transparent)" }} />
              <div className="absolute left-6 top-6 z-10 rounded-full border border-white/70 bg-white/65 px-3 py-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#526579] shadow-sm backdrop-blur">
                360° frame view
              </div>
              <button type="button" onClick={onClose} aria-label="Tutup detail frame" className="absolute right-5 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-[#102A43] shadow-sm transition hover:rotate-90 hover:bg-white lg:hidden">
                <X className="h-4 w-4" />
              </button>
              <Canvas camera={{ position: [0, 0, 2.55], fov: 40 }} dpr={[1, 1.6]}>
                <ambientLight intensity={1.25} />
                <directionalLight position={[3, 4, 4]} intensity={2.1} />
                <directionalLight position={[-3, 1, 2]} intensity={1.1} color="#d6a07a" />
                <RotatingFrame frame={frame} color={color} />
              </Canvas>
              <div className="pointer-events-none absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/70 bg-white/70 px-4 py-2.5 text-[11px] font-medium text-[#526579] shadow-lg backdrop-blur">
                <Move3D className="h-4 w-4 text-[#a45135]" /> Tampilan 3D berputar otomatis
              </div>
              <div className="pointer-events-none absolute bottom-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-[#a45135]/45 to-transparent lg:hidden" />
            </div>

            <div className="relative flex flex-col justify-between p-6 sm:p-9 lg:p-11">
              <button type="button" onClick={onClose} aria-label="Tutup detail frame" className="absolute right-7 top-7 hidden h-10 w-10 items-center justify-center rounded-full bg-white/75 text-[#526579] transition hover:rotate-90 hover:text-[#102A43] lg:flex">
                <X className="h-4 w-4" />
              </button>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a45135]">{frame.series || "Koleksi Kejora"}</p>
                <h2 id="frame-detail-title" className="mt-3 max-w-md font-serif text-4xl leading-[.98] tracking-[-.055em] text-[#102A43] sm:text-5xl">{frame.name}</h2>
                <p className="mt-4 max-w-md text-sm leading-6 text-[#526579]">{frame.description || `${getFrameStyle(frame)} dengan detail pilihan Kejora untuk melengkapi gaya sehari-hari.`}</p>

                <div className="mt-7 flex items-end justify-between border-b border-[#102A43]/10 pb-5">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-[.16em] text-[#75889C]">Harga frame</span>
                    <span className="mt-1 block text-2xl font-semibold tracking-tight text-[#102A43]">{formatRupiah(frame.price)}</span>
                  </div>
                  {color && <span className="mb-1 inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-2 text-xs font-medium text-[#526579]"><span className="h-3 w-3 rounded-full ring-1 ring-black/10" style={{ backgroundColor: color.hex }} />{color.name}</span>}
                </div>

                <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-5">
                  <DetailFact label="Gaya frame" value={getFrameStyle(frame)} />
                  <DetailFact label="Material" value={frame.materialEnum || frame.material || "Metal"} />
                  <DetailFact label="Dimensi" value={frame.dimensions || "Ukuran standar"} />
                  <DetailFact label="Bobot" value={frame.weightGram ? `${frame.weightGram} g` : "Ringan"} />
                </div>

                <div className="mt-7 rounded-2xl border border-[#102A43]/[.07] bg-white/55 p-4">
                  <span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#75889C]">Direkomendasikan untuk</span>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(frame.recommendedFaces || ["Oval", "Kotak"]).map((shape) => (
                      <span key={shape} className="inline-flex items-center gap-1.5 rounded-full bg-[#e8eee7] px-3 py-1.5 text-xs font-semibold text-[#36564a]"><Check className="h-3 w-3" /> Wajah {shape}</span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={() => onTryOn?.(frame, colorIndex)} className="group inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#102A43] px-5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(16,42,67,.2)] transition hover:-translate-y-0.5 hover:bg-[#173b5d]">
                  <ScanFace className="h-4 w-4 text-[#c5d8e9]" /> Coba 3D <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
                <button type="button" onClick={onClose} className="h-12 rounded-full border border-[#102A43]/15 px-6 text-sm font-semibold text-[#526579] transition hover:bg-white/70 hover:text-[#102A43]">Kembali ke katalog</button>
              </div>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function DetailFact({ label, value }) {
  return (
    <div>
      <span className="block text-[10px] font-semibold uppercase tracking-[.14em] text-[#75889C]">{label}</span>
      <span className="mt-1 block text-sm font-semibold text-[#102A43]">{value}</span>
    </div>
  );
}
