import "server-only";
import { Prisma } from "@prisma/client";
import { toNumber } from "@/lib/utils";

export const orderDetailInclude = {
  items: { include: { addons: true }, orderBy: { id: "asc" } },
  payments: {
    orderBy: { createdAt: "desc" },
    include: { confirmedBy: { select: { name: true } } },
  },
  statusLogs: {
    orderBy: { createdAt: "asc" },
    include: { changedBy: { select: { name: true, role: true } } },
  },
  table: { select: { id: true, name: true, number: true, token: true } },
  paymentMethod: { select: { code: true, name: true, provider: true } },
} satisfies Prisma.OrderInclude;

export type OrderWithDetail = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

export function serializeOrder(o: OrderWithDetail, opts: { includeToken?: boolean; includeLogs?: boolean } = {}) {
  const latestPayment = o.payments[0] ?? null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    tableId: o.tableId,
    tableName: o.tableNameSnapshot,
    tableNumber: o.table.number,
    tableToken: opts.includeToken ? o.table.token : undefined,
    customerName: o.customerName,
    notes: o.notes,
    paymentMethod: { code: o.paymentMethod.code, name: o.paymentMethod.name, provider: o.paymentMethod.provider },
    subtotal: toNumber(o.subtotal),
    taxPercent: toNumber(o.taxPercent),
    taxAmount: toNumber(o.taxAmount),
    serviceChargePercent: toNumber(o.serviceChargePercent),
    serviceChargeAmount: toNumber(o.serviceChargeAmount),
    total: toNumber(o.total),
    paidAt: o.paidAt?.toISOString() ?? null,
    completedAt: o.completedAt?.toISOString() ?? null,
    cancelledAt: o.cancelledAt?.toISOString() ?? null,
    cancelReason: o.cancelReason,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
    items: o.items.map((i) => ({
      id: i.id,
      menuId: i.menuId,
      name: i.menuNameSnapshot,
      variantName: i.variantNameSnapshot,
      unitPrice: toNumber(i.unitPrice),
      addonsTotal: toNumber(i.addonsTotal),
      quantity: i.quantity,
      lineTotal: toNumber(i.lineTotal),
      notes: i.notes,
      addons: i.addons.map((a) => ({ name: a.addonNameSnapshot, price: toNumber(a.price) })),
    })),
    payment: latestPayment
      ? {
          id: latestPayment.id,
          provider: latestPayment.provider,
          status: latestPayment.status,
          amount: toNumber(latestPayment.amount),
          isSimulated: latestPayment.isSimulated,
          paymentType: latestPayment.paymentType,
          providerOrderId: latestPayment.providerOrderId,
          providerTxnId: latestPayment.providerTxnId,
          hasRedirect: !!latestPayment.redirectUrl,
          paidAt: latestPayment.paidAt?.toISOString() ?? null,
          expiresAt: latestPayment.expiresAt?.toISOString() ?? null,
          confirmedBy: latestPayment.confirmedBy?.name ?? null,
        }
      : null,
    payments: opts.includeLogs
      ? o.payments.map((p) => ({
          id: p.id,
          provider: p.provider,
          status: p.status,
          amount: toNumber(p.amount),
          isSimulated: p.isSimulated,
          providerOrderId: p.providerOrderId,
          paymentType: p.paymentType,
          paidAt: p.paidAt?.toISOString() ?? null,
          createdAt: p.createdAt.toISOString(),
        }))
      : undefined,
    statusLogs: opts.includeLogs
      ? o.statusLogs.map((l) => ({
          id: l.id,
          fromStatus: l.fromStatus,
          toStatus: l.toStatus,
          note: l.note,
          actor: l.actor,
          changedBy: l.changedBy?.name ?? null,
          createdAt: l.createdAt.toISOString(),
        }))
      : undefined,
  };
}

export type SerializedOrder = ReturnType<typeof serializeOrder>;
