import { prisma } from "@/lib/db/prisma";
import { handle, ok, requireApiUser } from "@/lib/api";
import {
  addDaysKey,
  eachDateKey,
  endOfDayWIB,
  isValidDateKey,
  startOfDayWIB,
  toDateKeyWIB,
  todayWIB,
} from "@/lib/time";
import { KITCHEN_QUEUE_STATUSES } from "@/lib/orders/status";
import { toNumber } from "@/lib/utils";
import { expireStalePayments } from "@/lib/orders/service";

export const GET = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  await expireStalePayments();

  const url = new URL(req.url);
  const today = todayWIB();
  const rawFrom = url.searchParams.get("from");
  const rawTo = url.searchParams.get("to");

  let toKey = isValidDateKey(rawTo) ? rawTo : today;
  let fromKey = isValidDateKey(rawFrom) ? rawFrom : addDaysKey(toKey, -6);
  if (fromKey > toKey) {
    const tmp = fromKey;
    fromKey = toKey;
    toKey = tmp;
  }

  const todayStart = startOfDayWIB(today);
  const todayEnd = endOfDayWIB(today);
  const rangeStart = startOfDayWIB(fromKey);
  const rangeEnd = endOfDayWIB(toKey);

  const [
    todayPaidOrders,
    todayAllOrdersCount,
    activeMenusCount,
    totalTablesCount,
    activeTablesCount,
    processingOrdersCount,
    pendingCashCount,
    rangeOrders,
    recentOrders,
    topMenuItems,
  ] = await Promise.all([
    prisma.order.findMany({
      where: {
        paidAt: { gte: todayStart, lt: todayEnd },
        status: { not: "CANCELLED" },
      },
      select: { total: true },
    }),
    prisma.order.count({
      where: {
        createdAt: { gte: todayStart, lt: todayEnd },
        status: { not: "CANCELLED" },
      },
    }),
    prisma.menu.count({
      where: { deletedAt: null, isActive: true },
    }),
    prisma.restaurantTable.count({
      where: { deletedAt: null },
    }),
    prisma.restaurantTable.count({
      where: { deletedAt: null, isActive: true },
    }),
    prisma.order.count({
      where: { status: { in: KITCHEN_QUEUE_STATUSES } },
    }),
    prisma.order.count({
      where: { status: "PENDING_PAYMENT", paymentMethodCode: "CASH" },
    }),
    prisma.order.findMany({
      where: {
        createdAt: { gte: rangeStart, lt: rangeEnd },
      },
      select: {
        id: true,
        status: true,
        total: true,
        paidAt: true,
        createdAt: true,
      },
    }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        paymentMethod: { select: { code: true, name: true } },
        payments: { take: 1, orderBy: { createdAt: "desc" }, select: { status: true, isSimulated: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.orderItem.groupBy({
      by: ["menuId", "menuNameSnapshot"],
      where: {
        order: {
          paidAt: { gte: rangeStart, lt: rangeEnd },
          status: { not: "CANCELLED" },
        },
      },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 6,
    }),
  ]);

  const todayRevenue = todayPaidOrders.reduce((acc, o) => acc + toNumber(o.total), 0);

  // Susun deret harian untuk grafik pendapatan & jumlah pesanan
  const dateKeys = eachDateKey(fromKey, toKey);
  const bucketMap = new Map<string, { date: string; label: string; revenue: number; orders: number; paidOrders: number }>();

  for (const dk of dateKeys) {
    const [, m, d] = dk.split("-");
    bucketMap.set(dk, {
      date: dk,
      label: `${d}/${m}`,
      revenue: 0,
      orders: 0,
      paidOrders: 0,
    });
  }

  for (const o of rangeOrders) {
    const createdKey = toDateKeyWIB(o.createdAt);
    const createdBucket = bucketMap.get(createdKey);
    if (createdBucket && o.status !== "CANCELLED") {
      createdBucket.orders += 1;
    }
    if (o.paidAt && o.status !== "CANCELLED") {
      const paidKey = toDateKeyWIB(o.paidAt);
      const paidBucket = bucketMap.get(paidKey);
      if (paidBucket) {
        paidBucket.revenue += toNumber(o.total);
        paidBucket.paidOrders += 1;
      }
    }
  }

  const chart = Array.from(bucketMap.values());
  const periodRevenue = chart.reduce((s, d) => s + d.revenue, 0);
  const periodOrders = chart.reduce((s, d) => s + d.orders, 0);

  return ok({
    range: { from: fromKey, to: toKey },
    stats: {
      todayRevenue,
      todayOrders: todayAllOrdersCount,
      todayPaidOrders: todayPaidOrders.length,
      activeMenus: activeMenusCount,
      totalTables: totalTablesCount,
      activeTables: activeTablesCount,
      processingOrders: processingOrdersCount,
      pendingCashOrders: pendingCashCount,
      periodRevenue,
      periodOrders,
    },
    chart,
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      tableName: o.tableNameSnapshot,
      customerName: o.customerName,
      status: o.status,
      total: toNumber(o.total),
      paymentMethod: o.paymentMethod.name,
      paymentStatus: o.payments[0]?.status ?? "PENDING",
      isSimulated: o.payments[0]?.isSimulated ?? false,
      createdAt: o.createdAt.toISOString(),
    })),
    topMenus: topMenuItems.map((m) => ({
      menuId: m.menuId,
      name: m.menuNameSnapshot,
      quantity: m._sum.quantity ?? 0,
      revenue: toNumber(m._sum.lineTotal),
    })),
  });
});
