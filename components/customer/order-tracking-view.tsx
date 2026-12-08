"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Check,
  ChefHat,
  Clock,
  CreditCard,
  ExternalLink,
  FlaskConical,
  RefreshCw,
  UtensilsCrossed,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { cn, formatDateTime, formatRupiah } from "@/lib/utils";
import {
  ACTIVE_ORDER_STATUSES,
  ORDER_STATUS_META,
  TRACKING_STEPS,
  type OrderStatusValue,
} from "@/lib/orders/status";
import type { OrderDTO } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ErrorState,
  OrderStatusBadge,
  PaymentStatusBadge,
  Wordmark,
} from "@/components/shared/common";

export function OrderTrackingView({
  tableToken,
  orderId,
  logoUrl,
}: {
  tableToken: string;
  orderId: string;
  logoUrl?: string | null;
}) {
  const [busy, setBusy] = useState(false);

  const url = `/api/customer/orders/${orderId}?tableToken=${encodeURIComponent(tableToken)}`;
  const { data, isLoading, isValidating, error, refresh, reload } = useApi<{ order: OrderDTO }>(
    url,
    { refreshInterval: 4000 },
  );

  const order = data?.order;
  const isActive = order ? ACTIVE_ORDER_STATUSES.includes(order.status) : true;

  const handleOpenMidtrans = async () => {
    setBusy(true);
    try {
      const res = await apiFetch<{ redirectUrl: string }>(
        `/api/customer/orders/${orderId}/pay`,
        {
          method: "POST",
          json: { action: "midtrans_link", tableToken },
        },
      );
      window.location.href = res.redirectUrl;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal membuka halaman pembayaran.");
      setBusy(false);
    }
  };

  const handleCheckPayment = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/customer/orders/${orderId}/pay`, {
        method: "POST",
        json: { action: "check_status", tableToken },
      });
      await refresh();
      toast.success("Status pembayaran diperbarui.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memeriksa status pembayaran.");
    } finally {
      setBusy(false);
    }
  };

  const handleSimulate = async (outcome: "PAID" | "CANCELLED") => {
    setBusy(true);
    try {
      await apiFetch(`/api/customer/orders/${orderId}/pay`, {
        method: "POST",
        json: { action: "simulate", tableToken, outcome },
      });
      await refresh();
      if (outcome === "PAID") {
        toast.success("Simulasi pembayaran berhasil! Pesanan diteruskan ke kasir.");
      } else {
        toast.info("Pesanan simulasi dibatalkan.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Simulasi gagal.");
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <ErrorState title="Pesanan Tidak Dapat Dimuat" message={error} onRetry={reload} />
      </div>
    );
  }

  const currentStepIndex = order ? TRACKING_STEPS.indexOf(order.status) : -1;

  return (
    <div className="min-h-dvh bg-background pb-12">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href={`/order/${tableToken}`}>
              <ArrowLeft /> Menu
            </Link>
          </Button>
          <Wordmark compact logoUrl={logoUrl} />
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={refresh}
            disabled={isValidating}
            aria-label="Segarkan status"
          >
            <RefreshCw className={cn("size-4", isValidating && "animate-spin")} />
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pt-5">
        {isLoading || !order ? (
          <div className="grid gap-4">
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-48 w-full rounded-2xl" />
          </div>
        ) : (
          <div className="grid gap-4">
            {/* Hero Status Card */}
            <Card className="overflow-hidden border-brand/20">
              <div className="bg-brand px-5 py-4 text-white">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white/80">Nomor Pesanan</span>
                  <Badge className="bg-white text-brand">{order.tableName}</Badge>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <h1 className="text-2xl font-extrabold tracking-tight">{order.orderNumber}</h1>
                  {isActive && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-white/85">
                      <span className="size-2 animate-pulse rounded-full bg-emerald-300" />
                      Live Update
                    </span>
                  )}
                </div>
              </div>

              <CardContent className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <OrderStatusBadge status={order.status} className="px-3 py-1 text-xs" />
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(order.createdAt)} WIB
                  </span>
                </div>
                <p className="mt-2.5 text-sm font-medium text-foreground/90">
                  {ORDER_STATUS_META[order.status].description}
                </p>

                {order.cancelReason && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-destructive">
                    <XCircle className="mt-0.5 size-4 shrink-0" />
                    <span>Alasan: {order.cancelReason}</span>
                  </div>
                )}

                {/* Progress Stepper */}
                {order.status !== "CANCELLED" && (
                  <ol className="mt-5 grid gap-2.5 border-t pt-4">
                    {TRACKING_STEPS.map((step, idx) => {
                      const done = currentStepIndex > idx || order.status === "COMPLETED";
                      const current = order.status === step && order.status !== "COMPLETED";
                      return (
                        <li key={step} className="flex items-center gap-3 text-xs">
                          <span
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center rounded-full font-extrabold",
                              done
                                ? "bg-success text-white"
                                : current
                                  ? "bg-brand text-white ring-4 ring-brand-tint"
                                  : "bg-muted text-muted-foreground",
                            )}
                          >
                            {done ? <Check className="size-3.5" /> : idx + 1}
                          </span>
                          <span
                            className={cn(
                              "font-semibold",
                              current
                                ? "text-brand font-extrabold"
                                : done
                                  ? "text-foreground"
                                  : "text-muted-foreground",
                            )}
                          >
                            {ORDER_STATUS_META[step as OrderStatusValue].label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </CardContent>
            </Card>

            {/* Panel Aksi Pembayaran bila masih PENDING_PAYMENT */}
            {order.status === "PENDING_PAYMENT" && order.payment && (
              <>
                {order.payment.provider === "MIDTRANS" && (
                  <Card className="border-brand/30">
                    <CardContent className="grid gap-3 p-5">
                      <div className="flex items-center gap-2 text-sm font-extrabold">
                        <CreditCard className="size-4 text-brand" />
                        <span>Selesaikan Pembayaran QRIS</span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Klik tombol di bawah untuk membuka halaman pembayaran Midtrans. Pesanan akan
                        otomatis masuk ke kasir begitu pembayaran terverifikasi oleh server.
                      </p>
                      {order.payment.expiresAt && (
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-warning">
                          <Clock className="size-3.5" /> Batas pembayaran:{" "}
                          {formatDateTime(order.payment.expiresAt)} WIB
                        </p>
                      )}
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                          className="flex-1"
                          loading={busy}
                          onClick={handleOpenMidtrans}
                        >
                          Bayar Sekarang ({formatRupiah(order.total)}){" "}
                          <ExternalLink className="size-4" />
                        </Button>
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={handleCheckPayment}
                        >
                          <RefreshCw /> Cek Status Bayar
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {order.payment.provider === "SIMULATION" && order.payment.isSimulated && (
                  <Card className="border-2 border-dashed border-amber-400 bg-warning-soft/50">
                    <CardContent className="grid gap-3 p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-warning">
                          <FlaskConical className="size-4" />
                          <span>SIMULASI PEMBAYARAN (DEVELOPMENT)</span>
                        </div>
                        <Badge variant="warning">BUKAN TRANSAKSI NYATA</Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-foreground/80">
                        Kredensial Midtrans Sandbox belum diatur di <code>.env</code>. Gunakan tombol
                        di bawah untuk menyimulasikan callback verifikasi pembayaran QRIS agar pesanan
                        masuk ke Dashboard Kasir.
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                          variant="success"
                          className="flex-1"
                          loading={busy}
                          onClick={() => handleSimulate("PAID")}
                        >
                          <Check /> Simulasikan Bayar Berhasil
                        </Button>
                        <Button
                          variant="outline"
                          className="text-destructive"
                          disabled={busy}
                          onClick={() => handleSimulate("CANCELLED")}
                        >
                          Batalkan Simulasi
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {order.payment.provider === "CASH" && (
                  <Card className="border-emerald-300 bg-success-soft/40">
                    <CardContent className="grid gap-2 p-5">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-success">
                        <Banknote className="size-4" />
                        <span>Menunggu Pembayaran Tunai di Kasir</span>
                      </div>
                      <p className="text-xs leading-relaxed text-foreground/80">
                        Silakan tunjukkan nomor pesanan{" "}
                        <strong className="font-extrabold">{order.orderNumber}</strong> ({order.tableName})
                        dan lakukan pembayaran tunai sebesar{" "}
                        <strong className="font-extrabold">{formatRupiah(order.total)}</strong> di meja
                        kasir agar pesanan segera diproses dapur.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </>
            )}

            {/* Rincian Daftar Pesanan */}
            <Card>
              <CardContent className="p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-sm font-extrabold">
                    <UtensilsCrossed className="size-4 text-brand" /> Daftar Pesanan ({order.itemCount} item)
                  </h2>
                  {order.payment && (
                    <PaymentStatusBadge
                      status={order.payment.status}
                      simulated={order.payment.isSimulated}
                    />
                  )}
                </div>

                {order.payment?.isSimulated && (
                  <div className="mb-3 flex items-center gap-2 rounded-lg border border-dashed border-amber-300 bg-warning-soft/60 px-3 py-2 text-[11px] font-medium text-warning">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    <span>Transaksi ini merupakan simulasi development, bukan pembayaran sungguhan.</span>
                  </div>
                )}

                <div className="divide-y">
                  {order.items.map((it) => (
                    <div key={it.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                      <div>
                        <div className="font-bold">
                          <span className="mr-1.5 inline-flex size-5 items-center justify-center rounded bg-brand-tint text-xs font-extrabold text-brand">
                            {it.quantity}
                          </span>
                          {it.name}
                        </div>
                        {it.variantName && (
                          <p className="mt-0.5 text-xs font-medium text-brand">{it.variantName}</p>
                        )}
                        {it.addons.length > 0 && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            + {it.addons.map((a) => a.name).join(", ")}
                          </p>
                        )}
                        {it.notes && (
                          <p className="mt-0.5 text-xs italic text-muted-foreground">
                            Catatan: {it.notes}
                          </p>
                        )}
                      </div>
                      <span className="tabular shrink-0 font-bold">
                        {formatRupiah(it.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {order.notes && (
                  <p className="mt-2 rounded-lg bg-muted p-2.5 text-xs text-muted-foreground">
                    <strong>Catatan pesanan:</strong> {order.notes}
                  </p>
                )}

                <div className="mt-3 grid gap-1.5 border-t pt-3 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Metode Pembayaran</span>
                    <span className="font-medium text-foreground">{order.paymentMethod.name}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="tabular">{formatRupiah(order.subtotal)}</span>
                  </div>
                  {order.serviceChargeAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Service Charge ({order.serviceChargePercent}%)</span>
                      <span className="tabular">{formatRupiah(order.serviceChargeAmount)}</span>
                    </div>
                  )}
                  {order.taxAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Pajak ({order.taxPercent}%)</span>
                      <span className="tabular">{formatRupiah(order.taxAmount)}</span>
                    </div>
                  )}
                  <div className="mt-1 flex justify-between border-t pt-2 text-base font-extrabold">
                    <span>Total Pembayaran</span>
                    <span className="tabular text-brand">{formatRupiah(order.total)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button variant="outline" size="lg" asChild className="w-full">
              <Link href={`/order/${tableToken}`}>
                <ChefHat /> Pesan Menu Tambahan di {order.tableName}
              </Link>
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
