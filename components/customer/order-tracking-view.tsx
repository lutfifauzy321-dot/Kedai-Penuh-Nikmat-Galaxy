"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  CreditCard,
  Home,
  RefreshCw,
  UtensilsCrossed,
  XCircle,
} from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useCart } from "@/hooks/use-cart";
import { cn, formatDateTime, formatRupiah } from "@/lib/utils";
import {
  ACTIVE_ORDER_STATUSES,
  ORDER_STATUS_META,
  TRACKING_STEPS,
  type OrderStatusValue,
} from "@/lib/orders/status";
import type { OrderDTO } from "@/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, PaymentStatusBadge } from "@/components/shared/common";
import { OrderClocheIllustration, WaveCornerDecoration } from "./customer-chrome";

function getHeadline(status: OrderStatusValue): string {
  switch (status) {
    case "PENDING_PAYMENT":
      return "Menunggu Pembayaran";
    case "PAID":
      return "Pembayaran Berhasil!";
    case "WAITING":
      return "Pembayaran Berhasil!";
    case "PROCESSING":
      return "Sedang Diproses!";
    case "READY":
      return "Pesanan Siap Disajikan!";
    case "COMPLETED":
      return "Pesanan Selesai!";
    case "CANCELLED":
      return "Pesanan Dibatalkan";
  }
}

function getSubtitle(status: OrderStatusValue): string {
  switch (status) {
    case "PENDING_PAYMENT":
      return "Selesaikan pembayaran agar pesanan segera masuk ke dapur.";
    case "PAID":
    case "WAITING":
      return "Pesanan kamu sedang diproses oleh tim kami.";
    case "PROCESSING":
      return "Tim dapur sedang menyiapkan hidangan hangat untukmu.";
    case "READY":
      return "Hidangan siap diantar ke meja kamu.";
    case "COMPLETED":
      return "Terima kasih telah bersantap di Kedai Penuh Nikmat Galaxy.";
    case "CANCELLED":
      return "Pesanan ini telah dibatalkan.";
  }
}

