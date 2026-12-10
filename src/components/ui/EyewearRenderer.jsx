"use client";

import React, { useId } from "react";

/**
 * High-precision parametric vector Eyewear Renderer
 * Renders distinct optical silhouettes (panto, square, round, cateye, browline, geometric, aviator, oval)
 * with realistic acetate/titanium stroke thicknesses, specular lens reflections, nose pads, and dynamic color/lens tints.
 */
export default function EyewearRenderer({
  shapeStyle = "panto",
  color = { hex: "#1D1D1F", rimHex: "#2C2C2E", bridgeHex: "#A1A1A6" },
  lensTint = "rgba(255, 255, 255, 0.08)",
  lensSheen = "rgba(255, 255, 255, 0.44)",
  showShadow = true,
  isTryOn = false,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const primary = color?.hex || "#1D1D1F";
  const rim = color?.rimHex || primary;
  const bridge = color?.bridgeHex || primary;

  const shapes = {
    panto: {
      leftLens: "M 42 52 C 58 43, 118 43, 132 54 C 138 76, 128 114, 92 117 C 54 119, 36 86, 42 52 Z",
      rightLens: "M 278 52 C 262 43, 202 43, 188 54 C 182 76, 192 114, 228 117 C 266 119, 284 86, 278 52 Z",
      strokeWidth: 7.5,
      bridgePath: "M 132 61 Q 160 49 188 61",
      bridgeWidth: 4.5,
      endpieceL: "M 26 57 L 43 57",
      endpieceR: "M 277 57 L 294 57",
    },
    square: {
      leftLens: "M 36 47 C 52 44, 122 45, 134 50 C 137 68, 133 111, 118 115 C 88 118, 46 116, 38 104 C 33 88, 33 60, 36 47 Z",
      rightLens: "M 284 47 C 268 44, 198 45, 186 50 C 183 68, 187 111, 202 115 C 232 118, 274 116, 282 104 C 287 88, 287 60, 284 47 Z",
      strokeWidth: 10,
      bridgePath: "M 133 57 Q 160 51 187 57",
      bridgeWidth: 8.5,
      endpieceL: "M 22 53 L 38 53",
      endpieceR: "M 282 53 L 298 53",
    },
    round: {
      leftLens: "M 88 45 C 115 45, 133 63, 133 83 C 133 105, 114 120, 88 120 C 62 120, 44 104, 44 83 C 44 62, 62 45, 88 45 Z",
      rightLens: "M 232 45 C 205 45, 187 63, 187 83 C 187 105, 206 120, 232 120 C 258 120, 276 104, 276 83 C 276 62, 258 45, 232 45 Z",
      strokeWidth: 4.2,
      bridgePath: "M 133 74 Q 160 61 187 74",
      bridgeWidth: 3.5,
      endpieceL: "M 28 74 L 44 74",
      endpieceR: "M 276 74 L 292 74",
    },
    cateye: {
      leftLens: "M 30 44 C 55 40, 118 46, 133 57 C 136 78, 124 113, 92 115 C 56 116, 35 88, 30 44 Z",
      rightLens: "M 290 44 C 265 40, 202 46, 187 57 C 184 78, 196 113, 228 115 C 264 116, 285 88, 290 44 Z",
      strokeWidth: 9.5,
      bridgePath: "M 132 62 Q 160 54 188 62",
      bridgeWidth: 7.5,
      endpieceL: "M 20 46 L 34 48",
      endpieceR: "M 286 48 L 300 46",
    },
    browline: {
      leftLens: "M 38 50 C 56 45, 120 46, 133 54 C 135 79, 127 115, 90 117 C 52 118, 37 91, 38 50 Z",
      rightLens: "M 282 50 C 264 45, 200 46, 187 54 C 185 79, 193 115, 230 117 C 268 118, 283 91, 282 50 Z",
      browL: "M 31 53 C 52 41, 120 43, 136 54",
      browR: "M 289 53 C 268 41, 200 43, 184 54",
      strokeWidth: 3.6,
      bridgePath: "M 134 58 Q 160 50 186 58",
      bridgeWidth: 4.2,
      endpieceL: "M 22 52 L 36 52",
      endpieceR: "M 284 52 L 298 52",
    },
    geometric: {
      leftLens: "M 48 47 L 120 47 L 135 68 L 122 113 L 56 113 L 38 74 Z",
      rightLens: "M 272 47 L 200 47 L 185 68 L 198 113 L 264 113 L 282 74 Z",
      strokeWidth: 4.5,
      bridgePath: "M 134 67 Q 160 58 186 67",
      bridgeWidth: 3.6,
      endpieceL: "M 24 68 L 39 72",
      endpieceR: "M 281 72 L 296 68",
    },
    aviator: {
      leftLens: "M 36 52 C 58 46, 124 47, 136 57 C 140 78, 126 121, 86 122 C 48 122, 31 85, 36 52 Z",
      rightLens: "M 284 52 C 262 46, 196 47, 184 57 C 180 78, 194 121, 234 122 C 272 122, 289 85, 284 52 Z",
      doubleBridge: "M 126 50 L 194 50",
      strokeWidth: 4.4,
      bridgePath: "M 136 64 Q 160 58 184 64",
      bridgeWidth: 3.5,
      endpieceL: "M 22 56 L 36 56",
      endpieceR: "M 284 56 L 298 56",
    },
    oval: {
      leftLens: "M 88 53 C 118 53, 135 67, 135 83 C 135 99, 118 112, 88 112 C 58 112, 41 99, 41 83 C 41 67, 58 53, 88 53 Z",
      rightLens: "M 232 53 C 202 53, 185 67, 185 83 C 185 99, 202 112, 232 112 C 262 112, 279 99, 279 83 C 279 67, 262 53, 232 53 Z",
      strokeWidth: 2.2,
      rimless: true,
      bridgePath: "M 135 80 Q 160 72 185 80",
      bridgeWidth: 3.2,
      endpieceL: "M 25 80 L 45 80",
      endpieceR: "M 275 80 L 295 80",
    },
  };

  const current = shapes[shapeStyle] || shapes.panto;

  return (
    <svg
      viewBox="0 0 320 155"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`frame-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={rim} />
          <stop offset="50%" stopColor={primary} />
          <stop offset="100%" stopColor={rim} />
        </linearGradient>

        <linearGradient id={`sheen-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={lensSheen} stopOpacity="0.65" />
          <stop offset="38%" stopColor={lensSheen} stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <radialGradient id={`floor-shadow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1D1D1F" stopOpacity="0.14" />
          <stop offset="65%" stopColor="#1D1D1F" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#1D1D1F" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Studio contact shadow (only in product card stage) */}
      {showShadow && !isTryOn && (
        <ellipse cx="160" cy="141" rx="116" ry="8" fill={`url(#floor-shadow-${uid})`} />
      )}

      {/* Subtle temple arms perspective hint in studio view */}
      {!isTryOn && (
        <g opacity="0.38" stroke={primary} strokeWidth="3.5" strokeLinecap="round">
          <path d="M 32 58 L 68 38" />
          <path d="M 288 58 L 252 38" />
        </g>
      )}

      {/* Nose pads for metal/rimless frames */}
      {(current.strokeWidth < 6 || shapeStyle === "browline") && (
        <g opacity={isTryOn ? "0.55" : "0.75"}>
          <ellipse cx="141" cy="84" rx="3.2" ry="6.5" transform="rotate(-14 141 84)" fill="#D1D1D6" />
          <ellipse cx="179" cy="84" rx="3.2" ry="6.5" transform="rotate(14 179 84)" fill="#D1D1D6" />
        </g>
      )}

      {/* Lens Tint Fill */}
      <path d={current.leftLens} fill={lensTint} />
      <path d={current.rightLens} fill={lensTint} />

      {/* Optical Specular Glass Reflection */}
      <path d={current.leftLens} fill={`url(#sheen-${uid})`} />
      <path d={current.rightLens} fill={`url(#sheen-${uid})`} />

      {/* Diagonal Subtle Glare Highlight inside Lenses */}
      <g opacity={isTryOn ? "0.35" : "0.5"} stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round">
        <path d="M 62 63 L 78 55" />
        <path d="M 206 63 L 222 55" />
      </g>

      {/* Bridge & Double Bridge */}
      <path
        d={current.bridgePath}
        stroke={bridge}
        strokeWidth={current.bridgeWidth}
        strokeLinecap="round"
      />
      {current.doubleBridge && (
        <path
          d={current.doubleBridge}
          stroke={bridge}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}

      {/* Endpieces / Hinges */}
      <path
        d={current.endpieceL}
        stroke={`url(#frame-grad-${uid})`}
        strokeWidth={Math.max(current.strokeWidth * 0.78, 3.5)}
        strokeLinecap="round"
      />
      <path
        d={current.endpieceR}
        stroke={`url(#frame-grad-${uid})`}
        strokeWidth={Math.max(current.strokeWidth * 0.78, 3.5)}
        strokeLinecap="round"
      />

      {/* Rim Strokes */}
      <path
        d={current.leftLens}
        stroke={current.rimless ? "rgba(180,180,190,0.55)" : `url(#frame-grad-${uid})`}
        strokeWidth={current.strokeWidth}
        strokeLinejoin="round"
      />
      <path
        d={current.rightLens}
        stroke={current.rimless ? "rgba(180,180,190,0.55)" : `url(#frame-grad-${uid})`}
        strokeWidth={current.strokeWidth}
        strokeLinejoin="round"
      />

      {/* Browline Upper Acetate Cap */}
      {current.browL && (
        <>
          <path
            d={current.browL}
            stroke={primary}
            strokeWidth="9.5"
            strokeLinecap="round"
          />
          <path
            d={current.browR}
            stroke={primary}
            strokeWidth="9.5"
            strokeLinecap="round"
          />
        </>
      )}

      {/* Rimless Mount Pins */}
      {current.rimless && (
        <g fill={primary}>
          <circle cx="45" cy="80" r="2.6" />
          <circle cx="133" cy="80" r="2.6" />
          <circle cx="187" cy="80" r="2.6" />
          <circle cx="275" cy="80" r="2.6" />
        </g>
      )}

      {/* Metallic Hinge Rivet Accents */}
      {!current.rimless && (
        <g fill="#E5E5EA" opacity="0.85">
          <circle cx="35" cy={shapeStyle === "round" ? "74" : "54"} r="1.6" />
          <circle cx="285" cy={shapeStyle === "round" ? "74" : "54"} r="1.6" />
        </g>
      )}
    </svg>
  );
}
