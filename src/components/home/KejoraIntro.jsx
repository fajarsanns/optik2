"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Canvas, useFrame } from "@react-three/fiber";
import { Glasses, Move3D, Sparkles } from "lucide-react";
import GlassesModel3D from "@/components/try-on/GlassesModel3D";
import { SPRING_TRANSITION } from "@/lib/utils";

function blackColorIndex(colors = []) {
  const namedBlack = colors.findIndex((item) =>
    /black|noir|obsidian|ink|midnight|graphite/i.test(item.name || "")
  );
  if (namedBlack >= 0) return namedBlack;

  return colors.findIndex((item) => {
    const hex = item.hex?.replace("#", "");
    if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return false;
    const channels = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16));
    return channels.reduce((sum, value) => sum + value, 0) / 3 < 80;
  });
}

function CursorFollowModel({ frame, color, cursorRotation }) {
  const model = useRef(null);

  useFrame((state, delta) => {
    if (!model.current) return;
    const isIdle = !cursorRotation.current.hasMoved;
    const targetX = isIdle ? Math.sin(state.clock.elapsedTime * 0.28) * 0.08 : cursorRotation.current.x;
    const targetY = isIdle ? Math.sin(state.clock.elapsedTime * 0.38) * 0.24 : cursorRotation.current.y;
    const targetZ = isIdle ? Math.sin(state.clock.elapsedTime * 0.32) * 0.055 : cursorRotation.current.z;
    const smooth = 1 - Math.exp(-delta * 5);
    model.current.rotation.x += (targetX - model.current.rotation.x) * smooth;
    model.current.rotation.y += (targetY - model.current.rotation.y) * smooth;
    model.current.rotation.z += (targetZ - model.current.rotation.z) * smooth;
  });

  return (
    <group ref={model}>
      <GlassesModel3D
        frame={frame}
        color={color}
        frameColorOverride="#111214"
        lensTint="rgba(36, 79, 120, 0.12)"
      />
    </group>
  );
}

