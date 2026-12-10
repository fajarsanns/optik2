import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

function generateOrderNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `OPT-${y}${m}${d}-${rand}`;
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

  const customerName = String(body.customerName || "").trim();
  const customerPhone = String(body.customerPhone || "").trim();
  const customerEmail = String(body.customerEmail || "").trim();
  const prescriptionNote = body.prescriptionNote
    ? String(body.prescriptionNote).trim()
    : null;
  const rawItems = Array.isArray(body.items) ? body.items : [];

  if (!customerName || !customerPhone || !customerEmail) {
    return NextResponse.json(
      {
        success: false,
        message: "Nama lengkap, nomor WhatsApp/telepon, dan email wajib diisi.",
      },
      { status: 400 }
    );
  }

  if (rawItems.length === 0) {
    return NextResponse.json(
      { success: false, message: "Item pesanan tidak boleh kosong." },
      { status: 400 }
    );
  }

  try {
    const createdOrder = await prisma.$transaction(async (tx) => {
      const resolvedItems = [];
      let totalAmount = 0;
      let hasCustomLens = false;

      for (const item of rawItems) {
        const refId = String(item.frameId || item.slug || item.sku || "");
        const dbFrame = await tx.frame.findFirst({
          where: {
            OR: [
              { id: refId },
              { slug: refId },
              { sku: refId },
              ...(item.name ? [{ name: String(item.name) }] : []),
            ],
          },
        });

        if (!dbFrame) {
          throw new Error(`FRAME_NOT_FOUND:${item.name || refId}`);
        }

        const quantity = Math.max(1, Number(item.quantity) || 1);
        const unitPrice = Math.max(
          0,
          Number(item.unitPrice) || Number(dbFrame.price)
        );
        const lensType = String(item.lensType || "Normal UV400");

        if (!lensType.toLowerCase().includes("frame only")) {
          hasCustomLens = true;
        }

        if (dbFrame.stock >= quantity) {
          await tx.frame.update({
            where: { id: dbFrame.id },
            data: { stock: { decrement: quantity } },
          });
        }

        totalAmount += unitPrice * quantity;
        resolvedItems.push({
          frameId: dbFrame.id,
          quantity,
          unitPrice,
          lensType,
        });
      }

      return tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          customerName,
          customerPhone,
          customerEmail,
          totalAmount,
          paymentStatus: "PENDING",
          lensOrderStatus: hasCustomLens ? "WAITING_LENS" : "FRAME_ONLY",
          prescriptionNote,
          items: {
            create: resolvedItems,
          },
        },
        include: {
          items: {
            include: {
              frame: {
                select: { id: true, sku: true, name: true },
              },
            },
          },
        },
      });
    });

    return NextResponse.json(
      {
        success: true,
        message: `Pesanan ${createdOrder.orderNumber} berhasil tercatat di database.`,
        data: {
          id: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
          customerName: createdOrder.customerName,
          totalAmount: Number(createdOrder.totalAmount),
          paymentStatus: createdOrder.paymentStatus,
          lensOrderStatus: createdOrder.lensOrderStatus,
          createdAt: createdOrder.createdAt,
          items: createdOrder.items,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (String(error?.message || "").startsWith("FRAME_NOT_FOUND:")) {
      const missingName = String(error.message).replace("FRAME_NOT_FOUND:", "");
      return NextResponse.json(
        {
          success: false,
          message: `Frame '${missingName}' belum ditemukan di database MySQL. Jalankan npx prisma db seed terlebih dahulu.`,
        },
        { status: 404 }
      );
    }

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
