import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handle, ok, requireApiUser } from "@/lib/api";
import { endOfDayWIB, isValidDateKey, startOfDayWIB } from "@/lib/time";
import { ORDER_STATUSES, type OrderStatusValue } from "@/lib/orders/status";
import { orderDetailInclude, serializeOrder } from "@/lib/orders/queries";
import { expireStalePayments } from "@/lib/orders/service";

export const GET = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  await expireStalePayments();

  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const status = url.searchParams.get("status") ?? "all";
  const tableIdRaw = url.searchParams.get("tableId") ?? "all";
  const fromRaw = url.searchParams.get("from");
  const toRaw = url.searchParams.get("to");
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(50, Math.max(5, Number(url.searchParams.get("pageSize") ?? 12) || 12));

  const where: Prisma.OrderWhereInput = {};
  if (q) {
    where.OR = [
      { orderNumber: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { tableNameSnapshot: { contains: q, mode: "insensitive" } },
    ];
  }
  if (status !== "all" && (ORDER_STATUSES as readonly string[]).includes(status)) {
    where.status = status as OrderStatusValue;
  }
  if (tableIdRaw !== "all") {
    const tableId = Number(tableIdRaw);
    if (Number.isInteger(tableId) && tableId > 0) where.tableId = tableId;
  }
  if (isValidDateKey(fromRaw) || isValidDateKey(toRaw)) {
    where.createdAt = {
      ...(isValidDateKey(fromRaw) ? { gte: startOfDayWIB(fromRaw) } : {}),
      ...(isValidDateKey(toRaw) ? { lt: endOfDayWIB(toRaw) } : {}),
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
    data: orders.map((o) => serializeOrder(o, { includeLogs: false })),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});
