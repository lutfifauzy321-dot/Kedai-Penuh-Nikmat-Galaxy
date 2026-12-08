import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseIntParam, parseJson, requireApiUser } from "@/lib/api";
import { tableSchema } from "@/lib/validations";
import { ACTIVE_ORDER_STATUSES } from "@/lib/orders/status";
import { buildTableOrderUrl, generateQrDataUrl, generateTableToken } from "@/lib/qr";
import { toNumber } from "@/lib/utils";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle<Ctx>(async (req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);

  const table = await prisma.restaurantTable.findFirst({
    where: { id, deletedAt: null },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          paymentMethod: { select: { name: true } },
          _count: { select: { items: true } },
        },
      },
      _count: { select: { orders: true } },
    },
  });
  if (!table) throw new AppError("Meja tidak ditemukan.", 404);

  const activeOrdersCount = await prisma.order.count({
    where: { tableId: id, status: { in: ACTIVE_ORDER_STATUSES } },
  });

  const orderUrl = buildTableOrderUrl(table.token, req);
  const qrDataUrl = await generateQrDataUrl(orderUrl, 480);

  return ok({
    data: {
      id: table.id,
      number: table.number,
      name: table.name,
      token: table.token,
      capacity: table.capacity,
      location: table.location,
      isActive: table.isActive,
      totalOrders: table._count.orders,
      activeOrdersCount,
      orderUrl,
      qrDataUrl,
      recentOrders: table.orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        status: o.status,
        total: toNumber(o.total),
        paymentMethod: o.paymentMethod.name,
        itemLines: o._count.items,
        createdAt: o.createdAt.toISOString(),
      })),
    },
  });
});

export const PUT = handle<Ctx>(async (req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);
  const input = await parseJson(req, tableSchema);

  const existing = await prisma.restaurantTable.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new AppError("Meja tidak ditemukan.", 404);

  if (input.number !== existing.number) {
    const conflict = await prisma.restaurantTable.findFirst({
      where: { number: input.number, id: { not: id } },
    });
    if (conflict) throw new AppError(`Nomor meja "${input.number}" sudah digunakan.`, 409);
  }

  const updated = await prisma.restaurantTable.update({
    where: { id },
    data: {
      number: input.number,
      name: input.name,
      capacity: input.capacity,
      location: input.location,
      isActive: input.isActive,
    },
  });

  return ok({ data: updated });
});

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  regenerateToken: z.boolean().optional(),
});

export const PATCH = handle<Ctx>(async (req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);
  const input = await parseJson(req, patchSchema);

  const existing = await prisma.restaurantTable.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new AppError("Meja tidak ditemukan.", 404);

  const data: { isActive?: boolean; token?: string } = {};
  if (typeof input.isActive === "boolean") {
    data.isActive = input.isActive;
  }
  if (input.regenerateToken) {
    data.token = generateTableToken();
  }

  const updated = await prisma.restaurantTable.update({ where: { id }, data });
  const orderUrl = buildTableOrderUrl(updated.token, req);
  const qrDataUrl = await generateQrDataUrl(orderUrl, 360);

  return ok({ data: { ...updated, orderUrl, qrDataUrl } });
});

export const DELETE = handle<Ctx>(async (_req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);

  const existing = await prisma.restaurantTable.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new AppError("Meja tidak ditemukan.", 404);

  const activeOrders = await prisma.order.count({
    where: { tableId: id, status: { in: ACTIVE_ORDER_STATUSES } },
  });
  if (activeOrders > 0) {
    throw new AppError(
      `Meja "${existing.name}" masih memiliki ${activeOrders} pesanan aktif dan tidak dapat dihapus langsung.`,
      409,
    );
  }

  const totalOrders = await prisma.order.count({ where: { tableId: id } });
  if (totalOrders > 0) {
    const suffix = String(Date.now()).slice(-5);
    await prisma.restaurantTable.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
        number: `${existing.number.slice(0, 12)}-X${suffix}`,
      },
    });
    return ok({ success: true, softDeleted: true });
  }

  await prisma.restaurantTable.delete({ where: { id } });
  return ok({ success: true, softDeleted: false });
});
