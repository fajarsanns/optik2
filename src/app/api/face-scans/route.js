import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { FACE_UI_TO_ENUM, mapDbFrameToUi, SAFE_FRAME_SELECT } from "@/lib/frameMapper";
import { MOCK_FRAMES } from "@/lib/mock-frames";

const VALID_FACE_SHAPES = new Set(["OVAL", "ROUND", "SQUARE", "HEART", "OBLONG"]);

function pickTopRecommendations(frames, detectedEnum) {
  const scored = frames.map((frame) => {
    const shapes = Array.isArray(frame.recommendedFaceShapes)
      ? frame.recommendedFaceShapes.map((s) => String(s).toUpperCase())
      : (frame.recommendedFaces || []).map((s) => FACE_UI_TO_ENUM[s] || s);

    let rank = 0;
    if (shapes[0] === detectedEnum) rank = 2;
    else if (shapes.includes(detectedEnum)) rank = 1;
    return { frame, rank };
  });

  scored.sort((a, b) => b.rank - a.rank);
  return scored.slice(0, 3).map((item) => item.frame);
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Format payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const sessionId = String(body.sessionId || "anon-session").slice(0, 120);
  const rawShape = String(body.detectedFaceShape || "OVAL").trim();
  const mappedShape = FACE_UI_TO_ENUM[rawShape] || rawShape.toUpperCase();
  const detectedFaceShape = VALID_FACE_SHAPES.has(mappedShape)
    ? mappedShape
    : "OVAL";

  const confidenceScore = Number.isFinite(Number(body.confidenceScore))
    ? Number(body.confidenceScore)
    : 0.96;

  const faceMetrics =
    body.faceMetrics && typeof body.faceMetrics === "object"
      ? body.faceMetrics
      : {};

  try {
    let validTriedFrameId = null;
    if (body.triedFrameId) {
      const foundFrame = await prisma.frame.findFirst({
        where: {
          OR: [
            { id: String(body.triedFrameId) },
            { slug: String(body.triedFrameId) },
            { sku: String(body.triedFrameId) },
          ],
        },
        select: { id: true },
      });
      validTriedFrameId = foundFrame?.id || null;
    }

    const scanLog = await prisma.faceScanLog.create({
      data: {
        sessionId,
        detectedFaceShape,
        confidenceScore,
        faceMetrics,
        triedFrameId: validTriedFrameId,
      },
    });

    const activeFrames = await prisma.frame.findMany({
      where: { isActive: true },
      select: SAFE_FRAME_SELECT,
    });

    const uiFrames =
      activeFrames.length > 0
        ? activeFrames.map(mapDbFrameToUi)
        : MOCK_FRAMES;

    const recommendations = pickTopRecommendations(uiFrames, detectedFaceShape);

    return NextResponse.json(
      {
        success: true,
        persisted: true,
        scanLogId: scanLog.id,
        detectedFaceShape,
        recommendations,
      },
      { status: 201 }
    );
  } catch {
    // Fallback recommendations if MySQL is not connected yet
    const recommendations = pickTopRecommendations(
      MOCK_FRAMES,
      detectedFaceShape
    );
    return NextResponse.json({
      success: true,
      persisted: false,
      warning:
        "Database MySQL belum aktif; mengembalikan 3 rekomendasi katalog lokal.",
      detectedFaceShape,
      recommendations,
    });
  }
}
