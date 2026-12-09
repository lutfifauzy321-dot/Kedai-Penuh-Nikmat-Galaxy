import "server-only";
import crypto from "node:crypto";
import { Prisma, type OrderStatus, type PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/api";
import { getOpenState, getSettings } from "@/lib/settings";
import { buildQuote, TableNotFoundError } from "@/lib/orders/pricing";
import { canTransition, type OrderStatusValue } from "@/lib/orders/status";
import {
  createSnapTransaction,
  getMidtransConfig,
  getTransactionStatus,
  isSimulationMode,
  mapMidtransStatus,
  type MappedPaymentStatus,
  type MidtransStatus,
} from "@/lib/payment/midtrans";
import type { CreateOrderInput } from "@/lib/validations";
import type { AuthUser } from "@/lib/auth/session";

const CASH_EXPIRY_MINUTES = 120;
const ORDER_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomCode(len: number) {
  const bytes = crypto.randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += ORDER_CODE_ALPHABET[bytes[i]! % ORDER_CODE_ALPHABET.length];
  return out;
}

/** Nomor pesanan: GX-YYMMDD-XXXX (tanggal WIB). */
function generateOrderNumber() {
  const wib = new Date(Date.now() + 7 * 3600 * 1000).toISOString();
  const ymd = wib.slice(2, 4) + wib.slice(5, 7) + wib.slice(8, 10);
  return `GX-${ymd}-${randomCode(4)}`;
}

// ============================================================
// CREATE ORDER (customer checkout)
// ============================================================

export async function createOrder(input: CreateOrderInput, appUrl: string, tableToken: string) {
  const settings = await getSettings();
  const openState = getOpenState(settings);
  if (!openState.open) throw new AppError(openState.message ?? "Restoran sedang tutup.", 409);

  const method = await prisma.paymentMethod.findUnique({ where: { code: input.paymentMethodCode } });
  if (!method || !method.isActive) throw new AppError("Metode pembayaran tidak tersedia.", 422);

  // Tentukan provider pembayaran yang akan dipakai.
  let provider: "MIDTRANS" | "SIMULATION" | "CASH";
  if (method.provider === "CASH") provider = "CASH";
  else if (getMidtransConfig()) provider = "MIDTRANS";
  else if (isSimulationMode()) provider = "SIMULATION";
  else throw new AppError("Pembayaran online belum dikonfigurasi. Silakan pilih metode lain atau hubungi kasir.", 503);

  const expiryMinutes = provider === "CASH" ? CASH_EXPIRY_MINUTES : settings.paymentExpiryMinutes;

  let created: { orderId: string; orderNumber: string; paymentId: string; providerOrderId: string } | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt++) {
    const orderNumber = generateOrderNumber();
    try {
      created = await prisma.$transaction(async (tx) => {
        let quote;
        try {
          quote = await buildQuote(tx, input, settings);
        } catch (e) {
          if (e instanceof TableNotFoundError) throw new AppError("Meja tidak valid. Silakan scan ulang QR di meja Anda.", 404);
          throw e;
        }
        if (quote.issues.length > 0) {
          throw new AppError(quote.issues[0]!.message, 409, { issues: quote.issues });
        }
        if (quote.lines.length === 0) throw new AppError("Keranjang masih kosong.", 422);
        if (quote.total.lessThanOrEqualTo(0)) throw new AppError("Total pesanan tidak valid.", 422);

        // Pengurangan stok atomik per menu (anti oversell saat checkout bersamaan)
        const qtyByMenu = new Map<number, { qty: number; name: string }>();
        for (const line of quote.lines) {
          const prev = qtyByMenu.get(line.menuId);
          qtyByMenu.set(line.menuId, {
            qty: (prev?.qty ?? 0) + line.quantity,
            name: line.menuName,
          });
        }
        for (const [menuId, info] of qtyByMenu) {
          const m = await tx.menu.findUnique({
            where: { id: menuId },
            select: { stock: true },
          });
          if (m && m.stock !== null) {
            const dec = await tx.menu.updateMany({
              where: { id: menuId, stock: { gte: info.qty } },
              data: { stock: { decrement: info.qty } },
            });
            if (dec.count === 0) {
              throw new AppError(
                `Stok ${info.name} tidak mencukupi. Silakan kurangi jumlah atau pilih menu lain.`,
                409,
              );
            }
            const after = await tx.menu.findUnique({
              where: { id: menuId },
              select: { stock: true },
            });
            if (after?.stock !== null && after?.stock !== undefined && after.stock <= 0) {
              await tx.menu.update({ where: { id: menuId }, data: { isAvailable: false } });
            }
          }
        }

        const order = await tx.order.create({
          data: {
            orderNumber,
            tableId: quote.table.id,
            tableNameSnapshot: quote.table.name,
            customerName: input.customerName?.trim() || null,
            notes: input.notes?.trim() || null,
            status: "PENDING_PAYMENT",
            paymentMethodCode: method.code,
            subtotal: quote.subtotal,
            taxPercent: quote.taxPercent,
            taxAmount: quote.taxAmount,
            serviceChargePercent: quote.serviceChargePercent,
            serviceChargeAmount: quote.serviceChargeAmount,
            total: quote.total,
          },
        });

        for (const line of quote.lines) {
          await tx.orderItem.create({
            data: {
              orderId: order.id,
              menuId: line.menuId,
              variantId: line.variantId,
              menuNameSnapshot: line.menuName,
              variantNameSnapshot: line.variantName,
              unitPrice: line.unitPrice,
              addonsTotal: line.addonsTotal,
              quantity: line.quantity,
              lineTotal: line.lineTotal,
              notes: line.notes,
              addons: {
                create: line.addons.map((a) => ({ addonId: a.id, addonNameSnapshot: a.name, price: a.price })),
              },
            },
          });
        }

        const providerOrderId = `${orderNumber}-1`;
        const payment = await tx.payment.create({
          data: {
            orderId: order.id,
            paymentMethodCode: method.code,
            provider,
            providerOrderId,
            amount: quote.total,
            status: "PENDING",
            isSimulated: provider === "SIMULATION",
            expiresAt: new Date(Date.now() + expiryMinutes * 60_000),
          },
        });

        await tx.orderStatusLog.create({
          data: {
            orderId: order.id,
            fromStatus: null,
            toStatus: "PENDING_PAYMENT",
            actor: "CUSTOMER",
            note:
              provider === "CASH"
                ? "Pesanan dibuat — bayar tunai di kasir"
                : provider === "SIMULATION"
                  ? "Pesanan dibuat — pembayaran mode SIMULASI"
                  : "Pesanan dibuat — menunggu pembayaran QRIS",
          },
        });

        return { orderId: order.id, orderNumber, paymentId: payment.id, providerOrderId };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue; // nomor bentrok, ulangi
      throw e;
    }
  }
  if (!created) throw new AppError("Gagal membuat nomor pesanan. Silakan coba lagi.", 500);

  let redirectUrl: string | null = null;
  let paymentError: string | null = null;
  if (provider === "MIDTRANS") {
    try {
      redirectUrl = await createMidtransPaymentLink(created.paymentId, appUrl, tableToken);
    } catch (e) {
      paymentError = e instanceof Error ? e.message : "Gagal menghubungkan ke Midtrans.";
    }
  }

  return { orderId: created.orderId, orderNumber: created.orderNumber, provider, redirectUrl, paymentError };
}

/** Membuat transaksi Snap untuk sebuah payment & menyimpan token/redirect URL-nya. */
async function createMidtransPaymentLink(paymentId: string, appUrl: string, tableToken: string) {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { order: { include: { items: true } } },
  });
  const settings = await getSettings();
  const order = payment.order;

  const items = order.items.map((i) => ({
    id: `M${i.menuId}`,
    price: new Prisma.Decimal(i.unitPrice).plus(i.addonsTotal).toNumber(),
    quantity: i.quantity,
    name: i.variantNameSnapshot ? `${i.menuNameSnapshot} (${i.variantNameSnapshot})` : i.menuNameSnapshot,
  }));
  if (new Prisma.Decimal(order.serviceChargeAmount).greaterThan(0))
    items.push({ id: "SERVICE", price: new Prisma.Decimal(order.serviceChargeAmount).toNumber(), quantity: 1, name: "Service Charge" });
  if (new Prisma.Decimal(order.taxAmount).greaterThan(0))
    items.push({ id: "TAX", price: new Prisma.Decimal(order.taxAmount).toNumber(), quantity: 1, name: "Pajak" });

  const snap = await createSnapTransaction({
    providerOrderId: payment.providerOrderId,
    grossAmount: new Prisma.Decimal(payment.amount).toNumber(),
    items,
    customerName: order.customerName,
    finishUrl: `${appUrl}/order/${tableToken}/tracking/${order.id}`,
    expiryMinutes: settings.paymentExpiryMinutes,
  });

  await prisma.payment.update({
    where: { id: payment.id },
    data: { snapToken: snap.token, redirectUrl: snap.redirectUrl },
  });
  return snap.redirectUrl;
}