export default function KejoraIntro({ frames = [] }) {
  const [open, setOpen] = useState(true);
  const [isEntering, setIsEntering] = useState(false);
  const doubleBridgeIndex = frames.findIndex((item) => /double[ -]?bridge/i.test(item.name || ""));
  const [activeIndex, setActiveIndex] = useState(doubleBridgeIndex >= 0 ? doubleBridgeIndex : 0);
  const cursorRotation = useRef({ x: 0, y: 0, z: 0, hasMoved: false });
  const frame = frames[activeIndex] || frames[0];
  const preferredColorIndex = blackColorIndex(frame?.colors);
  const color = frame?.colors?.[preferredColorIndex >= 0 ? preferredColorIndex : 0] || frame?.colors?.[0];

  useEffect(() => {
    const preferredFrameIndex = frames.findIndex((item) => /double[ -]?bridge/i.test(item.name || ""));
    if (preferredFrameIndex >= 0) setActiveIndex(preferredFrameIndex);
  }, [frames]);

  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("tryOn")) {
      setOpen(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const enter = () => {
    if (isEntering) return;
    setIsEntering(true);
    window.setTimeout(() => setOpen(false), 620);
  };

  if (!frame) return null;

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          className="kejora-intro fixed inset-0 z-[100] flex min-h-[100svh] flex-col overflow-hidden"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -24, scale: 1.045 }}
          transition={{ duration: 0.56, ease: [0.76, 0, 0.24, 1] }}
          aria-label="Pembuka Kejora Optik"
        >
          <div className="kejora-intro-grain" aria-hidden="true" />
          <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10 sm:py-7">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#102A43] text-white">
                <Glasses className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold tracking-[0.16em] text-[#102A43]">KEJORA OPTIK</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-[#75889C]">Eyewear, in your element</p>
              </div>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#75889C]">Koleksi pilihan Kejora</span>
          </header>

          <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-0 px-5 pb-8 sm:px-10 lg:grid-cols-2 lg:px-16">
            <div className="order-2 relative z-10 mx-auto w-full max-w-xl text-center lg:order-1 lg:mx-0 lg:text-left">
              <motion.p
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.6 }}
                className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#102A43]/10 bg-white/65 px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#526579] shadow-sm backdrop-blur"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#a45135]" /> Cara baru menemukan frame yang pas
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.28, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
                className="font-serif text-[clamp(2.7rem,5.4vw,5rem)] leading-[0.98] tracking-[-0.055em] text-[#102A43]"
              >
                Gaya yang pas,
                <br />
                <span className="kejora-intro-accent">dimulai dari sini.</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.42, duration: 0.6 }}
                className="mx-auto mt-6 max-w-md text-sm leading-7 text-[#526579] sm:text-base lg:mx-0"
              >
                Putar kacamata, lihat dari setiap sudut, lalu temukan frame yang terasa paling kamu.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.54, duration: 0.6 }}
                className="mt-8 flex flex-col items-center gap-2 text-[11px] font-medium text-[#75889C] sm:flex-row sm:justify-center sm:gap-5 lg:justify-start"
              >
                <span className="inline-flex items-center gap-2"><Move3D className="h-4 w-4" /> Gerakkan kursor untuk mengubah sudut</span>
                <span className="hidden h-1 w-1 rounded-full bg-[#a45135] sm:block" />
                <span>Klik kacamata untuk masuk</span>
              </motion.div>

            </div>

            <motion.div
              className="order-1 relative mx-auto h-[min(48svh,440px)] w-full max-w-[650px] lg:order-2 lg:h-[min(76svh,700px)]"
              onPointerMove={(event) => {
                const { movementX = 0, movementY = 0 } = event.nativeEvent;
                cursorRotation.current = {
                  y: cursorRotation.current.y + movementX * 0.012,
                  x: Math.max(-1.3, Math.min(1.3, cursorRotation.current.x - movementY * 0.009)),
                  z: cursorRotation.current.z + movementY * 0.006,
                  hasMoved: true,
                };
              }}
              initial={{ opacity: 0, scale: 0.84, rotate: -5 }}
              animate={{
                opacity: isEntering ? 0 : 1,
                scale: isEntering ? 2.15 : 1,
                rotate: 0,
                filter: isEntering ? "blur(9px)" : "blur(0px)",
              }}
              transition={isEntering
                ? { duration: 0.62, ease: [0.22, 0.72, 0.24, 1] }
                : { delay: 0.22, duration: 1.05, ...SPRING_TRANSITION }}
              key={frame.id}
            >
              <div className="kejora-intro-orbit kejora-orbit-one" />
              <div className="kejora-intro-orbit kejora-orbit-two" />
              <div className="kejora-intro-glow" />
              <Canvas camera={{ position: [0, 0, 2.65], fov: 38 }} dpr={[1, 1.7]}>
                <ambientLight intensity={1.5} />
                <directionalLight position={[3, 4, 5]} intensity={2.2} />
                <pointLight position={[-3, -1, 3]} intensity={1.1} color="#e2a27b" />
                <Suspense fallback={null}>
                  <CursorFollowModel
                    frame={frame}
                    color={color}
                    cursorRotation={cursorRotation}
                  />
                </Suspense>
              </Canvas>
              <button
                type="button"
                onClick={enter}
                disabled={isEntering}
                className="kejora-frame-hitarea"
                aria-label={`Klik ${frame.name} untuk masuk ke halaman Kejora`}
                title="Klik untuk masuk"
              />
              <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/65 bg-white/60 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.17em] text-[#526579] shadow-sm backdrop-blur-md">
                {frame.series || "Koleksi Kejora"} <span className="mx-1.5 text-[#a45135]">·</span> 3D Interactive
              </div>
            </motion.div>
          </div>

          <footer className="relative z-10 flex items-center justify-between px-6 pb-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#75889C] sm:px-10 sm:pb-7">
            <span>Temukan sudut pandangmu</span>
            <span>01 / 01</span>
          </footer>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
