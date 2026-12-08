import "server-only";
import crypto from "node:crypto";

/**
 * Integrasi Midtrans Snap (server-side only).
 * Server key TIDAK pernah dikirim ke browser.
 *
 * Dokumentasi:
 * - Snap API: https://docs.midtrans.com/reference/backend-integration
 * - Notifikasi HTTP: https://docs.midtrans.com/docs/https-notification-webhooks
 */

export interface MidtransConfig {
  serverKey: string;
  clientKey: string;
  isProduction: boolean;
  snapBaseUrl: string;
  apiBaseUrl: string;
}

export function getMidtransConfig(): MidtransConfig | null {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) return null;
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
  return {
    serverKey,
    clientKey: process.env.MIDTRANS_CLIENT_KEY?.trim() ?? "",
    isProduction,
    snapBaseUrl: isProduction ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com",
    apiBaseUrl: isProduction ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com",
  };
}

/** Mode simulasi hanya aktif bila: kunci Midtrans kosong, bukan production, dan diizinkan via env. */
export function isSimulationMode(): boolean {
  if (getMidtransConfig()) return false;
  if (process.env.NODE_ENV === "production") return false;
  return process.env.PAYMENT_SIMULATION_ENABLED !== "false";
}

function authHeader(cfg: MidtransConfig) {
  return "Basic " + Buffer.from(`${cfg.serverKey}:`).toString("base64");
}

export interface SnapItem {
  id: string;
  price: number;
  quantity: number;
  name: string;
}

export interface CreateSnapParams {
  providerOrderId: string;
  grossAmount: number;
  items: SnapItem[];
  customerName?: string | null;
  finishUrl: string;
  expiryMinutes: number;
  enabledPayments?: string[];
}

export async function createSnapTransaction(params: CreateSnapParams) {
  const cfg = getMidtransConfig();
  if (!cfg) throw new Error("Midtrans belum dikonfigurasi.");

  const body = {
    transaction_details: { order_id: params.providerOrderId, gross_amount: params.grossAmount },
    item_details: params.items.map((i) => ({ ...i, name: i.name.slice(0, 50) })),
    customer_details: params.customerName ? { first_name: params.customerName.slice(0, 50) } : undefined,
    enabled_payments: params.enabledPayments ?? ["other_qris"],
    callbacks: { finish: params.finishUrl },
    expiry: { unit: "minute", duration: params.expiryMinutes },
  };

  const res = await fetch(`${cfg.snapBaseUrl}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: authHeader(cfg),
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { token?: string; redirect_url?: string; error_messages?: string[] };
  if (!res.ok || !json.token) {
    console.error("[MIDTRANS] create transaction failed", res.status, json);
    throw new Error(json.error_messages?.join(", ") || "Gagal membuat transaksi Midtrans.");
  }
  return { token: json.token, redirectUrl: json.redirect_url ?? "" };
}

export interface MidtransStatus {
  order_id: string;
  transaction_id?: string;
  transaction_status?: string;
  fraud_status?: string;
  status_code?: string;
  gross_amount?: string;
  payment_type?: string;
  signature_key?: string;
  settlement_time?: string;
  [key: string]: unknown;
}

/** Cek status transaksi langsung ke server Midtrans (sumber kebenaran). */
export async function getTransactionStatus(providerOrderId: string): Promise<MidtransStatus | null> {
  const cfg = getMidtransConfig();
  if (!cfg) return null;
  const res = await fetch(`${cfg.apiBaseUrl}/v2/${encodeURIComponent(providerOrderId)}/status`, {
    headers: { Accept: "application/json", Authorization: authHeader(cfg) },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as MidtransStatus | null;
  if (!json || json.status_code === "404") return null;
  return json;
}

/** Verifikasi signature notifikasi: SHA512(order_id + status_code + gross_amount + ServerKey). */
export function verifyNotificationSignature(n: {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
}): boolean {
  const cfg = getMidtransConfig();
  if (!cfg || !n.order_id || !n.status_code || !n.gross_amount || !n.signature_key) return false;
  const expected = crypto
    .createHash("sha512")
    .update(`${n.order_id}${n.status_code}${n.gross_amount}${cfg.serverKey}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(n.signature_key));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export type MappedPaymentStatus = "PAID" | "PENDING" | "FAILED" | "EXPIRED" | "CANCELLED" | "REFUNDED";

/** Pemetaan transaction_status Midtrans → status pembayaran internal. */
export function mapMidtransStatus(s: MidtransStatus): MappedPaymentStatus {
  const ts = s.transaction_status;
  const fraud = s.fraud_status;
  switch (ts) {
    case "capture":
      return fraud === "accept" || !fraud ? "PAID" : "PENDING";
    case "settlement":
      return "PAID";
    case "pending":
      return "PENDING";
    case "deny":
    case "failure":
      return "FAILED";
    case "cancel":
      return "CANCELLED";
    case "expire":
      return "EXPIRED";
    case "refund":
    case "partial_refund":
      return "REFUNDED";
    default:
      return "PENDING";
  }
}
