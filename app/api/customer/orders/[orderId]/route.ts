import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok } from "@/lib/api";
import { orderDetailInclude, serializeOrder } from "@/lib/orders/queries";
import { expireStalePayments, maybeSyncPendingPayment } from "@/lib/orders/service";

type Ctx = { params: Promise<{ orderId: string }> };

export const GET = handle<Ctx>(async (req, ctx) => {
  const { orderId } = await ctx.params;
  const url = new URL(req.url);
  const tableToken = url.searchParams.get("tableToken")?.trim();
  if (!tableToken) throw new AppError("Token meja wajib disertakan.", 400);

  await expireStalePayments();

  const initial = await prisma.order.findFirst({
    where: { id: orderId, table: { token: tableToken } },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!initial) throw new AppError("Pesanan tidak ditemukan untuk meja ini.", 404);

  if (initial.status === "PENDING_PAYMENT" && initial.payments[0]) {
    await maybeSyncPendingPayment(initial.payments[0]);
  }

  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: orderDetailInclude,
  });

  return ok({ order: serializeOrder(order, { includeLogs: true }) });
});
