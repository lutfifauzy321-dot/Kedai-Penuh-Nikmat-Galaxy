"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Check,
  ChevronLeft,
  Clock,
  ExternalLink,
  FlaskConical,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { formatDateTime, formatRupiah } from "@/lib/utils";
import type { OrderDTO } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/common";
import { WaveCornerDecoration } from "./customer-chrome";

function formatCountdown(secondsLeft: number): string {
  const safe = Math.max(0, Math.floor(secondsLeft));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/** Frame ponsel QRIS bergaya Screen 5 (hanya elemen visual, tidak pernah menampilkan QR palsu) */
function PaymentPhoneCenterpiece({
  mode,
}: {
  mode: "MIDTRANS" | "SIMULATION" | "CASH";
}) {
  return (
    <div className="relative mx-auto flex h-44 w-56 items-center justify-center">
      {/* Soft organic blush backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-x-4 inset-y-4 rounded-[42%_58%_52%_48%/48%_44%_56%_52%] bg-[#F7DCD5]/75"
      />
      {/* Garis aksen spark merah kiri & kanan sesuai Screen 5 */}
      <svg
        aria-hidden="true"
        width="224"
        height="176"
        viewBox="0 0 224 176"
        fill="none"
        className="pointer-events-none absolute inset-0"
      >
        <path d="M36 42L46 52M24 64L38 66M34 86L44 79" stroke="#C91F28" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M188 124L176 116M196 102L182 104M186 142L174 132" stroke="#C91F28" strokeWidth="2.4" strokeLinecap="round" />
      </svg>

      {/* Bingkai ponsel elegan */}
      <div className="relative z-10 flex h-40 w-[124px] flex-col items-center justify-center rounded-[22px] border-[4px] border-[#2C2424] bg-white px-3 py-3 shadow-[0_12px_28px_rgba(37,20,18,0.16)]">
        <div className="mb-2 h-1.5 w-10 rounded-full bg-[#2C2424]/80" />
        {mode === "CASH" ? (
          <>
            <div className="flex size-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#16A34A]">
              <Banknote className="size-8" />
            </div>
            <span className="mt-2 font-sans text-[11px] font-extrabold tracking-wider text-[#252525]">
              TUNAI KASIR
            </span>
          </>
        ) : mode === "SIMULATION" ? (
          <>
            <span className="font-sans text-xs font-black tracking-widest text-[#252525]">
              QRIS
            </span>
            <div className="mt-1.5 flex size-16 items-center justify-center rounded-xl border border-dashed border-amber-400 bg-amber-50 text-amber-600">
              <FlaskConical className="size-8" />
            </div>
            <span className="mt-1.5 text-[9px] font-bold tracking-wide text-amber-700">
              DEV SIMULASI
            </span>
          </>
        ) : (
          <>
            <span className="font-sans text-xs font-black tracking-widest text-[#252525]">
              QRIS
            </span>
            <div className="mt-1.5 flex size-16 items-center justify-center rounded-xl border border-[#F0DFD9] bg-[#FFF5F1] text-[#252525]">
              <QrCode className="size-10 text-[#252525]" />
            </div>
            <span className="mt-1.5 text-[9px] font-bold tracking-wide text-[#C91F28]">
              MIDTRANS SNAP
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function PaymentView({
  tableToken,
  orderId,
}: {
  tableToken: string;
  orderId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const url = `/api/customer/orders/${orderId}?tableToken=${encodeURIComponent(tableToken)}`;
  const { data, isLoading, isValidating, error, refresh, reload } = useApi<{ order: OrderDTO }>(
    url,
    { refreshInterval: 4000 },
  );

  const order = data?.order;

  // Begitu backend memverifikasi pembayaran berhasil, langsung arahkan ke Lacak Pesanan
  useEffect(() => {
    if (!order) return;
    if (order.status !== "PENDING_PAYMENT") {
      router.replace(`/order/${tableToken}/tracking/${order.id}`);
    }
  }, [order, router, tableToken]);

  // Hitung mundur batas waktu pembayaran dari expiresAt server
  useEffect(() => {
    const expiresAt = order?.payment?.expiresAt;
    if (!expiresAt) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = (new Date(expiresAt).getTime() - Date.now()) / 1000;
      setSecondsLeft(Math.max(0, Math.floor(diff)));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [order?.payment?.expiresAt]);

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
      toast.error(e instanceof Error ? e.message : "Gagal membuka halaman pembayaran Midtrans.");
      setBusy(false);
    }
  };

  const handleCheckStatus = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/customer/orders/${orderId}/pay`, {
        method: "POST",
        json: { action: "check_status", tableToken },
      });
      await refresh();
      toast.info("Status pembayaran sudah diperiksa dari server.");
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
        toast.success("Pembayaran simulasi berhasil! Pesanan diteruskan ke kasir.");
      } else {
        toast.info("Pesanan simulasi dibatalkan.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menjalankan simulasi.");
      setBusy(false);
    }
  };

  if (error && !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <ErrorState title="Data Pembayaran Tidak Ditemukan" message={error} onRetry={reload} />
      </div>
    );
  }

  const provider = order?.payment?.provider ?? "MIDTRANS";

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#FFF9F7]">
      {/* Header Screen 5 */}
      <header className="sticky top-0 z-20 bg-[#FFF9F7]">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4 sm:px-6 md:max-w-xl">
          <Link
            href={`/order/${tableToken}/cart`}
            aria-label="Kembali ke keranjang"
            className="flex size-10 items-center justify-center rounded-full text-[#252525] transition hover:bg-[#FDECE7]"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <h1 className="font-sans text-[17px] font-extrabold tracking-tight text-[#252525]">
            Pembayaran
          </h1>
          <button
            type="button"
            onClick={refresh}
            disabled={isValidating}
            aria-label="Segarkan status pembayaran"
            className="flex size-10 items-center justify-center rounded-full text-[#252525] transition hover:bg-[#FDECE7]"
          >
            <RefreshCw className={isValidating ? "size-4 animate-spin" : "size-4"} />
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-xl flex-1 px-4 pt-3 pb-32 sm:px-6 md:max-w-xl">
        {isLoading || !order ? (
          <div className="grid gap-4">
            <Skeleton className="h-52 w-full rounded-3xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </div>
        ) : (
          <div className="grid gap-4">
            {/* Centerpiece visual & judul (Screen 5) */}
            <section className="text-center">
              <PaymentPhoneCenterpiece
                mode={
                  provider === "CASH"
                    ? "CASH"
                    : provider === "SIMULATION"
                      ? "SIMULATION"
                      : "MIDTRANS"
                }
              />

              {provider === "SIMULATION" && order.payment?.isSimulated && (
                <div className="mt-2">
                  <Badge variant="warning">MODE SIMULASI DEVELOPMENT (BUKAN QRIS ASLI)</Badge>
                </div>
              )}

              <h2 className="mt-3 font-sans text-[19px] leading-snug font-extrabold text-[#252525]">
                {provider === "CASH"
                  ? "Bayar Tunai di Meja Kasir"
                  : provider === "SIMULATION"
                    ? "Simulasi Pembayaran QRIS"
                    : "Scan QR Code untuk melakukan pembayaran"}
              </h2>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[#777777]">
                {provider === "CASH"
                  ? "Tunjukkan nomor pesanan di bawah ke kasir. Halaman akan otomatis beralih setelah dikonfirmasi."
                  : provider === "SIMULATION"
                    ? "Kredensial Midtrans Sandbox belum diatur. Uji verifikasi pembayaran lewat tombol di bawah."
                    : "Pembayaran akan diverifikasi secara otomatis setelah transaksi melalui Midtrans Snap selesai."}
              </p>

              {/* Aksi resmi sesuai provider */}
              {provider === "MIDTRANS" && (
                <div className="mt-4 grid gap-2">
                  <Button
                    size="lg"
                    className="h-12 w-full rounded-full bg-[#C91F28] font-bold text-white shadow-[0_6px_18px_rgba(201,31,40,0.28)] hover:bg-[#B01921]"
                    loading={busy}
                    onClick={handleOpenMidtrans}
                  >
                    <span>Buka QRIS Midtrans</span>
                    <ExternalLink className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="default"
                    className="h-10 w-full rounded-full border-[#EFE0DA] bg-white font-semibold"
                    disabled={busy}
                    onClick={handleCheckStatus}
                  >
                    <RefreshCw className="size-3.5" />
                    Periksa Status Pembayaran
                  </Button>
                </div>
              )}

              {provider === "SIMULATION" && order.payment?.isSimulated && (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <Button
                    variant="success"
                    size="lg"
                    className="h-11 rounded-full font-bold"
                    loading={busy}
                    onClick={() => handleSimulate("PAID")}
                  >
                    <Check className="size-4" />
                    Simulasikan Lunas
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="h-11 rounded-full border-[#EFE0DA] bg-white text-[#C91F28]"
                    disabled={busy}
                    onClick={() => handleSimulate("CANCELLED")}
                  >
                    Batalkan Pesanan
                  </Button>
                </div>
              )}

              {provider === "CASH" && (
                <div className="mt-3.5 inline-flex items-center gap-3 rounded-2xl border border-[#F5D8CF] bg-[#FDECE7] px-5 py-2.5">
                  <span className="font-sans text-base font-extrabold tracking-tight text-[#C91F28]">
                    #{order.orderNumber}
                  </span>
                  <span className="text-[#E3C4BB]">|</span>
                  <span className="font-sans text-sm font-bold text-[#252525]">
                    {order.tableName}
                  </span>
                </div>
              )}
            </section>

            {/* Countdown Timer Box (Warm Blush sesuai Screen 5) */}
            {secondsLeft !== null && (
              <div className="rounded-2xl bg-[#FDECE7] px-5 py-4 text-center">
                <div className="inline-flex items-center gap-2 font-sans text-[22px] font-extrabold tabular-nums text-[#252525]">
                  <Clock className="size-5 text-[#C91F28]" />
                  <span>{formatCountdown(secondsLeft)}</span>
                </div>
                <p className="mt-0.5 text-[11.5px] text-[#7D6661]">
                  Selesaikan pembayaran dalam waktu
                  {order.payment?.expiresAt
                    ? ` (hingga ${formatDateTime(order.payment.expiresAt)} WIB)`
                    : ":"}
                </p>
              </div>
            )}

            {/* Total Pembayaran Card (White Elevated Card sesuai Screen 5) */}
            <div className="rounded-2xl border border-[#F3E4DE] bg-white p-5 text-center shadow-[0_2px_12px_rgba(120,40,30,0.06)]">
              <p className="text-xs font-semibold text-[#5E4E4B]">Total Pembayaran</p>
              <p className="tabular-nums mt-1 font-sans text-[28px] leading-tight font-extrabold text-[#C91F28]">
                {formatRupiah(order.total)}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-[11.5px] text-[#777777]">
                <span className="font-bold text-[#252525]">#{order.orderNumber}</span>
                <span>·</span>
                <span>{order.tableName}</span>
                <span>·</span>
                <span>{order.paymentMethod.name}</span>
              </div>
            </div>

            {/* Warm Blush Pill Button: Kembali ke Keranjang (Screen 5) */}
            <div className="grid gap-2">
              <Link
                href={`/order/${tableToken}/cart`}
                className="flex h-12 w-full items-center justify-center rounded-full border border-[#F3D7CE] bg-[#FDECE7] font-sans text-sm font-bold text-[#252525] transition hover:bg-[#F9DDD4]"
              >
                Kembali ke Keranjang
              </Link>

              <p className="mt-1 flex items-center justify-center gap-1.5 text-center text-[11px] text-[#8A7671]">
                <ShieldCheck className="size-3.5 text-[#C91F28]" />
                Status lunas hanya dikonfirmasi melalui validasi server resmi.
              </p>
            </div>
          </div>
        )}
      </main>

      <WaveCornerDecoration />
    </div>
  );
}
