"use client";

import { useEffect } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

export default function CursorAura() {
  const pointerX = useMotionValue(-500);
  const pointerY = useMotionValue(-500);
  const x = useSpring(pointerX, { stiffness: 90, damping: 22, mass: 0.7 });
  const y = useSpring(pointerY, { stiffness: 90, damping: 22, mass: 0.7 });

  useEffect(() => {
    const onPointerMove = (event) => {
      pointerX.set(event.clientX - 190);
      pointerY.set(event.clientY - 190);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [pointerX, pointerY]);

  return (
    <motion.div
      aria-hidden="true"
      className="cursor-aura"
      style={{ x, y }}
    />
  );
}
