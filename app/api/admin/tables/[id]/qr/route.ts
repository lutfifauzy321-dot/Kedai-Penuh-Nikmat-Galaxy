import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { AppError, handle, parseIntParam, requireApiUser } from "@/lib/api";
import { buildTableOrderUrl, generateQrPng } from "@/lib/qr";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle<Ctx>(async (req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);

  const table = await prisma.restaurantTable.findFirst({
    where: { id, deletedAt: null },
  });
  if (!table) throw new AppError("Meja tidak ditemukan.", 404);

  const orderUrl = buildTableOrderUrl(table.token, req);
  const pngBuffer = await generateQrPng(orderUrl, 1024);
  const safeName = table.name.replace(/[^A-Za-z0-9-_]+/g, "-");

  return new NextResponse(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="QR-${safeName}.png"`,
      "Cache-Control": "no-store",
    },
  });
});