/**
 * Customer meminta link pembayaran (mis. kembali dari Midtrans tanpa membayar, atau link sebelumnya gagal).
 * Memakai payment PENDING yang masih berlaku; bila tidak ada, membuat percobaan baru.
 */
export async function getOrRetryPaymentLink(orderId: string, tableToken: string, appUrl: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, table: { token: tableToken } },
    include: { payments: { orderBy: { createdAt: "desc" } } },
  });
  if (!order) throw new AppError("Pesanan tidak ditemukan.", 404);
  if (order.status !== "PENDING_PAYMENT") throw new AppError("Pesanan ini tidak lagi menunggu pembayaran.", 409);

  const latest = order.payments[0];
  if (!latest || latest.provider !== "MIDTRANS") throw new AppError("Metode pembayaran pesanan ini bukan QRIS online.", 409);

  const stillValid = latest.status === "PENDING" && (!latest.expiresAt || latest.expiresAt > new Date());
  if (stillValid && latest.redirectUrl) return latest.redirectUrl;
  if (stillValid && !latest.redirectUrl) return createMidtransPaymentLink(latest.id, appUrl, tableToken);

  // Payment terakhir gagal/kedaluwarsa → buat percobaan baru dengan total yang sama.
  const settings = await getSettings();
  const next = await prisma.payment.create({
    data: {
      orderId: order.id,
      paymentMethodCode: order.paymentMethodCode,
      provider: "MIDTRANS",
      providerOrderId: `${order.orderNumber}-${order.payments.length + 1}`,
      amount: order.total,
      status: "PENDING",
      expiresAt: new Date(Date.now() + settings.paymentExpiryMinutes * 60_000),
    },
  });
  return createMidtransPaymentLink(next.id, appUrl, tableToken);
}

