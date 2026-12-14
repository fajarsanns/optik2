import { NextResponse } from "next/server";
import { access, mkdir, writeFile } from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { FACE_UI_TO_ENUM, mapDbFrameToUi } from "@/lib/frameMapper";
import { MOCK_FRAMES } from "@/lib/mock-frames";

const VALID_STYLES = new Set([
  "AVIATOR",
  "WAYFARER",
  "ROUND",
  "CAT_EYE",
  "RECTANGULAR",
  "CLUBMASTER",
  "RIMLESS",
]);

const VALID_MATERIALS = new Set([
  "ACETATE",
  "TITANIUM",
  "METAL",
  "TR90",
  "MIXED",
]);

const VALID_GENDERS = new Set(["UNISEX", "MEN", "WOMEN", "KIDS"]);

const VALID_FACE_SHAPES = new Set(["OVAL", "ROUND", "SQUARE", "HEART", "OBLONG"]);

function sanitizeFilename(rawName, fallbackPrefix, forcedExt) {
  const parsed = path.parse(rawName || "");
  const cleanBase = (parsed.name || fallbackPrefix)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const ext = (forcedExt || parsed.ext || "").toLowerCase();
  return `${cleanBase || fallbackPrefix}${ext}`;
}

async function resolveUniqueFilePath(dirPath, filename) {
  const parsed = path.parse(filename);
  let candidate = filename;
  try {
    await access(path.join(dirPath, candidate));
    // File already exists — append short timestamp so we don't overwrite another frame's asset
    candidate = `${parsed.name}-${Date.now()}${parsed.ext}`;
  } catch {
    // File does not exist yet — safe to use clean filename
  }
  return candidate;
}

function slugifyName(name) {
  return (
    String(name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `frame-${Date.now()}`
  );
}

function filterAndRankFrames(frames, { faceShapeEnum, style, search, prioritizeOnly }) {
  let result = [...frames];

  if (style && VALID_STYLES.has(style)) {
    result = result.filter(
      (f) => String(f.frameStyle || "").toUpperCase() === style
    );
  }

  if (search) {
    const q = search.toLowerCase();
    result = result.filter(
      (f) =>
        f.name?.toLowerCase().includes(q) ||
        f.brand?.toLowerCase().includes(q) ||
        f.series?.toLowerCase().includes(q) ||
        f.sku?.toLowerCase().includes(q) ||
        f.description?.toLowerCase().includes(q)
    );
  }

  if (faceShapeEnum) {
    const scoreFrame = (frame) => {
      const shapes = Array.isArray(frame.recommendedFaceShapes)
        ? frame.recommendedFaceShapes.map((s) => String(s).toUpperCase())
        : (frame.recommendedFaces || []).map((s) => FACE_UI_TO_ENUM[s] || s);

      if (shapes[0] === faceShapeEnum) return 2;
      if (shapes.includes(faceShapeEnum)) return 1;
      return 0;
    };

    if (!prioritizeOnly) {
      result = result.filter((f) => scoreFrame(f) > 0);
    }

    result.sort((a, b) => scoreFrame(b) - scoreFrame(a));
  }

  return result;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const rawFaceShape = searchParams.get("faceShape")?.trim() || "";
  const faceShapeEnum =
    rawFaceShape && rawFaceShape.toLowerCase() !== "semua"
      ? FACE_UI_TO_ENUM[rawFaceShape] || rawFaceShape.toUpperCase()
      : "";
  const style = searchParams.get("style")?.trim().toUpperCase() || "";
  const search = searchParams.get("search")?.trim() || "";
  const prioritizeOnly = searchParams.get("prioritizeOnly") === "true";

  try {
    const where = {
      isActive: true,
      ...(style && VALID_STYLES.has(style) ? { frameStyle: style } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { brand: { contains: search } },
              { sku: { contains: search } },
              { description: { contains: search } },
            ],
          }
        : {}),
    };

    const dbFrames = await prisma.frame.findMany({
      where,
      orderBy: [{ createdAt: "asc" }],
    });

    // If database table is empty (not seeded yet), return fallback safely
    if (dbFrames.length === 0 && !style && !search) {
      const fallback = filterAndRankFrames(MOCK_FRAMES, {
        faceShapeEnum,
        style,
        search,
        prioritizeOnly,
      });
      return NextResponse.json({
        success: true,
        source: "mock-empty-db",
        count: fallback.length,
        data: fallback,
      });
    }

    const mapped = dbFrames.map(mapDbFrameToUi);
    const ranked = filterAndRankFrames(mapped, {
      faceShapeEnum,
      style,
      search,
      prioritizeOnly,
    });

    return NextResponse.json({
      success: true,
      source: "mysql",
      count: ranked.length,
      data: ranked,
    });
  } catch (error) {
    // Graceful fallback when MySQL hasn't been started or migrated yet
    const fallback = filterAndRankFrames(MOCK_FRAMES, {
      faceShapeEnum,
      style,
      search,
      prioritizeOnly,
    });

    return NextResponse.json({
      success: true,
      source: "mock-fallback",
      warning:
        "Database MySQL belum terhubung atau belum dimigrasi. Menampilkan katalog fallback.",
      count: fallback.length,
      data: fallback,
    });
  }
}

