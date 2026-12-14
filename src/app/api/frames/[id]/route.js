import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { mapDbFrameToUi, SAFE_FRAME_SELECT } from "@/lib/frameMapper";
import { MOCK_FRAMES } from "@/lib/mock-frames";

export const dynamic = "force-dynamic";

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

// Legacy mock ID aliases so URLs like ?edit=pure-air-oval resolve cleanly to MySQL SKUs
const LEGACY_MOCK_ID_TO_SKU = {
  "kejora-crown-panto": "OPT-PNT-001",
  "aether-panto": "OPT-PNT-001",
  "lumina-square": "OPT-REC-002",
  "halo-round": "OPT-RND-003",
  "velvet-contour": "OPT-CAT-004",
  "zenith-browline": "OPT-CLB-005",
  "forma-hex": "OPT-GEO-006",
  "aero-navigator": "OPT-AVT-007",
  "pure-air-oval": "OPT-RML-008",
};

function buildUniqueFilename(rawName, fallbackPrefix, forcedExt) {
  const parsed = path.parse(rawName || "");
  const cleanBase = (parsed.name || fallbackPrefix)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const ext = (forcedExt || parsed.ext || "").toLowerCase();
  return `${cleanBase || fallbackPrefix}-${Date.now()}${ext}`;
}