// ============================================================
// PAYMENT RESULT (idempotent)
// ============================================================

export interface PaymentUpdateMeta {
  providerTxnId?: string | null;
  providerStatus?: string | null;
  paymentType?: string | null;
  raw?: unknown;
  actor: "PAYMENT_GATEWAY" | "SYSTEM" | "USER";
  userId?: string | null;
  note?: string;
}

/**
 * Menerapkan hasil pembayaran secara idempotent.
 * Update bersyarat (WHERE status != PAID) memastikan notifikasi berulang
 * tidak memproses transaksi yang sama dua kali.
 */
export async function applyPaymentResult(providerOrderId: string, result: MappedPaymentStatus, meta: PaymentUpdateMeta) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { providerOrderId }, include: { order: true } });
    if (!payment) return { status: "unknown_payment" as const };

    const now = new Date();
    const raw = meta.raw === undefined ? undefined : (JSON.parse(JSON.stringify(meta.raw)) as Prisma.InputJsonValue);
    const common = {
      providerTxnId: meta.providerTxnId ?? undefined,
      providerStatus: meta.providerStatus ?? undefined,
      paymentType: meta.paymentType ?? undefined,
      rawResponse: raw,
    };

    if (result === "PAID") {
      const updated = await tx.payment.updateMany({
        where: { id: payment.id, status: { notIn: ["PAID", "REFUNDED"] } },
        data: { ...common, status: "PAID", paidAt: now, confirmedById: meta.userId ?? undefined },
      });
      if (updated.count === 0) return { status: "already_processed" as const };

      const order = payment.order;
      if (order.status === "PENDING_PAYMENT" || order.status === "CANCELLED") {
        const fromStatus = order.status;
        const moved = await tx.order.updateMany({
          where: { id: order.id, status: fromStatus },
          data: { status: "PAID", paidAt: now, cancelledAt: null, cancelReason: null },
        });
        if (moved.count > 0) {
          await tx.orderStatusLog.create({
            data: {
              orderId: order.id,
              fromStatus,
              toStatus: "PAID",
              actor: meta.actor,
              changedById: meta.userId ?? null,
              note:
                meta.note ??
                (fromStatus === "CANCELLED"
                  ? "Pembayaran terverifikasi setelah pesanan dibatalkan otomatis — pesanan dipulihkan"
                  : "Pembayaran terverifikasi"),
            },
          });
        }
      } else {
        // Order sudah dibayar lewat percobaan lain → catat untuk penanganan refund manual.
        await tx.orderStatusLog.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus: order.status,
            actor: meta.actor,
            note: `Pembayaran ganda terdeteksi (${providerOrderId}). Perlu pengecekan/refund manual.`,
          },
        });
      }
      return { status: "paid" as const };
    }

    if (result === "PENDING") {
      await tx.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: common });
      return { status: "pending" as const };
    }

    if (result === "REFUNDED") {
      await tx.payment.updateMany({ where: { id: payment.id, status: "PAID" }, data: { ...common, status: "REFUNDED" } });
      return { status: "refunded" as const };
    }

    // FAILED / EXPIRED / CANCELLED
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { ...common, status: result as PaymentStatus },
    });
    if (updated.count === 0) return { status: "already_processed" as const };

    if (result !== "FAILED" && payment.order.status === "PENDING_PAYMENT") {
      const otherActive = await tx.payment.count({
        where: { orderId: payment.orderId, id: { not: payment.id }, status: { in: ["PENDING", "PAID"] } },
      });
      if (otherActive === 0) {
        const reason = result === "EXPIRED" ? "Batas waktu pembayaran habis" : "Pembayaran dibatalkan";
        const moved = await tx.order.updateMany({
          where: { id: payment.orderId, status: "PENDING_PAYMENT" },
          data: { status: "CANCELLED", cancelledAt: now, cancelReason: reason },
        });
        if (moved.count > 0) {
          await restoreOrderStock(tx, payment.orderId);
          await tx.orderStatusLog.create({
            data: { orderId: payment.orderId, fromStatus: "PENDING_PAYMENT", toStatus: "CANCELLED", actor: meta.actor, note: reason },
          });
        }
      }
    }
    return { status: result.toLowerCase() };
  });
}

