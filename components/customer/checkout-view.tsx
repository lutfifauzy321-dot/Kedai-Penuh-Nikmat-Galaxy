"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  Banknote,
  ChevronDown,
  ChevronLeft,
  Lock,
  QrCode,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/fetcher";
import { cn, formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import type { SerializedQuote } from "@/lib/orders/pricing";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/controls";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/common";
import { MenuImage } from "@/components/shared/menu-image";
import { WaveCornerDecoration } from "./customer-chrome";

interface CheckoutViewProps {
  table: {
    id: number;
    number: string;
    name: string;
    location: string | null;
    token: string;
  };
  restaurant: {
    name: string;
    logoUrl: string | null;
    isOpen: boolean;
    closedMessage: string | null;
  };
  paymentMethods: Array<{
    code: string;
    name: string;
    description: string | null;
    provider: string;
  }>;
  paymentMode: "MIDTRANS" | "SIMULATION" | "UNCONFIGURED";
}

export function CheckoutView({
  table,
  restaurant,
  paymentMethods,
  paymentMode,
}: CheckoutViewProps) {
  const router = useRouter();
  const { items, hydrated, removeByIndex, clearCart, recordOrder } = useCart();

  const [paymentMethodCode, setPaymentMethodCode] = useState<string>(
    paymentMethods[0]?.code ?? "QRIS",
  );
  const [customerName, setCustomerName] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [quote, setQuote] = useState<SerializedQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const payloadItems = useMemo(
    () =>
      items.map((it) => ({
        menuId: it.menuId,
        variantId: it.variantId,
        addonIds: it.addons.map((a) => a.id),
        quantity: it.quantity,
        notes: it.notes,
      })),
    [items],
  );

  // Validasi dan hitung ulang seluruh harga di sisi server
  useEffect(() => {
    if (!hydrated) return;
    if (payloadItems.length === 0) {
      setQuote(null);
      return;
    }

    let active = true;
    setQuoting(true);
    setQuoteError(null);

    apiFetch<{ quote: SerializedQuote }>("/api/customer/quote", {
      method: "POST",
      json: { tableToken: table.token, items: payloadItems },
    })
      .then((res) => {
        if (active) setQuote(res.quote);
      })
      .catch((e) => {
        if (active) setQuoteError(e instanceof Error ? e.message : "Gagal menghitung harga pesanan.");
      })
      .finally(() => {
        if (active) setQuoting(false);
      });

    return () => {
      active = false;
    };
  }, [hydrated, payloadItems, table.token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant.isOpen) {
      toast.error(restaurant.closedMessage || "Restoran sedang tutup.");
      return;
    }
    if (payloadItems.length === 0) {
      toast.error("Keranjang masih kosong.");
      return;
    }
    if (!paymentMethodCode) {
      toast.error("Pilih metode pembayaran terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        orderId: string;
        orderNumber: string;
        provider: "MIDTRANS" | "SIMULATION" | "CASH";
        redirectUrl: string | null;
        paymentError: string | null;
      }>("/api/customer/orders", {
        method: "POST",
        json: {
          tableToken: table.token,
          items: payloadItems,
          paymentMethodCode,
          customerName: customerName.trim() || null,
          notes: orderNotes.trim() || null,
        },
      });

      recordOrder({ orderId: res.orderId, orderNumber: res.orderNumber });
      clearCart();

      if (res.paymentError) {
        toast.warning(res.paymentError);
      } else {
        toast.success(`Pesanan ${res.orderNumber} dibuat. Lanjutkan pembayaran.`);
      }

      // Arahkan ke halaman Pembayaran khusus (Screen 5)
      router.replace(`/order/${table.token}/payment/${res.orderId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat pesanan.");
      setSubmitting(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="mt-4 h-44 w-full rounded-2xl" />
        <Skeleton className="mt-4 h-40 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#FFF9F7]">
      {/* Header Screen 4 */}
      <header className="sticky top-0 z-20 bg-[#FFF9F7]">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4 sm:px-6 md:max-w-2xl">
          <Link
            href={`/order/${table.token}/cart`}
            aria-label="Kembali ke keranjang"
            className="flex size-10 items-center justify-center rounded-full text-[#252525] transition hover:bg-[#FDECE7]"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <h1 className="font-sans text-[17px] font-extrabold tracking-tight text-[#252525]">
            Checkout
          </h1>
          <span className="size-10" aria-hidden />
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-xl flex-1 px-4 pt-2 pb-36 sm:px-6 md:max-w-2xl">
        {items.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-[#F3E4DE] bg-white shadow-[0_2px_10px_rgba(120,40,30,0.05)]">
            <EmptyState
              icon={ShoppingBag}
              title="Keranjang kamu masih kosong"
              description="Tambahkan makanan atau minuman sebelum melakukan checkout."
              action={
                <Button asChild className="rounded-full bg-[#C91F28] px-6 hover:bg-[#B01921]">
                  <Link href={`/order/${table.token}`}>Lihat Daftar Menu</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-5">
            {/* A. Informasi Meja (Warm Blush Card sesuai Screen 4) */}
            <div className="flex items-center gap-3.5 rounded-2xl border border-[#F5D8CF] bg-[#FDECE7] px-4 py-3.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[#C91F28]">
                <Armchair className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="font-sans text-[15px] font-extrabold text-[#252525]">
                  {table.name}
                  {table.location ? ` · ${table.location}` : ""}
                </p>
                <p className="text-xs text-[#7D6661]">
                  Pastikan nomor meja sudah benar
                </p>
              </div>
            </div>

            {/* Peringatan Validasi Server bila ada item habis */}
            {quote && quote.issues.length > 0 && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-destructive">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="size-4" /> Beberapa item perlu diperbarui:
                </div>
                <ul className="mt-2 grid gap-1.5">
                  {quote.issues.map((iss) => (
                    <li key={iss.index} className="flex items-center justify-between gap-2">
                      <span>• {iss.message}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 rounded-full text-xs"
                        onClick={() => removeByIndex(iss.index)}
                      >
                        Hapus Item
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {quoteError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-destructive">
                {quoteError}
              </div>
            )}

            {/* B. Ringkasan Pesanan (flat clean list sesuai Screen 4) */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-sans text-[15px] font-extrabold text-[#252525]">
                  Ringkasan Pesanan
                </h2>
                <Link
                  href={`/order/${table.token}/cart`}
                  className="text-xs font-bold text-[#C91F28] hover:underline"
                >
                  Ubah
                </Link>
              </div>

              <div className="divide-y divide-[#F0DFD9]">
                {items.map((it, idx) => {
                  const serverLine = quote?.lines.find((l) => l.index === idx);
                  const unitWithAddons = serverLine
                    ? serverLine.unitPrice + serverLine.addonsTotal
                    : it.unitPrice + it.addons.reduce((s, a) => s + a.price, 0);
                  const lineAmount = serverLine?.lineTotal ?? unitWithAddons * it.quantity;

                  return (
                    <div key={it.key} className="flex items-start gap-3 py-3 first:pt-0">
                      <MenuImage
                        src={it.imageUrl}
                        alt={it.menuName}
                        className="size-13 shrink-0 rounded-xl bg-[#FFF1EC]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-sans text-[13.5px] leading-snug font-bold text-[#252525]">
                          {it.menuName}
                          {it.variantName ? ` (${it.variantName})` : ""}
                        </p>
                        {it.addons.length > 0 && (
                          <p className="text-[11.5px] text-[#777777]">
                            + {it.addons.map((a) => a.name).join(", ")}
                          </p>
                        )}
                        {it.notes && (
                          <p className="text-[11.5px] italic text-[#777777]">
                            &ldquo;{it.notes}&rdquo;
                          </p>
                        )}
                        <p className="tabular-nums mt-0.5 text-xs text-[#8A7671]">
                          {it.quantity} × {formatRupiah(unitWithAddons)}
                        </p>
                      </div>
                      <span className="tabular-nums shrink-0 font-sans text-[13.5px] font-bold text-[#252525]">
                        {formatRupiah(lineAmount)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* C. Rincian Pembayaran Server-Side (Screen 4) */}
              <div className="mt-3 border-t border-[#EFE0DA] pt-3.5 text-[13.5px]">
                {quoting && !quote ? (
                  <div className="grid gap-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-6 w-full" />
                  </div>
                ) : quote ? (
                  <div className="grid gap-1.5">
                    <div className="flex justify-between text-[#5E4E4B]">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-semibold text-[#252525]">
                        {formatRupiah(quote.subtotal)}
                      </span>
                    </div>
                    {quote.serviceChargeAmount > 0 && (
                      <div className="flex justify-between text-[#5E4E4B]">
                        <span>
                          {quote.serviceChargeType === "FIXED" || quote.serviceChargePercent <= 0
                            ? "Service Charge"
                            : `Service Charge (${quote.serviceChargePercent}%)`}
                        </span>
                        <span className="tabular-nums font-semibold text-[#252525]">
                          {formatRupiah(quote.serviceChargeAmount)}
                        </span>
                      </div>
                    )}
                    {quote.taxAmount > 0 && (
                      <div className="flex justify-between text-[#5E4E4B]">
                        <span>
                          {quote.taxType === "FIXED" || quote.taxPercent <= 0
                            ? "Pajak"
                            : `Pajak (${quote.taxPercent}%)`}
                        </span>
                        <span className="tabular-nums font-semibold text-[#252525]">
                          {formatRupiah(quote.taxAmount)}
                        </span>
                      </div>
                    )}
                    <div className="mt-2 flex items-baseline justify-between border-t border-[#EFE0DA] pt-2.5">
                      <span className="text-[15px] font-extrabold text-[#252525]">
                        Total Pembayaran
                      </span>
                      <span className="tabular-nums font-sans text-[19px] font-extrabold text-[#C91F28]">
                        {formatRupiah(quote.total)}
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] text-[#8A7671]">
                      <Lock className="size-3 text-[#C91F28]" />
                      Harga dihitung dan divalidasi di server
                    </p>
                  </div>
                ) : null}
              </div>
            </section>

            {/* D. Metode Pembayaran (Single clean white card dengan divider sesuai Screen 4) */}
            <section>
              <h2 className="mb-2.5 font-sans text-[15px] font-extrabold text-[#252525]">
                Metode Pembayaran
              </h2>

              {paymentMethods.length === 0 ? (
                <p className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-destructive">
                  Belum ada metode pembayaran yang aktif. Silakan hubungi kasir.
                </p>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[#F3E4DE] bg-white shadow-[0_2px_10px_rgba(120,40,30,0.05)]">
                  <RadioGroup
                    value={paymentMethodCode}
                    onValueChange={setPaymentMethodCode}
                    className="divide-y divide-[#F3E4DE] gap-0"
                  >
                    {paymentMethods.map((pm) => {
                      const isQris = pm.provider !== "CASH";
                      const disabledQris = isQris && paymentMode === "UNCONFIGURED";
                      const selected = paymentMethodCode === pm.code;

                      return (
                        <label
                          key={pm.code}
                          className={cn(
                            "flex cursor-pointer items-center gap-3 px-4 py-3.5 transition",
                            disabledQris
                              ? "cursor-not-allowed opacity-50"
                              : selected
                                ? "bg-[#FFF8F5]"
                                : "hover:bg-[#FFFBF9]",
                          )}
                        >
                          <RadioGroupItem value={pm.code} disabled={disabledQris} />
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF1EC] text-[#252525]">
                            {isQris ? (
                              <QrCode className="size-4 text-[#252525]" />
                            ) : (
                              <Banknote className="size-4 text-[#16A34A]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-sans text-[13.5px] font-bold text-[#252525]">
                                {isQris ? "QRIS (Midtrans)" : pm.name}
                              </span>
                              {isQris && (
                                <span className="shrink-0 rounded-full bg-[#C91F28] px-2.5 py-0.5 text-[10px] font-bold text-white">
                                  Recommended
                                </span>
                              )}
                            </div>
                            {isQris && paymentMode === "SIMULATION" && (
                              <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                                Mode Simulasi Development aktif
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </RadioGroup>
                </div>
              )}
            </section>

            {/* Informasi Tambahan Pemesan (ringkas dan bisa dibuka bila diperlukan) */}
            <section className="overflow-hidden rounded-2xl border border-[#F3E4DE] bg-white shadow-[0_1px_6px_rgba(120,40,30,0.04)]">
              <button
                type="button"
                onClick={() => setNotesOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
              >
                <span className="font-sans text-[13.5px] font-bold text-[#252525]">
                  Nama & Catatan Pemesan{" "}
                  <span className="font-normal text-[#8A7671]">(Opsional)</span>
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 text-[#8A7671] transition-transform",
                    notesOpen && "rotate-180",
                  )}
                />
              </button>
              {notesOpen && (
                <div className="grid gap-3 border-t border-[#F3E4DE] px-4 py-3.5">
                  <Field label="Nama Pemesan" htmlFor="cust-name">
                    <Input
                      id="cust-name"
                      maxLength={100}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: Kak Raka"
                      className="h-10 rounded-xl bg-[#FFF9F7]"
                    />
                  </Field>
                  <Field label="Catatan Umum Pesanan" htmlFor="order-notes">
                    <Textarea
                      id="order-notes"
                      rows={2}
                      maxLength={500}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Contoh: Sediakan sendok dan tisu tambahan..."
                      className="rounded-xl bg-[#FFF9F7]"
                    />
                  </Field>
                </div>
              )}
            </section>

            {/* E. Tombol Bayar Sekarang (Sticky Bottom sesuai Screen 4) */}
            <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#F0DFD9] bg-[#FFF9F7]">
              <div className="mx-auto max-w-xl px-4 pt-3 sm:px-6 md:max-w-2xl">
                <Button
                  type="submit"
                  size="lg"
                  className="h-12 w-full rounded-full bg-[#C91F28] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(201,31,40,0.28)] hover:bg-[#B01921]"
                  loading={submitting}
                  disabled={
                    !restaurant.isOpen ||
                    quoting ||
                    !quote ||
                    quote.issues.length > 0 ||
                    paymentMethods.length === 0
                  }
                >
                  <span>Bayar Sekarang</span>
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </div>
          </form>
        )}
      </main>

      <WaveCornerDecoration />
    </div>
  );
}
