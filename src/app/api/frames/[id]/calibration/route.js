import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { mapDbFrameToUi } from "@/lib/frameMapper";

function clampNumber(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export async function PATCH(request, context) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { success: false, message: "ID frame wajib disertakan." },
      { status: 400 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Format payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const updateData = {};
  if (body.defaultScale !== undefined) {
    updateData.defaultScale = clampNumber(body.defaultScale, 0.5, 2.0, 1.0);
  }
  if (body.offsetX !== undefined) {
    updateData.offsetX = clampNumber(body.offsetX, -1.0, 1.0, 0.0);
  }
  if (body.offsetY !== undefined) {
    updateData.offsetY = clampNumber(body.offsetY, -1.0, 1.0, 0.0);
  }
  if (body.offsetZ !== undefined) {
    updateData.offsetZ = clampNumber(body.offsetZ, -1.0, 1.0, 0.0);
  }
  if (body.templeLength !== undefined) {
    updateData.templeLength = clampNumber(body.templeLength, 0.5, 2.0, 1.0);
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      {
        success: false,
        message: "Tidak ada parameter kalibrasi 3D yang dikirim.",
      },
      { status: 400 }
    );
  }

  try {
    // Support lookup by CUID id, slug, or sku
    const existing = await prisma.frame.findFirst({
      where: {
        OR: [{ id }, { slug: id }, { sku: id }],
      },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: `Frame '${id}' tidak ditemukan di database. Pastikan npx prisma db seed sudah dijalankan.`,
        },
        { status: 404 }
      );
    }

    const updated = await prisma.frame.update({
      where: { id: existing.id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      message: "Kalibrasi 3D default berhasil disimpan ke database MySQL.",
      data: mapDbFrameToUi(updated),
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        code: "DB_UNAVAILABLE",
        message:
          "Database MySQL belum aktif atau belum dimigrasi. Jalankan npx prisma migrate dev & npx prisma db seed.",
      },
      { status: 503 }
    );
  }
}