/** Sinkronisasi status dari API Midtrans (server-to-server), bukan dari redirect browser. */
export async function syncMidtransPayment(providerOrderId: string, expectedAmount: Prisma.Decimal | number) {
  const status = await getTransactionStatus(providerOrderId);
  if (!status) return null;
  return applyMidtransStatus(status, expectedAmount);
}

export async function applyMidtransStatus(status: MidtransStatus, expectedAmount: Prisma.Decimal | number) {
  let mapped = mapMidtransStatus(status);
  if (mapped === "PAID") {
    const gross = new Prisma.Decimal(status.gross_amount ?? "0");
    if (!gross.equals(new Prisma.Decimal(expectedAmount))) {
      console.error("[PAYMENT] gross_amount mismatch", status.order_id, status.gross_amount, expectedAmount.toString());
      mapped = "PENDING";
    }
  }
  return applyPaymentResult(status.order_id, mapped, {
    providerTxnId: status.transaction_id ?? null,
    providerStatus: status.transaction_status ?? null,
    paymentType: status.payment_type ?? null,
    raw: status,
    actor: "PAYMENT_GATEWAY",
  });
}

const lastSync = new Map<string, number>();
/** Dipanggil saat polling tracking — dibatasi agar tidak membanjiri API Midtrans. */
export async function maybeSyncPendingPayment(payment: { id: string; providerOrderId: string; provider: string; status: string; amount: Prisma.Decimal }) {
  if (payment.provider !== "MIDTRANS" || payment.status !== "PENDING" || !getMidtransConfig()) return;
  const last = lastSync.get(payment.id) ?? 0;
  if (Date.now() - last < 8000) return;
  lastSync.set(payment.id, Date.now());
  try {
    await syncMidtransPayment(payment.providerOrderId, payment.amount);
  } catch (e) {
    console.error("[PAYMENT] sync failed", e);
  }
}

