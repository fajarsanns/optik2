const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const SEED_FRAMES = [
  {
    sku: "OPT-PNT-001",
    name: "Aether Crown Panto",
    slug: "aether-crown-panto",
    description:
      "Siluet Crown Panto klasik Jepang berbahan Beta-Titanium ultra-ringan dengan nosepad ergonomis dan keseimbangan bobot presisi.",
    brand: "Kyoto Titanium",
    price: 680000.0,
    stock: 24,
    material: "TITANIUM",
    frameStyle: "WAYFARER",
    gender: "UNISEX",
    recommendedFaceShapes: ["OVAL", "HEART"],
    colors: [
      { id: "obsidian", name: "Obsidian Ink", hex: "#1D1D1F", rimHex: "#2A2A2E", bridgeHex: "#B8B8BF" },
      { id: "champagne", name: "Warm Tortoise", hex: "#6B4423", rimHex: "#7C502B", bridgeHex: "#D4AF37" },
      { id: "slate", name: "Brushed Silver", hex: "#8E8E93", rimHex: "#A1A1A6", bridgeHex: "#D1D1D6" },
    ],
    thumbnailUrl: "/thumbnails/aether-panto.png",
    model3dUrl: "/models/aviator-black.glb",
    defaultScale: 1.0,
    offsetX: 0.0,
    offsetY: 0.0,
    offsetZ: 0.02,
    templeLength: 1.0,
    isActive: true,
  },
  {
    sku: "OPT-REC-002",
    name: "Lumina Sculpt 02",
    slug: "lumina-sculpt-02",
    description:
      "Bingkai persegi arsitektural dari Mazzucchelli Bio-Acetate dengan bevel halus yang mempertegas garis wajah bulat dan oval.",
    brand: "Architectural Acetate",
    price: 540000.0,
    stock: 18,
    material: "ACETATE",
    frameStyle: "RECTANGULAR",
    gender: "UNISEX",
    recommendedFaceShapes: ["ROUND", "OVAL"],
    colors: [
      { id: "espresso", name: "Dark Espresso", hex: "#2A1E17", rimHex: "#38281F", bridgeHex: "#38281F" },
      { id: "noir", name: "Matte Noir", hex: "#1C1C1E", rimHex: "#2C2C2E", bridgeHex: "#2C2C2E" },
      { id: "crystal-smoke", name: "Smoke Quartz", hex: "#767A82", rimHex: "#8C9099", bridgeHex: "#8C9099" },
    ],
    thumbnailUrl: "/thumbnails/lumina-square.png",
    model3dUrl: "/models/meshy_ai_luminas_sclupt_20261213_texture.glb",
    defaultScale: 1.02,
    offsetX: 0.0,
    offsetY: 0.01,
    offsetZ: 0.02,
    templeLength: 1.0,
    isActive: true,
  },
  {
    sku: "OPT-RND-003",
    name: "Halo Wire 47",
    slug: "halo-wire-47",
    description:
      "Frame bulat minimalis berprofil kawat titanium tipis 1.4mm yang memperlembut sudut rahang tegas tanpa membebani pangkal hidung.",
    brand: "Featherlight Series",
    price: 490000.0,
    stock: 30,
    material: "TITANIUM",
    frameStyle: "ROUND",
    gender: "UNISEX",
    recommendedFaceShapes: ["SQUARE", "HEART"],
    colors: [
      { id: "titanium-grey", name: "Space Titanium", hex: "#3A3A3C", rimHex: "#48484A", bridgeHex: "#AEAEB2" },
      { id: "rose-gold", name: "Champagne Gold", hex: "#B99668", rimHex: "#C7A67B", bridgeHex: "#D7BC96" },
      { id: "midnight", name: "Midnight Blue", hex: "#1E2D40", rimHex: "#293D57", bridgeHex: "#94A3B8" },
    ],
    thumbnailUrl: "/thumbnails/halo-round.png",
    model3dUrl: "/models/aviator-black.glb",
    defaultScale: 0.98,
    offsetX: 0.0,
    offsetY: 0.0,
    offsetZ: 0.015,
    templeLength: 0.98,
    isActive: true,
  },
  {
    sku: "OPT-CAT-004",
    name: "Solstice Contour",
    slug: "solstice-contour",
    description:
      "Siluet Cat-Eye modern hasil polesan tangan yang mengangkat kontur tulang pipi pada wajah berbentuk hati, bulat, maupun oval.",
    brand: "Editorial Atelier",
    price: 590000.0,
    stock: 15,
    material: "ACETATE",
    frameStyle: "CAT_EYE",
    gender: "WOMEN",
    recommendedFaceShapes: ["HEART", "ROUND", "OVAL"],
    colors: [
      { id: "havana", name: "Amber Havana", hex: "#784B2A", rimHex: "#8D5933", bridgeHex: "#8D5933" },
      { id: "ink", name: "Obsidian Gloss", hex: "#1D1D1F", rimHex: "#2C2C2E", bridgeHex: "#2C2C2E" },
      { id: "olive", name: "Sage Mist", hex: "#526056", rimHex: "#627367", bridgeHex: "#627367" },
    ],
    thumbnailUrl: "/thumbnails/solstice-contour.png",
    model3dUrl: "/models/aviator-black.glb",
    defaultScale: 1.01,
    offsetX: 0.0,
    offsetY: 0.015,
    offsetZ: 0.02,
    templeLength: 0.99,
    isActive: true,
  },
  {
    sku: "OPT-CLB-005",
    name: "Zenith Club 50",
    slug: "zenith-club-50",
    description:
      "Perpaduan kap atas asetat ekspresif dengan rim bawah logam titanium, memberikan karakter intelektual yang seimbang.",
    brand: "Heritage Hybrid",
    price: 720000.0,
    stock: 12,
    material: "MIXED",
    frameStyle: "CLUBMASTER",
    gender: "UNISEX",
    recommendedFaceShapes: ["OVAL", "HEART"],
    colors: [
      { id: "noir-silver", name: "Obsidian & Silver", hex: "#1D1D1F", rimHex: "#252528", bridgeHex: "#C7C7CC" },
      { id: "walnut-gold", name: "Walnut & Gold", hex: "#5C3A21", rimHex: "#6E4628", bridgeHex: "#C9A86A" },
    ],
    thumbnailUrl: "/thumbnails/zenith-browline.png",
    model3dUrl: "/models/aviator-black.glb",
    defaultScale: 1.02,
    offsetX: 0.0,
    offsetY: 0.01,
    offsetZ: 0.02,
    templeLength: 1.0,
    isActive: true,
  },
  {
    sku: "OPT-GEO-006",
    name: "Forma Geometric",
    slug: "forma-geometric",
    description:
      "Geometri heksagonal kontemporer dari baja bedah tahan karat dengan sudut presisi untuk menyeimbangkan kontur wajah melengkung.",
    brand: "Spatial Minimal",
    price: 450000.0,
    stock: 28,
    material: "METAL",
    frameStyle: "RECTANGULAR",
    gender: "UNISEX",
    recommendedFaceShapes: ["ROUND", "OVAL"],
    colors: [
      { id: "graphite", name: "Graphite Matte", hex: "#2C2C2E", rimHex: "#3A3A3C", bridgeHex: "#8E8E93" },
      { id: "silver", name: "Raw Silver", hex: "#8E8E93", rimHex: "#AEAEB2", bridgeHex: "#C7C7CC" },
      { id: "bronze", name: "Aged Bronze", hex: "#7A5C43", rimHex: "#8F6D51", bridgeHex: "#B08D6E" },
    ],
    thumbnailUrl: "/thumbnails/forma-geometric.png",
    model3dUrl: "/models/aviator-black.glb",
    defaultScale: 0.99,
    offsetX: 0.0,
    offsetY: 0.0,
    offsetZ: 0.018,
    templeLength: 0.99,
    isActive: true,
  },
  {
    sku: "OPT-AVT-007",
    name: "Aero Double-Bridge",
    slug: "aero-double-bridge",
    description:
      "Siluet Aviator palang ganda berbahan Aerospace Grade Titanium dengan distribusi tekanan merata dari pangkal hidung hingga telinga.",
    brand: "Precision Flight",
    price: 750000.0,
    stock: 16,
    material: "TITANIUM",
    frameStyle: "AVIATOR",
    gender: "MEN",
    recommendedFaceShapes: ["SQUARE", "OVAL"],
    colors: [
      { id: "gunmetal", name: "Gunmetal Grey", hex: "#48484A", rimHex: "#575759", bridgeHex: "#AEAEB2" },
      { id: "obsidian-jet", name: "Jet Black", hex: "#1D1D1F", rimHex: "#2C2C2E", bridgeHex: "#636366" },
      { id: "sand-gold", name: "Sand Gold", hex: "#B59A6D", rimHex: "#C8AC7D", bridgeHex: "#DEC499" },
    ],
    thumbnailUrl: "/thumbnails/aviator.png",
    model3dUrl: "/models/aviator-black.glb",
    defaultScale: 1.05,
    offsetX: 0.0,
    offsetY: -0.01,
    offsetZ: 0.022,
    templeLength: 1.02,
    isActive: true,
  },
  {
    sku: "OPT-RML-008",
    name: "Pure Air Rimless",
    slug: "pure-air-rimless",
    description:
      "Konstruksi tanpa bingkai (rimless) berbobot 9.6 gram dengan pin pengunci titanium murni untuk tampilan transparan nyaris tak terasa.",
    brand: "Zero-Gravity",
    price: 640000.0,
    stock: 20,
    material: "TITANIUM",
    frameStyle: "RIMLESS",
    gender: "UNISEX",
    recommendedFaceShapes: ["SQUARE", "HEART", "ROUND"],
    colors: [
      { id: "platinum", name: "Liquid Silver", hex: "#98989D", rimHex: "#AEAEB2", bridgeHex: "#D1D1D6" },
      { id: "charcoal", name: "Obsidian Pin", hex: "#2C2C2E", rimHex: "#3A3A3C", bridgeHex: "#636366" },
    ],
    thumbnailUrl: "/thumbnails/pure-air-oval.png",
    model3dUrl: "/models/meshy_ai_pure_air_rimless_20261213_texture.glb",
    defaultScale: 0.98,
    offsetX: 0.0,
    offsetY: 0.0,
    offsetZ: 0.015,
    templeLength: 0.97,
    isActive: true,
  },
];

async function main() {
  console.log("Seeding 8 optical frames into MySQL...");

  for (const frame of SEED_FRAMES) {
    const existing = await prisma.frame.findUnique({ where: { sku: frame.sku } });
    const preserveCustomGlb =
      existing?.model3dUrl &&
      existing.model3dUrl !== "/models/aviator-black.glb" &&
      frame.model3dUrl === "/models/aviator-black.glb";

    await prisma.frame.upsert({
      where: { sku: frame.sku },
      update: preserveCustomGlb
        ? { ...frame, model3dUrl: existing.model3dUrl, thumbnailUrl: existing.thumbnailUrl }
        : frame,
      create: frame,
    });
  }

  const count = await prisma.frame.count();
  console.log(`Seed completed! Total frames in database: ${count}`);
}

main()
  .catch((error) => {
    console.error("Failed seeding database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
