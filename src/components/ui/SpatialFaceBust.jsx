"use client";

import React, { useId } from "react";
import { motion } from "framer-motion";

/**
 * Architectural 3D Sculpted Biometric Studio Bust + Sapphire-Teal AI Face Landmark Mesh.
 * Inspired by Apple visionOS Persona & Face ID calibration aesthetics.
 * Morphs cleanly between "Oval" and "Kotak" facial geometry so users can compare frame fit without clip-art.
 */
export default function SpatialFaceBust({
  faceShape = "Oval",
  showMesh = true,
  darkStage = false,
  className = "",
  eyewearOverlay = null,
}) {
  const uid = useId().replace(/:/g, "");
  const isSquare = faceShape === "Kotak";

  // Head contour path: smooth tapered oval vs defined angular square jaw
  const headPath = isSquare
    ? "M 200 62 C 266 62, 302 104, 300 174 C 299 224, 294 268, 276 296 C 256 320, 228 330, 200 330 C 172 330, 144 320, 124 296 C 106 268, 101 224, 100 174 C 98 104, 134 62, 200 62 Z"
    : "M 200 62 C 264 62, 298 108, 295 178 C 292 238, 264 304, 224 326 C 210 333, 190 333, 176 326 C 136 304, 108 238, 105 178 C 102 108, 136 62, 200 62 Z";

  // Inner biometric mesh contour
  const innerMeshPath = isSquare
    ? "M 200 84 C 250 84, 280 116, 278 176 C 277 220, 272 256, 258 278 C 241 298, 220 306, 200 306 C 180 306, 159 298, 142 278 C 128 256, 123 220, 122 176 C 120 116, 150 84, 200 84 Z"
    : "M 200 84 C 248 84, 276 120, 274 178 C 271 226, 248 282, 216 301 C 206 307, 194 307, 184 301 C 152 282, 129 226, 126 178 C 124 120, 152 84, 200 84 Z";

  return (
    <div className={`relative w-full h-full select-none overflow-hidden ${className}`}>
      {/* Studio Ambient Backdrop */}
      <div
        className="absolute inset-0"
        style={{
          background: darkStage
            ? "radial-gradient(circle at 50% 38%, #2C3038 0%, #1B1D22 58%, #121316 100%)"
            : "radial-gradient(circle at 50% 36%, #FFFFFF 0%, #ECEEF2 56%, #DFE2E8 100%)",
        }}
      />

      {/* Subtle Spatial Grid Calibration Horizon */}
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage: darkStage
            ? "radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)"
            : "radial-gradient(rgba(29,29,31,0.22) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative flex h-full w-full items-center justify-center">
        <div className="relative aspect-[400/460] h-full max-h-full max-w-full">
          <svg
            viewBox="0 0 400 460"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full"
            preserveAspectRatio="xMidYMid meet"
          >
        <defs>
          {/* Sculpted Alabaster / Studio Bust Lighting */}
          <radialGradient id={`bust-skin-${uid}`} cx="48%" cy="34%" r="62%">
            <stop offset="0%" stopColor={darkStage ? "#F4F5F8" : "#FFFFFF"} />
            <stop offset="52%" stopColor={darkStage ? "#D9DCE3" : "#EAECEF"} />
            <stop offset="85%" stopColor={darkStage ? "#B5BAC5" : "#D3D7DF"} />
            <stop offset="100%" stopColor={darkStage ? "#969CA9" : "#C2C7D1"} />
          </radialGradient>

          <linearGradient id={`neck-grad-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor={darkStage ? "#AEB3BF" : "#C9CDD7"} />
            <stop offset="35%" stopColor={darkStage ? "#CDD1DB" : "#E1E4EB"} />
            <stop offset="100%" stopColor={darkStage ? "#9EA4B2" : "#CFD3DC"} />
          </linearGradient>

          <linearGradient id={`sapphire-teal-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#244F78" />
            <stop offset="100%" stopColor="#4D6F8D" />
          </linearGradient>

          <radialGradient id={`cheek-shadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#8E94A2" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#8E94A2" stopOpacity="0" />
          </radialGradient>

          <filter id={`soft-blur-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="8" />
          </filter>
        </defs>

        {/* Shoulders & Neck Sculpt */}
        <path
          d="M 55 460 C 66 398, 118 374, 158 364 L 160 308 L 240 308 L 242 364 C 282 374, 334 398, 345 460 Z"
          fill={`url(#neck-grad-${uid})`}
        />
        {/* Chin cast shadow on neck */}
        <ellipse
          cx="200"
          cy="334"
          rx={isSquare ? "54" : "44"}
          ry="16"
          fill="#7D8391"
          opacity="0.28"
          filter={`url(#soft-blur-${uid})`}
        />

        {/* Ears (Temple Anchor Reference Points for Eyewear) */}
        <path
          d="M 103 176 C 90 174, 86 192, 90 212 C 93 226, 100 232, 107 228"
          fill={darkStage ? "#C5C9D3" : "#D6DAE2"}
          stroke={darkStage ? "#AEB3BF" : "#C5C9D3"}
          strokeWidth="2"
        />
        <path
          d="M 297 176 C 310 174, 314 192, 310 212 C 307 226, 300 232, 293 228"
          fill={darkStage ? "#C5C9D3" : "#D6DAE2"}
          stroke={darkStage ? "#AEB3BF" : "#C5C9D3"}
          strokeWidth="2"
        />

        {/* Main Sculpted Head Form */}
        <path
          d={headPath}
          fill={`url(#bust-skin-${uid})`}
          stroke={darkStage ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.85)"}
          strokeWidth="1.5"
        />

        {/* Subtle Sculptural Facial Planes (Brow Ridge, Nose Bridge, Cheekbones, Lips) */}
        <ellipse cx="148" cy="218" rx="28" ry="22" fill={`url(#cheek-shadow-${uid})`} />
        <ellipse cx="252" cy="218" rx="28" ry="22" fill={`url(#cheek-shadow-${uid})`} />

        {/* Soft Brow Arch Shading */}
        <path
          d="M 134 176 Q 158 166 181 175"
          stroke="#9BA1AF"
          strokeWidth="4.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d="M 266 176 Q 242 166 219 175"
          stroke="#9BA1AF"
          strokeWidth="4.5"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* Minimalist Sculpted Eyes (Aligned at Y=198 -> ~43% of 460 viewBox height) */}
        <g opacity="0.62">
          <path
            d="M 141 198 Q 159 188 177 198 Q 159 206 141 198 Z"
            fill="#FFFFFF"
            stroke="#8A909E"
            strokeWidth="1.6"
          />
          <circle cx="159" cy="198" r="5.5" fill="#5B6170" />
          <circle cx="157.5" cy="196.5" r="1.8" fill="#FFFFFF" />

          <path
            d="M 223 198 Q 241 188 259 198 Q 241 206 223 198 Z"
            fill="#FFFFFF"
            stroke="#8A909E"
            strokeWidth="1.6"
          />
          <circle cx="241" cy="198" r="5.5" fill="#5B6170" />
          <circle cx="239.5" cy="196.5" r="1.8" fill="#FFFFFF" />
        </g>

        {/* Sculpted Nose Bridge & Tip */}
        <path
          d="M 195 184 L 191 236 Q 200 245 209 236 L 205 184"
          fill="none"
          stroke="#A6ACB9"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.52"
        />
        <path
          d="M 188 240 Q 200 248 212 240"
          stroke="#959BA8"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.5"
        />

        {/* Subtle Sculpted Lips */}
        <path
          d="M 176 276 Q 188 271 200 275 Q 212 271 224 276 Q 200 287 176 276 Z"
          fill="#C2C7D2"
          opacity="0.55"
        />
        <path
          d="M 177 276 Q 200 279 223 276"
          stroke="#979DAA"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* AI Face Landmark Tracking Overlay (Sapphire-Teal #244F78 -> #4D6F8D) */}
        {showMesh && (
          <g>
            {/* Outer Biometric Contour */}
            <path
              d={innerMeshPath}
              stroke={`url(#sapphire-teal-${uid})`}
              strokeWidth="1.2"
              strokeDasharray="4 4"
              opacity="0.65"
            />

            {/* Vertical Symmetry Axis & Horizontal Pupillary Distance (PD) Axis */}
            <line
              x1="200"
              y1="78"
              x2="200"
              y2="316"
              stroke={`url(#sapphire-teal-${uid})`}
              strokeWidth="1"
              strokeDasharray="3 5"
              opacity="0.45"
            />
            <line
              x1="112"
              y1="198"
              x2="288"
              y2="198"
              stroke={`url(#sapphire-teal-${uid})`}
              strokeWidth="1"
              strokeDasharray="3 5"
              opacity="0.5"
            />

            {/* Triangulated Landmark Vectors */}
            <g stroke={`url(#sapphire-teal-${uid})`} strokeWidth="0.9" opacity="0.35">
              <path d="M 159 198 L 200 184 L 241 198" />
              <path d="M 159 198 L 200 238 L 241 198" />
              <path d="M 130 220 L 159 198 L 136 154" />
              <path d="M 270 220 L 241 198 L 264 154" />
              <path d="M 130 220 L 200 238 L 270 220" />
              <path d="M 142 278 L 200 276 L 258 278" />
              <path d="M 142 278 L 200 306 L 258 278" />
            </g>

            {/* Key Biometric Anchor Nodes */}
            {[
              [200, 84],
              [159, 198],
              [241, 198],
              [200, 184],
              [200, 238],
              [124, 198],
              [276, 198],
              [130, 220],
              [270, 220],
              [142, 278],
              [258, 278],
              [200, 306],
            ].map(([cx, cy], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r="4.5" fill="#244F78" opacity="0.16" />
                <circle cx={cx} cy={cy} r="2.1" fill="#4D6F8D" />
              </g>
            ))}

            {/* Corner Framing Brackets (Apple Camera Face Tracking Reticle) */}
            <g stroke={`url(#sapphire-teal-${uid})`} strokeWidth="1.8" strokeLinecap="round" opacity="0.72">
              <path d="M 96 86 L 96 68 L 114 68" />
              <path d="M 304 86 L 304 68 L 286 68" />
              <path d="M 96 318 L 96 336 L 114 336" />
              <path d="M 304 318 L 304 336 L 286 336" />
            </g>
          </g>
        )}
          </svg>

          {/* Co-registered 3D Eyewear Overlay locked 1:1 to Face Coordinate System */}
          {eyewearOverlay && (
            <div
              style={{ top: "43%", left: "25.5%", width: "49%" }}
              className="pointer-events-none absolute z-20 -translate-y-[52%]"
            >
              {eyewearOverlay}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Scanning Laser Sweep Line when Mesh is Active */}
      {showMesh && (
        <motion.div
          initial={{ top: "16%" }}
          animate={{ top: ["16%", "74%", "16%"] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute left-[18%] right-[18%] h-[1.5px] bg-gradient-to-r from-transparent via-[#244F78]/65 to-transparent shadow-[0_0_12px_rgba(13,148,136,0.45)]"
        />
      )}
    </div>
  );
}