let lastExpireRun = 0;
/** Membatalkan pesanan yang melewati batas waktu pembayaran (dijalankan secara lazy saat polling). */
export async function expireStalePayments(force = false) {
  if (!force && Date.now() - lastExpireRun < 30_000) return;
  lastExpireRun = Date.now();
  const graceMs = 2 * 60_000;
  const stale = await prisma.payment.findMany({
    where: { status: "PENDING", expiresAt: { lt: new Date() } },
    take: 25,
    orderBy: { expiresAt: "asc" },
  });
  for (const p of stale) {
    try {
      if (p.provider === "MIDTRANS") {
        if (p.expiresAt && Date.now() - p.expiresAt.getTime() < graceMs) continue;
        const res = await syncMidtransPayment(p.providerOrderId, p.amount);
        if (res && res.status !== "pending") continue;
        await applyPaymentResult(p.providerOrderId, "EXPIRED", { actor: "SYSTEM", note: "Batas waktu pembayaran habis" });
      } else {
        await applyPaymentResult(p.providerOrderId, "EXPIRED", { actor: "SYSTEM" });
      }
    } catch (e) {
      console.error("[PAYMENT] expire failed", p.id, e);
    }
  }
}

// ============================================================
// STAFF ACTIONS
// ============================================================

export async function confirmCashPayment(orderId: string, user: AuthUser) {
  const payment = await prisma.payment.findFirst({
    where: { orderId, provider: "CASH", status: "PENDING" },
    orderBy: { createdAt: "desc" },
  });
  if (!payment) throw new AppError("Tidak ada tagihan tunai yang menunggu untuk pesanan ini.", 409);
  const res = await applyPaymentResult(payment.providerOrderId, "PAID", {
    actor: "USER",
    userId: user.id,
    providerStatus: "cash_received",
    paymentType: "cash",
    note: `Pembayaran tunai diterima oleh ${user.name}`,
  });
  if (res.status !== "paid") throw new AppError("Pembayaran ini sudah diproses sebelumnya.", 409);
  return res;
}

export async function changeOrderStatus(orderId: string, to: OrderStatusValue, user: AuthUser, note?: string | null) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError("Pesanan tidak ditemukan.", 404);
    const from = order.status as OrderStatusValue;
    if (from === to) throw new AppError("Status pesanan sudah sama.", 409);
    if (!canTransition(from, to, user.role)) {
      throw new AppError(
        to === "CANCELLED" && from === "PROCESSING"
          ? "Pesanan yang sedang diproses hanya dapat dibatalkan oleh admin."
          : "Perubahan status ini tidak diizinkan.",
        422,
      );
    }
    if (to === "CANCELLED" && !note?.trim()) throw new AppError("Alasan pembatalan wajib diisi.", 422);

    const now = new Date();
    const data: Prisma.OrderUpdateManyMutationInput = { status: to as OrderStatus };
    if (to === "COMPLETED") data.completedAt = now;
    if (to === "CANCELLED") {
      data.cancelledAt = now;
      data.cancelReason = note?.trim() || null;
    }
    const updated = await tx.order.updateMany({ where: { id: orderId, status: from }, data });
    if (updated.count === 0) throw new AppError("Status pesanan baru saja berubah. Muat ulang data.", 409);

    if (to === "CANCELLED") {
      await restoreOrderStock(tx, orderId);
    }

    if (to === "CANCELLED" && from === "PENDING_PAYMENT") {
      await tx.payment.updateMany({ where: { orderId, status: "PENDING" }, data: { status: "CANCELLED" } });
    }

    let logNote = note?.trim() || null;
    if (to === "CANCELLED" && order.paidAt) {
      logNote = `${logNote ?? ""} (Pesanan sudah dibayar, lakukan refund manual)`.trim();
    }
    await tx.orderStatusLog.create({
      data: { orderId, fromStatus: from, toStatus: to as OrderStatus, actor: "USER", changedById: user.id, note: logNote },
    });
    return { from, to };
  });
}

/** Mengembalikan stok menu ketika pesanan dibatalkan atau kedaluwarsa. */
async function restoreOrderStock(tx: Prisma.TransactionClient, orderId: string) {
  const items = await tx.orderItem.findMany({
    where: { orderId },
    select: { menuId: true, quantity: true },
  });
  const qtyByMenu = new Map<number, number>();
  for (const it of items) {
    qtyByMenu.set(it.menuId, (qtyByMenu.get(it.menuId) ?? 0) + it.quantity);
  }
  for (const [menuId, qty] of qtyByMenu) {
    const m = await tx.menu.findUnique({
      where: { id: menuId },
      select: { stock: true, isActive: true, deletedAt: true },
    });
    if (m && m.stock !== null) {
      await tx.menu.update({
        where: { id: menuId },
        data: {
          stock: { increment: qty },
          ...(m.isActive && !m.deletedAt ? { isAvailable: true } : {}),
        },
      });
    }
  }
}
