/**
 * Definisi status pesanan & pembayaran (aman dipakai di client maupun server).
 */
import type { BadgeVariant } from "@/components/ui/badge";

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "WAITING",
  "PROCESSING",
  "READY",
  "COMPLETED",
  "CANCELLED",
] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "EXPIRED", "CANCELLED", "REFUNDED"] as const;
export type PaymentStatusValue = (typeof PAYMENT_STATUSES)[number];

export const ORDER_STATUS_META: Record<
  OrderStatusValue,
  { label: string; short: string; variant: BadgeVariant; description: string }
> = {
  PENDING_PAYMENT: {
    label: "Menunggu Pembayaran",
    short: "Belum Bayar",
    variant: "warning",
    description: "Selesaikan pembayaran agar pesanan dapat diproses.",
  },
  PAID: {
    label: "Pembayaran Berhasil",
    short: "Baru",
    variant: "info",
    description: "Pembayaran diterima. Pesanan sudah masuk ke kasir.",
  },
  WAITING: {
    label: "Menunggu Diproses",
    short: "Antre",
    variant: "purple",
    description: "Pesanan diterima kasir dan sedang dalam antrean dapur.",
  },
  PROCESSING: {
    label: "Sedang Diproses",
    short: "Diproses",
    variant: "brand",
    description: "Pesananmu sedang disiapkan oleh dapur.",
  },
  READY: {
    label: "Siap Disajikan",
    short: "Siap",
    variant: "success",
    description: "Pesanan siap dan akan segera diantar ke mejamu.",
  },
  COMPLETED: {
    label: "Selesai",
    short: "Selesai",
    variant: "muted",
    description: "Pesanan telah selesai. Selamat menikmati!",
  },
  CANCELLED: {
    label: "Dibatalkan",
    short: "Batal",
    variant: "danger",
    description: "Pesanan dibatalkan.",
  },
};

export const PAYMENT_STATUS_META: Record<PaymentStatusValue, { label: string; variant: BadgeVariant }> = {
  PENDING: { label: "Menunggu", variant: "warning" },
  PAID: { label: "Lunas", variant: "success" },
  FAILED: { label: "Gagal", variant: "danger" },
  EXPIRED: { label: "Kedaluwarsa", variant: "muted" },
  CANCELLED: { label: "Dibatalkan", variant: "danger" },
  REFUNDED: { label: "Dikembalikan", variant: "secondary" },
};

/** Status yang dianggap "aktif" (meja masih dipakai / belum selesai). */
export const ACTIVE_ORDER_STATUSES: OrderStatusValue[] = [
  "PENDING_PAYMENT",
  "PAID",
  "WAITING",
  "PROCESSING",
  "READY",
];

/** Status yang tampil di antrean kasir (sudah dibayar, belum selesai). */
export const KITCHEN_QUEUE_STATUSES: OrderStatusValue[] = ["PAID", "WAITING", "PROCESSING", "READY"];

/** Transisi status yang boleh dilakukan oleh petugas (kasir/admin). */
export const STAFF_TRANSITIONS: Record<OrderStatusValue, OrderStatusValue[]> = {
  PENDING_PAYMENT: ["CANCELLED"],
  PAID: ["WAITING", "PROCESSING", "CANCELLED"],
  WAITING: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY", "CANCELLED"],
  READY: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

/**
 * Ketentuan pembatalan: kasir hanya boleh membatalkan sebelum pesanan diproses dapur.
 * Admin boleh membatalkan pesanan yang sedang diproses (mis. bahan habis).
 */
export function canTransition(
  from: OrderStatusValue,
  to: OrderStatusValue,
  role: "ADMIN" | "CASHIER",
): boolean {
  if (!STAFF_TRANSITIONS[from].includes(to)) return false;
  if (to === "CANCELLED" && from === "PROCESSING" && role !== "ADMIN") return false;
  return true;
}

/** Aksi utama berikutnya untuk tombol cepat di kartu kasir. */
export const NEXT_ACTION: Partial<Record<OrderStatusValue, { to: OrderStatusValue; label: string }>> = {
  PAID: { to: "WAITING", label: "Terima Pesanan" },
  WAITING: { to: "PROCESSING", label: "Mulai Proses" },
  PROCESSING: { to: "READY", label: "Siap Disajikan" },
  READY: { to: "COMPLETED", label: "Selesaikan" },
};

/** Urutan langkah untuk progress tracker customer. */
export const TRACKING_STEPS: OrderStatusValue[] = ["PENDING_PAYMENT", "PAID", "WAITING", "PROCESSING", "READY", "COMPLETED"];
