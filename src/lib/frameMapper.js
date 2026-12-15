/**
 * Maps between Prisma MySQL Frame records (enums OVAL/ROUND/SQUARE/HEART, AVIATOR/WAYFARER/etc.)
 * and the UI presentation model used by FrameCard, SegmentedFilter, and SpatialTryOnStudio.
 */

export const FACE_ENUM_TO_UI = {
  OVAL: "Oval",
  ROUND: "Bulat",
  SQUARE: "Kotak",
  HEART: "Hati",
  OBLONG: "Oval",
};

export const FACE_UI_TO_ENUM = {
  Oval: "OVAL",
  Bulat: "ROUND",
  Kotak: "SQUARE",
  Hati: "HEART",
  OVAL: "OVAL",
  ROUND: "ROUND",
  SQUARE: "SQUARE",
  HEART: "HEART",
  OBLONG: "OBLONG",
};

const STYLE_TO_SHAPE_RENDERER = {
  AVIATOR: "aviator",
  WAYFARER: "panto",
  ROUND: "round",
  CAT_EYE: "cateye",
  RECTANGULAR: "square",
  CLUBMASTER: "browline",
  RIMLESS: "oval",
};

const MATERIAL_LABELS = {
  ACETATE: "Hand-Polished Bio-Acetate",
  TITANIUM: "Japanese Beta-Titanium",
  METAL: "Surgical Stainless Steel",
  TR90: "Featherlight TR90 Polymer",
  MIXED: "Acetate & Titanium Hybrid",
};

function normalizeColors(rawColors) {
  if (!Array.isArray(rawColors) || rawColors.length === 0) {
    return [
      {
        id: "obsidian",
        name: "Obsidian Ink",
        hex: "#1D1D1F",
        rimHex: "#2C2C2E",
        bridgeHex: "#A1A1A6",
      },
    ];
  }

  return rawColors.map((item, idx) => {
    if (typeof item === "string") {
      return {
        id: `color-${idx}`,
        name: item,
        hex: item,
        rimHex: item,
        bridgeHex: "#A1A1A6",
      };
    }
    return {
      id: item.id || `color-${idx}`,
      name: item.name || item.hex || `Varian ${idx + 1}`,
      hex: item.hex || "#1D1D1F",
      rimHex: item.rimHex || item.hex || "#2C2C2E",
      bridgeHex: item.bridgeHex || item.hex || "#A1A1A6",
    };
  });
}

// Safe Prisma select omitting raw DateTime columns so manual SQL rows with '0000-00-00' never trigger P2020
export const SAFE_FRAME_SELECT = {
  id: true,
  sku: true,
  name: true,
  slug: true,
  description: true,
  brand: true,
  price: true,
  stock: true,
  material: true,
  frameStyle: true,
  gender: true,
  recommendedFaceShapes: true,
  colors: true,
  thumbnailUrl: true,
  model3dUrl: true,
  defaultScale: true,
  offsetX: true,
  offsetY: true,
  offsetZ: true,
  templeLength: true,
  isActive: true,
};

export function mapDbFrameToUi(dbFrame) {
  const rawFaces = Array.isArray(dbFrame.recommendedFaceShapes)
    ? dbFrame.recommendedFaceShapes
    : [];

  const recommendedFaces = rawFaces
    .map((f) => FACE_ENUM_TO_UI[String(f).toUpperCase()] || f)
    .filter(Boolean);

  const uniqueFaces =
    recommendedFaces.length > 0 ? [...new Set(recommendedFaces)] : ["Oval"];

  // Allow custom renderer hint inside metadata or derive from FrameStyle enum
  const slugHint =
    dbFrame.slug?.includes("geometric") || dbFrame.sku?.includes("GEO")
      ? "geometric"
      : null;
  const model3dUrl = slugHint
    ? "/models/kejora-geometric-rectangle.glb"
    : dbFrame.model3dUrl;

  return {
    id: dbFrame.id,
    sku: dbFrame.sku,
    slug: dbFrame.slug,
    name: dbFrame.name,
    description: dbFrame.description,
    series: dbFrame.brand,
    brand: dbFrame.brand,
    shapeStyle:
      slugHint || STYLE_TO_SHAPE_RENDERER[dbFrame.frameStyle] || "panto",
    frameStyle: dbFrame.frameStyle,
    gender: dbFrame.gender,
    recommendedFaces: uniqueFaces,
    recommendedFaceShapes: rawFaces,
    primaryFace: uniqueFaces[0],
    matchScore: 97,
    price: Number(dbFrame.price),
    stock: dbFrame.stock ?? 0,
    weightGram: dbFrame.material === "TITANIUM" ? 13.4 : 17.8,
    dimensions: "49 □ 20 — 145",
    material: MATERIAL_LABELS[dbFrame.material] || dbFrame.material,
    materialEnum: dbFrame.material,
    thumbnailUrl: dbFrame.thumbnailUrl,
    modelUrl: model3dUrl,
    model3dUrl,
    defaultScale: Number(dbFrame.defaultScale ?? 1.0),
    offsetX: Number(dbFrame.offsetX ?? 0.0),
    offsetY: Number(dbFrame.offsetY ?? 0.0),
    offsetZ: Number(dbFrame.offsetZ ?? 0.0),
    templeLength: Number(dbFrame.templeLength ?? 1.0),
    colors: normalizeColors(dbFrame.colors),
    isActive: dbFrame.isActive,
  };
}
