import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok } from "@/lib/api";
import { ACTIVE_ORDER_STATUSES } from "@/lib/orders/status";
import { expireStalePayments } from "@/lib/orders/service";
import { toNumber } from "@/lib/utils";

/**
 * Mengembalikan HANYA pesanan yang masih dalam proses (aktif)
 * berdasarkan daftar ID dari sesi browser customer saat ini dan token meja.
 * Pesanan yang sudah Selesai/Dibatalkan otomatis tidak dikembalikan (tanpa riwayat).
 */
export const GET = handle(async (req) => {
  const url = new URL(req.url);
  const tableToken = url.searchParams.get("tableToken")?.trim();
  const idsRaw = url.searchParams.get("ids")?.trim() ?? "";

  if (!tableToken) throw new AppError("Token meja wajib disertakan.", 400);

  const ids = idsRaw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 10);

  if (ids.length === 0) {
    return ok({ orders: [] });
  }

  await expireStalePayments();

  const activeOrders = await prisma.order.findMany({
    where: {
      id: { in: ids },
      table: { token: tableToken },
      status: { in: ACTIVE_ORDER_STATUSES },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      total: true,
      createdAt: true,
      items: { select: { quantity: true } },
    },
  });

  return ok({
    orders: activeOrders.map((o) => ({
      orderId: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      total: toNumber(o.total),
      itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
      createdAt: o.createdAt.toISOString(),
    })),
  });
});
