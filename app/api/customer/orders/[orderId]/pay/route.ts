import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseJson } from "@/lib/api";
import { isSimulationMode } from "@/lib/payment/midtrans";
import { getAppUrl } from "@/lib/qr";
import {
  applyPaymentResult,
  getOrRetryPaymentLink,
  syncMidtransPayment,
} from "@/lib/orders/service";

type Ctx = { params: Promise<{ orderId: string }> };

const payActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("midtrans_link"),
    tableToken: z.string().min(10).max(64),
  }),
  z.object({
    action: z.literal("check_status"),
    tableToken: z.string().min(10).max(64),
  }),
  z.object({
    action: z.literal("simulate"),
    tableToken: z.string().min(10).max(64),
    outcome: z.enum(["PAID", "CANCELLED"]),
  }),
]);

export const POST = handle<Ctx>(async (req, ctx) => {
  const { orderId } = await ctx.params;
  const body = await parseJson(req, payActionSchema);

  if (body.action === "midtrans_link") {
    const appUrl = getAppUrl(req);
    const redirectUrl = await getOrRetryPaymentLink(orderId, body.tableToken, appUrl);
    return ok({ redirectUrl });
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, table: { token: body.tableToken } },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order) throw new AppError("Pesanan tidak ditemukan.", 404);
  const payment = order.payments[0];
  if (!payment) throw new AppError("Data pembayaran tidak ditemukan.", 404);

  if (body.action === "check_status") {
    if (payment.provider === "MIDTRANS") {
      await syncMidtransPayment(payment.providerOrderId, payment.amount);
    }
    return ok({ checked: true });
  }

  // Mode Simulasi — hanya diizinkan saat development & kunci Midtrans belum diisi
  if (!isSimulationMode() || payment.provider !== "SIMULATION" || !payment.isSimulated) {
    throw new AppError("Mode simulasi tidak diizinkan untuk transaksi ini.", 403);
  }
  if (order.status !== "PENDING_PAYMENT") {
    if (body.outcome === "PAID" && payment.status === "PAID") {
      return ok({ simulated: true, status: "already_processed" });
    }
    throw new AppError("Pesanan ini sudah diproses.", 409);
  }

  const res = await applyPaymentResult(payment.providerOrderId, body.outcome, {
    actor: "SYSTEM",
    providerTxnId: `SIM-${Date.now()}`,
    providerStatus: body.outcome === "PAID" ? "simulated_settlement" : "simulated_cancel",
    paymentType: "qris_simulation",
    note:
      body.outcome === "PAID"
        ? "Pembayaran QRIS berhasil disimulasikan (Mode Development)"
        : "Pembayaran dibatalkan pada mode simulasi",
  });

  return ok({ simulated: true, ...res });
});
