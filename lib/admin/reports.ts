import "server-only";
import { prisma } from "@/lib/db/prisma";
import {
  addDaysKey,
  eachDateKey,
  endOfDayWIB,
  isValidDateKey,
  monthKey,
  startOfDayWIB,
  toDateKeyWIB,
  todayWIB,
  weekStartKey,
} from "@/lib/time";
import { toNumber } from "@/lib/utils";

export type ReportGranularity = "daily" | "weekly" | "monthly";

export async function buildReportData(params: {
  fromRaw: string | null;
  toRaw: string | null;
  granularity: ReportGranularity;
}) {
  const today = todayWIB();
  let toKey = isValidDateKey(params.toRaw) ? params.toRaw : today;
  let fromKey = isValidDateKey(params.fromRaw) ? params.fromRaw : addDaysKey(toKey, -29);
  if (fromKey > toKey) {
    const tmp = fromKey;
    fromKey = toKey;
    toKey = tmp;
  }

  const rangeStart = startOfDayWIB(fromKey);
  const rangeEnd = endOfDayWIB(toKey);

  const [paidOrders, cancelledCount, topMenusRaw] = await Promise.all([
    prisma.order.findMany({
      where: {
        paidAt: { gte: rangeStart, lt: rangeEnd },
        status: { not: "CANCELLED" },
      },
      orderBy: { paidAt: "desc" },
      include: {
        paymentMethod: { select: { code: true, name: true } },
        payments: {
          where: { status: "PAID" },
          take: 1,
          orderBy: { paidAt: "desc" },
          select: { isSimulated: true, provider: true },
        },
        _count: { select: { items: true } },
      },
    }),
    prisma.order.count({
      where: {
        createdAt: { gte: rangeStart, lt: rangeEnd },
        status: "CANCELLED",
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
      take: 25,
    }),
  ]);

  let grossRevenue = 0;
  let netSubtotal = 0;
  let totalTax = 0;
  let totalService = 0;
  let simulatedRevenue = 0;

  const seriesMap = new Map<
    string,
    { key: string; label: string; orders: number; revenue: number; subtotal: number; tax: number }
  >();

  if (params.granularity === "daily") {
    for (const dk of eachDateKey(fromKey, toKey)) {
      const [y, m, d] = dk.split("-");
      seriesMap.set(dk, {
        key: dk,
        label: `${d}/${m}/${y!.slice(2)}`,
        orders: 0,
        revenue: 0,
        subtotal: 0,
        tax: 0,
      });
    }
  }

  const paymentRecapMap = new Map<
    string,
    { code: string; name: string; count: number; total: number; simulatedCount: number }
  >();

  for (const o of paidOrders) {
    const total = toNumber(o.total);
    const sub = toNumber(o.subtotal);
    const tax = toNumber(o.taxAmount);
    const svc = toNumber(o.serviceChargeAmount);
    const isSim = o.payments[0]?.isSimulated ?? false;

    grossRevenue += total;
    netSubtotal += sub;
    totalTax += tax;
    totalService += svc;
    if (isSim) simulatedRevenue += total;

    const dateK = toDateKeyWIB(o.paidAt ?? o.createdAt);
    let bucketKey = dateK;
    let bucketLabel = dateK;
    if (params.granularity === "daily") {
      const [y, m, d] = dateK.split("-");
      bucketLabel = `${d}/${m}/${y!.slice(2)}`;
    } else if (params.granularity === "weekly") {
      const ws = weekStartKey(dateK);
      const we = addDaysKey(ws, 6);
      bucketKey = ws;
      bucketLabel = `${ws.slice(8, 10)}/${ws.slice(5, 7)} – ${we.slice(8, 10)}/${we.slice(5, 7)}`;
    } else {
      const mk = monthKey(dateK);
      bucketKey = mk;
      const [y, m] = mk.split("-");
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
      bucketLabel = `${monthNames[Number(m) - 1] ?? m} ${y}`;
    }

    const existing = seriesMap.get(bucketKey) ?? {
      key: bucketKey,
      label: bucketLabel,
      orders: 0,
      revenue: 0,
      subtotal: 0,
      tax: 0,
    };
    existing.orders += 1;
    existing.revenue += total;
    existing.subtotal += sub;
    existing.tax += tax;
    seriesMap.set(bucketKey, existing);

    const pmKey = o.paymentMethodCode;
    const pmRow = paymentRecapMap.get(pmKey) ?? {
      code: pmKey,
      name: o.paymentMethod.name,
      count: 0,
      total: 0,
      simulatedCount: 0,
    };
    pmRow.count += 1;
    pmRow.total += total;
    if (isSim) pmRow.simulatedCount += 1;
    paymentRecapMap.set(pmKey, pmRow);
  }

  const series = Array.from(seriesMap.values()).sort((a, b) => a.key.localeCompare(b.key));
  const paymentRecap = Array.from(paymentRecapMap.values()).sort((a, b) => b.total - a.total);

  const transactions = paidOrders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    tableName: o.tableNameSnapshot,
    customerName: o.customerName,
    status: o.status,
    paymentMethodCode: o.paymentMethodCode,
    paymentMethodName: o.paymentMethod.name,
    isSimulated: o.payments[0]?.isSimulated ?? false,
    subtotal: toNumber(o.subtotal),
    serviceChargeAmount: toNumber(o.serviceChargeAmount),
    taxAmount: toNumber(o.taxAmount),
    total: toNumber(o.total),
    paidAt: (o.paidAt ?? o.createdAt).toISOString(),
  }));

  const topMenus = topMenusRaw.map((m) => ({
    menuId: m.menuId,
    name: m.menuNameSnapshot,
    quantity: m._sum.quantity ?? 0,
    revenue: toNumber(m._sum.lineTotal),
  }));

  return {
    range: { from: fromKey, to: toKey, granularity: params.granularity },
    summary: {
      paidOrdersCount: paidOrders.length,
      cancelledCount,
      grossRevenue,
      netSubtotal,
      totalTax,
      totalService,
      simulatedRevenue,
      averageOrderValue: paidOrders.length > 0 ? Math.round(grossRevenue / paidOrders.length) : 0,
    },
    series,
    paymentRecap,
    topMenus,
    transactions,
  };
}