export function OrderTrackingView({
  tableToken,
  orderId,
}: {
  tableToken: string;
  orderId: string;
  logoUrl?: string | null;
}) {
  const { removeActiveOrder } = useCart();
  const url = `/api/customer/orders/${orderId}?tableToken=${encodeURIComponent(tableToken)}`;
  const { data, isLoading, isValidating, error, refresh, reload } = useApi<{ order: OrderDTO }>(
    url,
    { refreshInterval: 4000 },
  );

  const order = data?.order;
  const isActive = order ? ACTIVE_ORDER_STATUSES.includes(order.status) : true;

  // Begitu pesanan selesai atau dibatalkan, hapus dari daftar proses aktif agar tidak menjadi riwayat
  useEffect(() => {
    if (order && (order.status === "COMPLETED" || order.status === "CANCELLED")) {
      removeActiveOrder(order.id);
    }
  }, [order, removeActiveOrder]);

  const currentStepIndex = order ? TRACKING_STEPS.indexOf(order.status) : -1;

  // Map timestamp pencapaian masing-masing status dari log database
  const logTimeByStatus = new Map<string, string>();
  if (order?.statusLogs) {
    for (const log of order.statusLogs) {
      logTimeByStatus.set(log.toStatus, log.createdAt);
    }
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <ErrorState title="Pesanan Tidak Dapat Dimuat" message={error} onRetry={reload} />
      </div>
    );
  }

  const clocheVariant: "success" | "pending" | "cancelled" =
    order?.status === "CANCELLED"
      ? "cancelled"
      : order?.status === "PENDING_PAYMENT"
        ? "pending"
        : "success";

  // Ambil langkah timeline mulai dari PAID agar sesuai Screen 6 ketika sudah lunas
  const displaySteps =
    order && order.status !== "PENDING_PAYMENT"
      ? TRACKING_STEPS.filter((s) => s !== "PENDING_PAYMENT")
      : TRACKING_STEPS;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#FFF9F7]">
      {/* Header Screen 6 */}
      <header className="sticky top-0 z-20 bg-[#FFF9F7]">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4 sm:px-6 md:max-w-3xl lg:max-w-4xl">
          <Link
            href={`/order/${tableToken}`}
            aria-label="Kembali ke beranda menu"
            className="flex size-10 items-center justify-center rounded-full text-[#252525] transition hover:bg-[#FDECE7]"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <h1 className="font-sans text-[17px] font-extrabold tracking-tight text-[#252525]">
            Lacak Pesanan
          </h1>
          <button
            type="button"
            onClick={refresh}
            disabled={isValidating}
            aria-label="Segarkan status pesanan"
            className="flex size-10 items-center justify-center rounded-full text-[#252525] transition hover:bg-[#FDECE7]"
          >
            <RefreshCw className={cn("size-4", isValidating && "animate-spin")} />
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-xl flex-1 px-4 pt-2 pb-28 sm:px-6 sm:pb-32 md:max-w-3xl lg:max-w-4xl">
        {isLoading || !order ? (
          <div className="grid gap-4">
            <Skeleton className="h-36 w-full rounded-3xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        ) : (
          <div className="grid gap-5">
            {/* Hero Ilustrasi Tudung Saji + Judul Status (Screen 6) */}
            <section className="pt-1 text-center">
              <OrderClocheIllustration variant={clocheVariant} />

              <h2 className="mt-2 font-sans text-[22px] font-extrabold tracking-tight text-[#252525] sm:text-2xl">
                {getHeadline(order.status)}
              </h2>
              <p className="mt-1 text-[13px] text-[#777777] sm:text-sm">{getSubtitle(order.status)}</p>

              {isActive && (
                <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-[11px] font-semibold text-[#16A34A]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#16A34A]" />
                  Status diperbarui otomatis
                </span>
              )}
            </section>

            {/* Split Info Card: No. Pesanan | Meja (Screen 6) */}
            <section className="mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-[#F3E4DE] bg-white shadow-[0_2px_10px_rgba(120,40,30,0.05)]">
              <div className="grid grid-cols-[1.5fr_1fr] divide-x divide-[#F0DFD9] py-4 text-center">
                <div className="min-w-0 px-3">
                  <p className="text-[11.5px] font-medium text-[#8A7671]">No. Pesanan</p>
                  <p className="mt-0.5 break-all font-sans text-[14px] font-extrabold text-[#252525] sm:text-base">
                    #{order.orderNumber}
                  </p>
                </div>
                <div className="px-3">
                  <p className="text-[11.5px] font-medium text-[#8A7671]">Meja</p>
                  <p className="mt-0.5 font-sans text-[16px] font-extrabold text-[#252525]">
                    {order.tableNumber || order.tableName}
                  </p>
                </div>
              </div>
              {order.payment && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E4DE] bg-[#FFFBF9] px-4 py-2 text-[11.5px]">
                  <span className="text-[#777777]">
                    {formatDateTime(order.createdAt)} WIB · {order.paymentMethod.name}
                  </span>
                  <PaymentStatusBadge
                    status={order.payment.status}
                    simulated={order.payment.isSimulated}
                  />
                </div>
              )}
            </section>

            {/* Tombol Lanjutkan Pembayaran jika masih PENDING_PAYMENT */}
            {order.status === "PENDING_PAYMENT" && (
              <div className="mx-auto w-full max-w-2xl">
                <Button
                  size="lg"
                  className="h-12 w-full rounded-full bg-[#C91F28] font-bold text-white hover:bg-[#B01921]"
                  asChild
                >
                  <Link href={`/order/${tableToken}/payment/${order.id}`}>
                    <CreditCard className="size-4" />
                    Lanjutkan ke Pembayaran ({formatRupiah(order.total)})
                  </Link>
                </Button>
              </div>
            )}

            {/* Alasan Pembatalan bila CANCELLED */}
            {order.cancelReason && (
              <div className="mx-auto flex w-full max-w-2xl items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-destructive">
                <XCircle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-bold">Pesanan Dibatalkan</p>
                  <p className="mt-0.5">{order.cancelReason}</p>
                </div>
              </div>
            )}

            {/* Grid Responsif: 1 kolom di Mobile, 2 kolom seimbang di iPad & Desktop */}
            <div className="grid gap-5 md:grid-cols-[0.95fr_1.05fr] md:items-start md:gap-6">
              {/* Vertical Timeline */}
              {order.status !== "CANCELLED" && (
                <section className="px-2 py-1 md:rounded-2xl md:border md:border-[#F3E4DE] md:bg-white md:p-5 md:shadow-[0_2px_10px_rgba(120,40,30,0.05)]">
                  <ol className="relative space-y-5">
                    {displaySteps.map((step, idx) => {
                      const globalIdx = TRACKING_STEPS.indexOf(step);
                      // Saat status PAID, tampilkan "Pembayaran Berhasil" sebagai centang hijau
                      // dan "Menunggu Diproses" sebagai tahap aktif merah (persis Screen 6)
                      const effectiveStepIndex =
                        order.status === "PAID" ? TRACKING_STEPS.indexOf("WAITING") : currentStepIndex;
                      const isCompleted =
                        effectiveStepIndex > globalIdx || order.status === "COMPLETED";
                      const isCurrent =
                        effectiveStepIndex === globalIdx && order.status !== "COMPLETED";
                      const isLast = idx === displaySteps.length - 1;
                      const stepTime = logTimeByStatus.get(step);

                      return (
                        <li key={step} className="relative flex items-start gap-3.5">
                          {/* Garis Vertikal Penghubung */}
                          {!isLast && (
                            <span
                              aria-hidden
                              className={cn(
                                "absolute top-6 left-[11px] h-[calc(100%+12px)] w-[2px]",
                                isCompleted ? "bg-[#22A055]/35" : "bg-[#E5D7D1]",
                              )}
                            />
                          )}

                          {/* Indikator Bulat Status (Hijau selesai, Merah aktif, Abu belum) */}
                          <span
                            className={cn(
                              "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full",
                              isCompleted
                                ? "bg-[#22A055] text-white"
                                : isCurrent
                                  ? "bg-[#C91F28] text-white ring-4 ring-[#FDECE7]"
                                  : "bg-[#D8CECA] text-white",
                            )}
                          >
                            <Check className="size-3.5" strokeWidth={3} />
                          </span>

                          <div className="min-w-0 flex-1 pt-0.5">
                            <p
                              className={cn(
                                "font-sans text-[14px] leading-snug",
                                isCompleted || isCurrent
                                  ? "font-bold text-[#252525]"
                                  : "font-semibold text-[#8A7A75]",
                              )}
                            >
                              {ORDER_STATUS_META[step as OrderStatusValue].label}
                            </p>
                            {stepTime && (isCompleted || isCurrent) && (
                              <p className="tabular-nums mt-0.5 text-[11.5px] text-[#8A7671]">
                                {formatDateTime(stepTime)}
                              </p>
                            )}
                            {isCurrent && (
                              <p className="mt-0.5 text-xs leading-relaxed text-[#6E5C58]">
                                {ORDER_STATUS_META[step as OrderStatusValue].description}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}

              {/* Rincian Pesanan */}
              <section
                className={cn(
                  "rounded-2xl border border-[#F3E4DE] bg-white p-4 shadow-[0_2px_10px_rgba(120,40,30,0.05)] sm:p-5",
                  order.status === "CANCELLED" && "md:col-span-2 md:mx-auto md:w-full md:max-w-2xl",
                )}
              >
                <h3 className="mb-2.5 flex items-center gap-2 font-sans text-sm font-extrabold text-[#252525]">
                  <UtensilsCrossed className="size-4 text-[#C91F28]" />
                  Daftar Pesanan ({order.itemCount} item)
                </h3>

                {order.payment?.isSimulated && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-dashed border-amber-300 bg-warning-soft/60 px-3 py-2 text-[11px] font-medium text-warning">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    <span>Transaksi mode simulasi development, bukan pembayaran nyata.</span>
                  </div>
                )}

                <div className="divide-y divide-[#F3E4DE]">
                  {order.items.map((it) => (
                    <div key={it.id} className="flex items-start justify-between gap-3 py-2.5 text-[13px]">
                      <div>
                        <p className="font-bold text-[#252525]">
                          <span className="tabular-nums mr-1.5 inline-flex size-5 items-center justify-center rounded-md bg-[#FDECE7] text-[11px] font-bold text-[#C91F28]">
                            {it.quantity}
                          </span>
                          {it.name}
                          {it.variantName ? ` (${it.variantName})` : ""}
                        </p>
                        {it.addons.length > 0 && (
                          <p className="mt-0.5 text-[11.5px] text-[#777777]">
                            + {it.addons.map((a) => a.name).join(", ")}
                          </p>
                        )}
                        {it.notes && (
                          <p className="mt-0.5 text-[11.5px] italic text-[#777777]">
                            Catatan: {it.notes}
                          </p>
                        )}
                      </div>
                      <span className="tabular-nums shrink-0 font-bold text-[#252525]">
                        {formatRupiah(it.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {order.notes && (
                  <p className="mt-2 rounded-xl bg-[#FFF5F1] px-3 py-2 text-xs text-[#6E5C58]">
                    <strong className="text-[#252525]">Catatan pesanan:</strong> {order.notes}
                  </p>
                )}

                <div className="mt-3 grid gap-1 border-t border-[#F0DFD9] pt-3 text-xs">
                  <div className="flex justify-between text-[#777777]">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-semibold text-[#252525]">
                      {formatRupiah(order.subtotal)}
                    </span>
                  </div>
                  {order.serviceChargeAmount > 0 && (
                    <div className="flex justify-between text-[#777777]">
                      <span>
                        {order.serviceChargePercent > 0
                          ? `Service Charge (${order.serviceChargePercent}%)`
                          : "Service Charge"}
                      </span>
                      <span className="tabular-nums font-semibold text-[#252525]">
                        {formatRupiah(order.serviceChargeAmount)}
                      </span>
                    </div>
                  )}
                  {order.taxAmount > 0 && (
                    <div className="flex justify-between text-[#777777]">
                      <span>{order.taxPercent > 0 ? `Pajak (${order.taxPercent}%)` : "Pajak"}</span>
                      <span className="tabular-nums font-semibold text-[#252525]">
                        {formatRupiah(order.taxAmount)}
                      </span>
                    </div>
                  )}
                  <div className="mt-1 flex items-baseline justify-between border-t border-[#F0DFD9] pt-2 text-sm font-extrabold text-[#252525]">
                    <span>Total Pembayaran</span>
                    <span className="tabular-nums text-base text-[#C91F28]">
                      {formatRupiah(order.total)}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            {/* CTA Kembali ke Beranda (Screen 6: white pill + red home icon + warm border) */}
            <div className="mx-auto w-full max-w-md">
              <Link
                href={`/order/${tableToken}`}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#E5CEC6] bg-white font-sans text-sm font-bold text-[#252525] shadow-[0_2px_8px_rgba(120,40,30,0.05)] transition hover:border-[#C91F28] hover:bg-[#FFF5F1]"
              >
                <Home className="size-4 text-[#C91F28]" />
                <span>Kembali ke Beranda</span>
              </Link>
            </div>
          </div>
        )}
      </main>

      <WaveCornerDecoration />
    </div>
  );
}
