import { NextResponse } from "next/server";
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
