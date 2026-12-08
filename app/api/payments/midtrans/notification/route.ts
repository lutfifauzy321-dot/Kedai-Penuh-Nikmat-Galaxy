import { prisma } from "@/lib/db/prisma";
import { fail, handle, ok } from "@/lib/api";
import {
  getMidtransConfig,
  getTransactionStatus,
  verifyNotificationSignature,
  type MidtransStatus,
} from "@/lib/payment/midtrans";
import { applyMidtransStatus } from "@/lib/orders/service";

/**
 * Webhook resmi Midtrans HTTP Notification.
 * - Memverifikasi SHA512 signature_key secara timing-safe.
 * - Memastikan gross_amount cocok dengan nominal tagihan di database.
 * - Memproses pembaruan status secara idempotent (aman terhadap pengiriman ulang webhook).
 */
export const POST = handle(async (req) => {
  if (!getMidtransConfig()) {
    return fail("Midtrans belum dikonfigurasi pada server.", 503);
  }

  let payload: MidtransStatus;
  try {
    payload = (await req.json()) as MidtransStatus;
  } catch {
    return fail("Payload JSON tidak valid.", 400);
  }

  if (!verifyNotificationSignature(payload)) {
    console.warn("[MIDTRANS WEBHOOK] Signature tidak valid:", payload.order_id);
    return fail("Signature tidak valid.", 403);
  }

  const payment = await prisma.payment.findUnique({
    where: { providerOrderId: payload.order_id },
  });
  if (!payment) {
    // Kembalikan 200 untuk notifikasi tes dari dashboard Midtrans yang memakai order_id contoh
    return ok({ received: true, status: "unknown_order" });
  }

  // Konfirmasi ulang ke API Midtrans bila memungkinkan sebagai sumber kebenaran berlapis
  const freshStatus = await getTransactionStatus(payload.order_id).catch(() => null);
  const authoritative = freshStatus ?? payload;

  const result = await applyMidtransStatus(authoritative, payment.amount);
  return ok({ received: true, ...result });
});