function slugifyName(name) {
  return (
    String(name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `frame-${Date.now()}`
  );
}

function findMockTemplate(idOrSlug, skuHint = "") {
  const mappedSku = LEGACY_MOCK_ID_TO_SKU[idOrSlug] || skuHint;
  return (
    MOCK_FRAMES.find(
      (m) =>
        m.id === idOrSlug ||
        m.slug === idOrSlug ||
        m.sku === idOrSlug ||
        (mappedSku && m.sku === mappedSku)
    ) || null
  );
}

async function findFrameByIdentifier(idOrSlug, skuHint = "") {
  if (!idOrSlug && !skuHint) return null;
  const orConditions = [];
  if (idOrSlug) {
    orConditions.push({ id: idOrSlug }, { slug: idOrSlug }, { sku: idOrSlug });
    const legacySku = LEGACY_MOCK_ID_TO_SKU[idOrSlug];
    if (legacySku) {
      orConditions.push({ sku: legacySku });
    }
  }
  if (skuHint) {
    orConditions.push({ sku: skuHint });
  }
  const mockMatch = findMockTemplate(idOrSlug, skuHint);
  if (mockMatch?.sku) orConditions.push({ sku: mockMatch.sku });
  if (mockMatch?.slug) orConditions.push({ slug: mockMatch.slug });

  return prisma.frame.findFirst({
    where: { OR: orConditions },
    select: SAFE_FRAME_SELECT,
  });
}

async function handleUpdateOrUpsertFrame(request, context) {
  try {
    const { id } = await context.params;
    const formData = await request.formData();

    const rawFormSku = String(formData.get("sku") || "")
      .trim()
      .toUpperCase();

    const existing = await findFrameByIdentifier(id, rawFormSku);
    const mockTemplate = findMockTemplate(id, rawFormSku);

    const name = String(
      formData.get("name") || existing?.name || mockTemplate?.name || ""
    ).trim();
    const sku = String(
      rawFormSku || existing?.sku || mockTemplate?.sku || `OPT-${Date.now().toString().slice(-5)}`
    )
      .trim()
      .toUpperCase();
    const brand = String(
      formData.get("brand") ||
        existing?.brand ||
        mockTemplate?.series ||
        "Kejora Studio"
    ).trim();
    const description = String(
      formData.get("description") ||
        existing?.description ||
        `Frame ${brand} ${name} dengan desain presisi dan dukungan 3D Virtual Try-On.`
    ).trim();

    const rawPrice = formData.get("price");
    const price =
      rawPrice !== null && rawPrice !== ""
        ? Number(rawPrice)
        : Number(existing?.price ?? mockTemplate?.price ?? 0);

    const rawStock = formData.get("stock");
    const stock =
      rawStock !== null && rawStock !== ""
        ? Number.parseInt(String(rawStock), 10)
        : existing?.stock ?? 20;

    const rawMaterial = String(
      formData.get("material") || existing?.material || "ACETATE"
    )
      .trim()
      .toUpperCase();
    const material = VALID_MATERIALS.has(rawMaterial) ? rawMaterial : "ACETATE";

    const rawStyle = String(
      formData.get("frameStyle") || existing?.frameStyle || "WAYFARER"
    )
      .trim()
      .toUpperCase();
    const frameStyle = VALID_STYLES.has(rawStyle) ? rawStyle : "WAYFARER";

    const rawGender = String(
      formData.get("gender") || existing?.gender || "UNISEX"
    )
      .trim()
      .toUpperCase();
    const gender = VALID_GENDERS.has(rawGender) ? rawGender : "UNISEX";

    if (!name || !sku || !brand) {
      return NextResponse.json(
        { success: false, error: "Nama frame, SKU, dan Brand wajib diisi." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { success: false, error: "Harga harus berupa angka lebih dari 0." },
        { status: 400 }
      );
    }

    // Check duplicate SKU if editing a record and changing SKU to another existing row's SKU
    if (existing && sku !== existing.sku) {
      const duplicateSku = await prisma.frame.findUnique({ where: { sku } });
      if (duplicateSku && duplicateSku.id !== existing.id) {
        return NextResponse.json(
          { success: false, error: `SKU "${sku}" sudah dipakai frame lain.` },
          { status: 409 }
        );
      }
    }

    // Handle optional new .glb upload, keeping existing/template model3dUrl otherwise
    let model3dUrl =
      existing?.model3dUrl ||
      mockTemplate?.modelUrl ||
      "/models/aviator-black.glb";
    const model3dFile = formData.get("model3dFile");
    if (
      model3dFile &&
      typeof model3dFile !== "string" &&
      model3dFile.size > 0
    ) {
      const modelExt = path.extname(model3dFile.name || "").toLowerCase();
      if (modelExt !== ".glb") {
        return NextResponse.json(
          { success: false, error: "File model 3D harus berformat .glb." },
          { status: 400 }
        );
      }

      const modelsDir = path.join(process.cwd(), "public", "models");
      await mkdir(modelsDir, { recursive: true });
      const finalModelFilename = buildUniqueFilename(
        model3dFile.name,
        slugifyName(name),
        ".glb"
      );
      const modelBuffer = Buffer.from(await model3dFile.arrayBuffer());
      await writeFile(path.join(modelsDir, finalModelFilename), modelBuffer);
      model3dUrl = `/models/${finalModelFilename}`;
    }

    // Handle optional new thumbnail upload
    let thumbnailUrl =
      existing?.thumbnailUrl || "/images/default-frame.png";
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
      const finalThumbFilename = buildUniqueFilename(
        thumbnailFile.name,
        slugifyName(name),
        thumbExt
      );
      const thumbBuffer = Buffer.from(await thumbnailFile.arrayBuffer());
      await writeFile(path.join(imagesDir, finalThumbFilename), thumbBuffer);
      thumbnailUrl = `/images/${finalThumbFilename}`;
    }

    // Parse recommendedFaceShapes JSON array
    let recommendedFaceShapes = existing?.recommendedFaceShapes || ["OVAL"];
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
        // Keep fallback
      }
    }

    // Parse colors JSON array
    let colors = existing?.colors ||
      mockTemplate?.colors || [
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
        // Keep fallback
      }
    }

    const parseNum = (key, fallback) => {
      const raw = formData.get(key);
      if (raw === null || raw === "") return fallback;
      const val = Number(raw);
      return Number.isFinite(val) ? val : fallback;
    };

    const defaultScale = parseNum(
      "defaultScale",
      existing?.defaultScale ?? mockTemplate?.defaultScale ?? 1.0
    );
    const offsetX = parseNum(
      "offsetX",
      existing?.offsetX ?? mockTemplate?.offsetX ?? 0.0
    );
    const offsetY = parseNum(
      "offsetY",
      existing?.offsetY ?? mockTemplate?.offsetY ?? 0.0
    );
    const offsetZ = parseNum(
      "offsetZ",
      existing?.offsetZ ?? mockTemplate?.offsetZ ?? 0.0
    );
    const templeLength = parseNum(
      "templeLength",
      existing?.templeLength ?? 1.0
    );

    if (existing) {
      let slug = existing.slug;
      if (name !== existing.name) {
        const candidateSlug = slugifyName(name);
        const conflict = await prisma.frame.findUnique({
          where: { slug: candidateSlug },
        });
        slug =
          conflict && conflict.id !== existing.id
            ? `${candidateSlug}-${Date.now().toString().slice(-4)}`
            : candidateSlug;
      }

      const updated = await prisma.frame.update({
        where: { id: existing.id },
        data: {
          sku,
          name,
          slug,
          description,
          brand,
          price,
          stock: Number.isFinite(stock) && stock >= 0 ? stock : existing.stock,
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

      return NextResponse.json({
        success: true,
        data: mapDbFrameToUi(updated),
      });
    }

    // Fallback Upsert (Create) when editing a mock/unseeded frame not yet present in MySQL
    const candidateSlug = mockTemplate?.slug || slugifyName(name);
    const slugConflict = await prisma.frame.findUnique({
      where: { slug: candidateSlug },
    });
    const finalSlug = slugConflict
      ? `${candidateSlug}-${Date.now().toString().slice(-4)}`
      : candidateSlug;

    const created = await prisma.frame.create({
      data: {
        sku,
        name,
        slug: finalSlug,
        description,
        brand,
        price,
        stock: Number.isFinite(stock) && stock >= 0 ? stock : 20,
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
        upserted: true,
        data: mapDbFrameToUi(created),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[PUT/PATCH /api/frames/[id]] Failed updating frame:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error?.message ||
          "Gagal memperbarui frame. Pastikan database MySQL aktif.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request, context) {
  return handleUpdateOrUpsertFrame(request, context);
}

export async function PATCH(request, context) {
  return handleUpdateOrUpsertFrame(request, context);
}

export async function DELETE(_request, context) {
  try {
    const { id } = await context.params;
    const existing = await findFrameByIdentifier(id);

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Frame tidak ditemukan di database." },
        { status: 404 }
      );
    }

    const orderCount = await prisma.orderItem.count({
      where: { frameId: existing.id },
    });

    if (orderCount > 0) {
      await prisma.frame.update({
        where: { id: existing.id },
        data: { isActive: false },
      });
      return NextResponse.json({
        success: true,
        archived: true,
        message:
          "Frame memiliki riwayat transaksi sehingga dinonaktifkan (arsip) dari katalog.",
      });
    }

    await prisma.$transaction([
      prisma.faceScanLog.updateMany({
        where: { triedFrameId: existing.id },
        data: { triedFrameId: null },
      }),
      prisma.frame.delete({
        where: { id: existing.id },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/frames/[id]] Failed deleting frame:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error?.message ||
          "Gagal menghapus frame. Pastikan database MySQL aktif.",
      },
      { status: 500 }
    );
  }
}
