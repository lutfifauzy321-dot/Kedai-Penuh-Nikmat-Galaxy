import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handle, ok, requireApiUser } from "@/lib/api";
import { KITCHEN_QUEUE_STATUSES, ORDER_STATUSES, type OrderStatusValue } from "@/lib/orders/status";
import { orderDetailInclude, serializeOrder } from "@/lib/orders/queries";
import { expireStalePayments } from "@/lib/orders/service";
import { endOfDayWIB, isValidDateKey, startOfDayWIB, todayWIB } from "@/lib/time";

export const GET = handle(async (req) => {
  await requireApiUser(["CASHIER", "ADMIN"]);
  await expireStalePayments();

  const url = new URL(req.url);
  const view = url.searchParams.get("view") ?? "active"; // active | history

  if (view === "active") {
    const [queueOrders, pendingCashOrders, completedTodayCount] = await Promise.all([
      prisma.order.findMany({
        where: { status: { in: KITCHEN_QUEUE_STATUSES } },
        orderBy: [{ createdAt: "desc" }],
        include: orderDetailInclude,
      }),
      prisma.order.findMany({
        where: {
          status: "PENDING_PAYMENT",
          paymentMethodCode: "CASH",
        },
        orderBy: [{ createdAt: "desc" }],
        include: orderDetailInclude,
      }),
      prisma.order.count({
        where: {
          status: "COMPLETED",
          completedAt: {
            gte: startOfDayWIB(todayWIB()),
            lt: endOfDayWIB(todayWIB()),
          },
        },
      }),
    ]);

    return ok({
      queue: queueOrders.map((o) => serializeOrder(o)),
      pendingCash: pendingCashOrders.map((o) => serializeOrder(o)),
      counts: {
        all: queueOrders.length,
        paid: queueOrders.filter((o) => o.status === "PAID").length,
        waiting: queueOrders.filter((o) => o.status === "WAITING").length,
        processing: queueOrders.filter((o) => o.status === "PROCESSING").length,
        ready: queueOrders.filter((o) => o.status === "READY").length,
        cashPending: pendingCashOrders.length,
        completedToday: completedTodayCount,
      },
      serverTime: new Date().toISOString(),
    });
  }

  // Riwayat transaksi kasir dengan pencarian nomor pesanan & filter tanggal/status
  const q = url.searchParams.get("q")?.trim() ?? "";
  const status = url.searchParams.get("status") ?? "all";
  const dateKey = url.searchParams.get("date");
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(50, Math.max(5, Number(url.searchParams.get("pageSize") ?? 15) || 15));

  const where: Prisma.OrderWhereInput = {};
  if (q) {
    where.OR = [
      { orderNumber: { contains: q, mode: "insensitive" } },
      { tableNameSnapshot: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
    ];
  }
  if (status !== "all" && (ORDER_STATUSES as readonly string[]).includes(status)) {
    where.status = status as OrderStatusValue;
  } else {
    where.status = { in: ["COMPLETED", "CANCELLED", "PAID", "WAITING", "PROCESSING", "READY"] };
  }
  if (isValidDateKey(dateKey)) {
    where.createdAt = {
      gte: startOfDayWIB(dateKey),
      lt: endOfDayWIB(dateKey),
    };
  }

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: orderDetailInclude,
    }),
  ]);

  return ok({
    data: orders.map((o) => serializeOrder(o)),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});