export async function POST(request) {
  try {
    const formData = await request.formData();

    const name = String(formData.get("name") || "").trim();
    const sku = String(formData.get("sku") || "").trim().toUpperCase();
    const brand = String(formData.get("brand") || "").trim();
    const description = String(formData.get("description") || "").trim();
    const priceRaw = Number(formData.get("price"));
    const stockRaw = Number.parseInt(String(formData.get("stock") ?? "0"), 10);

    const material = String(formData.get("material") || "ACETATE")
      .trim()
      .toUpperCase();
    const frameStyle = String(formData.get("frameStyle") || "WAYFARER")
      .trim()
      .toUpperCase();
    const gender = String(formData.get("gender") || "UNISEX")
      .trim()
      .toUpperCase();

    if (!name || !sku || !brand) {
      return NextResponse.json(
        { success: false, error: "Nama frame, SKU, dan Brand wajib diisi." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(priceRaw) || priceRaw <= 0) {
      return NextResponse.json(
        { success: false, error: "Harga harus berupa angka lebih dari 0." },
        { status: 400 }
      );
    }

    if (!VALID_MATERIALS.has(material)) {
      return NextResponse.json(
        { success: false, error: `Material tidak valid: ${material}` },
        { status: 400 }
      );
    }

    if (!VALID_STYLES.has(frameStyle)) {
      return NextResponse.json(
        { success: false, error: `Gaya frame tidak valid: ${frameStyle}` },
        { status: 400 }
      );
    }

    if (!VALID_GENDERS.has(gender)) {
      return NextResponse.json(
        { success: false, error: `Gender tidak valid: ${gender}` },
        { status: 400 }
      );
    }

    // Validate & save required .glb 3D model file
    const model3dFile = formData.get("model3dFile");
    if (!model3dFile || typeof model3dFile === "string" || model3dFile.size === 0) {
      return NextResponse.json(
        { success: false, error: "File model 3D (.glb) wajib diunggah." },
        { status: 400 }
      );
    }

    const modelExt = path.extname(model3dFile.name || "").toLowerCase();
    if (modelExt !== ".glb") {
      return NextResponse.json(
        { success: false, error: "File model 3D harus berformat .glb." },
        { status: 400 }
      );
    }

    const modelsDir = path.join(process.cwd(), "public", "models");
    await mkdir(modelsDir, { recursive: true });
    const cleanModelName = sanitizeFilename(model3dFile.name, "frame-model", ".glb");
    const finalModelFilename = await resolveUniqueFilePath(modelsDir, cleanModelName);
    const modelBuffer = Buffer.from(await model3dFile.arrayBuffer());
    await writeFile(path.join(modelsDir, finalModelFilename), modelBuffer);
    const model3dUrl = `/models/${finalModelFilename}`;

    // Validate & save optional thumbnail image (.jpg/.png/.webp)
    let thumbnailUrl = "/images/default-frame.png";
    const thumbnailFile = formData.get("thumbnailFile");
    if (
      thumbnailFile &&
      typeof thumbnailFile !== "string" &&
      thumbnailFile.size > 0
    ) {
      const thumbExt = path.extname(thumbnailFile.name || "").toLowerCase();
      if (![".jpg", ".jpeg", ".png", ".webp"].includes(thumbExt)) {
        return NextResponse.json(
          {
            success: false,
            error: "Thumbnail harus berformat .jpg, .jpeg, .png, atau .webp.",
          },
          { status: 400 }
        );
      }

      const imagesDir = path.join(process.cwd(), "public", "images");
      await mkdir(imagesDir, { recursive: true });
      const cleanThumbName = sanitizeFilename(
        thumbnailFile.name,
        "frame-thumb",
        thumbExt
      );
      const finalThumbFilename = await resolveUniqueFilePath(
        imagesDir,
        cleanThumbName
      );
      const thumbBuffer = Buffer.from(await thumbnailFile.arrayBuffer());
      await writeFile(path.join(imagesDir, finalThumbFilename), thumbBuffer);
      thumbnailUrl = `/images/${finalThumbFilename}`;
    }

    // Parse recommendedFaceShapes JSON array
    let recommendedFaceShapes = ["OVAL"];
    const rawShapes = formData.get("recommendedFaceShapes");
    if (rawShapes) {
      try {
        const parsed = JSON.parse(String(rawShapes));
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed
            .map((s) => String(s).toUpperCase())
            .filter((s) => VALID_FACE_SHAPES.has(s));
          if (valid.length > 0) recommendedFaceShapes = valid;
        }
      } catch {
        // Keep default ["OVAL"]
      }
    }

    // Parse colors JSON array
    let colors = [
      {
        id: "obsidian",
        name: "Obsidian Ink",
        hex: "#1D1D1F",
        rimHex: "#2C2C2E",
        bridgeHex: "#A1A1A6",
      },
    ];
    const rawColors = formData.get("colors");
    if (rawColors) {
      try {
        const parsed = JSON.parse(String(rawColors));
        if (Array.isArray(parsed) && parsed.length > 0) {
          colors = parsed;
        }
      } catch {
        // Keep default color
      }
    }

    // Parse 3D calibration numbers
    const parseNum = (key, fallback) => {
      const val = Number(formData.get(key));
      return Number.isFinite(val) ? val : fallback;
    };
    const defaultScale = parseNum("defaultScale", 1.0);
    const offsetX = parseNum("offsetX", 0.0);
    const offsetY = parseNum("offsetY", 0.0);
    const offsetZ = parseNum("offsetZ", 0.0);
    const templeLength = parseNum("templeLength", 1.0);

    // Ensure unique slug & check duplicate SKU
    const existingSku = await prisma.frame.findUnique({ where: { sku } });
    if (existingSku) {
      return NextResponse.json(
        { success: false, error: `SKU "${sku}" sudah terdaftar di database.` },
        { status: 409 }
      );
    }

    const baseSlug = slugifyName(name);
    const existingSlug = await prisma.frame.findUnique({
      where: { slug: baseSlug },
    });
    const slug = existingSlug
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const created = await prisma.frame.create({
      data: {
        sku,
        name,
        slug,
        description:
          description ||
          `Frame ${brand} ${name} dengan desain presisi dan dukungan 3D Virtual Try-On.`,
        brand,
        price: priceRaw,
        stock: Number.isFinite(stockRaw) && stockRaw >= 0 ? stockRaw : 10,
        material,
        frameStyle,
        gender,
        recommendedFaceShapes,
        colors,
        thumbnailUrl,
        model3dUrl,
        defaultScale,
        offsetX,
        offsetY,
        offsetZ,
        templeLength,
        isActive: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: mapDbFrameToUi(created),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/frames] Failed creating frame:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error?.message ||
          "Gagal menyimpan frame baru. Pastikan database MySQL sedang aktif.",
      },
      { status: 500 }
    );
  }
}
