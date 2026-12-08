"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Lock,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/fetcher";
import { formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import type { SerializedQuote } from "@/lib/orders/pricing";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/controls";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, Wordmark } from "@/components/shared/common";
import { MenuImage } from "@/components/shared/menu-image";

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
  const { items, hydrated, updateQuantity, removeItem, removeByIndex, clearCart, recordOrder } =
    useCart();

  const [paymentMethodCode, setPaymentMethodCode] = useState<string>(
    paymentMethods[0]?.code ?? "QRIS",
  );
  const [customerName, setCustomerName] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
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

  // Hitung ulang harga resmi di server setiap isi keranjang berubah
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

      if (res.provider === "MIDTRANS" && res.redirectUrl) {
        toast.success(`Pesanan ${res.orderNumber} dibuat. Mengarahkan ke pembayaran Midtrans...`);
        window.location.href = res.redirectUrl;
        return;
      }

      if (res.paymentError) {
        toast.warning(res.paymentError);
      } else {
        toast.success(`Pesanan ${res.orderNumber} berhasil dibuat!`);
      }
      router.replace(`/order/${table.token}/tracking/${res.orderId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat pesanan.");
      setSubmitting(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="mt-4 h-48 w-full" />
        <Skeleton className="mt-4 h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background pb-32">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href={`/order/${table.token}`}>
              <ArrowLeft /> Kembali ke Menu
            </Link>
          </Button>
          <Badge variant="default" className="px-3 py-1">
            {table.name}
          </Badge>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pt-5">
        {items.length === 0 ? (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={ShoppingBag}
                title="Keranjang Anda kosong"
                description="Pilih makanan atau minuman terlebih dahulu sebelum melanjutkan ke pembayaran."
                action={
                  <Button asChild>
                    <Link href={`/order/${table.token}`}>Lihat Daftar Menu</Link>
                  </Button>
                }
              />
            </CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-4">
            {/* Info Meja & Brand */}
            <Card>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <Wordmark compact logoUrl={restaurant.logoUrl} />
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Dine-in di</p>
                  <p className="text-base font-extrabold text-brand">{table.name}</p>
                </div>
              </CardContent>
            </Card>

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
                        className="h-7 text-xs"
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

            {/* Data Pemesan */}
            <Card>
              <CardContent className="grid gap-3.5 p-4">
                <h2 className="text-sm font-extrabold">Informasi Pemesan</h2>
                <Field label="Nama Pemesan (Opsional)" htmlFor="cust-name">
                  <Input
                    id="cust-name"
                    maxLength={100}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Kak Raka"
                  />
                </Field>
                <Field label="Catatan Pesanan (Opsional)" htmlFor="order-notes">
                  <Textarea
                    id="order-notes"
                    rows={2}
                    maxLength={500}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Contoh: Tolong sediakan sendok tambahan..."
                  />
                </Field>
              </CardContent>
            </Card>

            {/* Ringkasan Item */}
            <Card>
              <CardContent className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">Ringkasan Pesanan</h2>
                  <Link
                    href={`/order/${table.token}`}
                    className="text-xs font-bold text-brand hover:underline"
                  >
                    + Tambah Menu Lain
                  </Link>
                </div>

                <div className="divide-y">
                  {items.map((it, idx) => {
                    const serverLine = quote?.lines.find((l) => l.index === idx);
                    const lineAmount =
                      serverLine?.lineTotal ??
                      (it.unitPrice + it.addons.reduce((s, a) => s + a.price, 0)) * it.quantity;

                    return (
                      <div key={it.key} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                        <MenuImage
                          src={it.imageUrl}
                          alt={it.menuName}
                          className="size-14 shrink-0 rounded-xl border"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold">{it.menuName}</h3>
                            <button
                              type="button"
                              onClick={() => removeItem(it.key)}
                              className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-destructive"
                              aria-label="Hapus item"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                          {it.variantName && (
                            <p className="text-xs font-semibold text-brand">{it.variantName}</p>
                          )}
                          {it.addons.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                              + {it.addons.map((a) => a.name).join(", ")}
                            </p>
                          )}
                          {it.notes && (
                            <p className="text-xs italic text-muted-foreground">
                              &ldquo;{it.notes}&rdquo;
                            </p>
                          )}

                          <div className="mt-2 flex items-center justify-between">
                            <span className="tabular text-sm font-extrabold">
                              {formatRupiah(lineAmount)}
                            </span>
                            <div className="flex items-center rounded-lg border bg-background p-0.5">
                              <button
                                type="button"
                                onClick={() => updateQuantity(it.key, it.quantity - 1)}
                                className="flex size-7 items-center justify-center rounded-md hover:bg-card"
                              >
                                <Minus className="size-3.5" />
                              </button>
                              <span className="tabular w-7 text-center text-xs font-extrabold">
                                {it.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(it.key, it.quantity + 1)}
                                className="flex size-7 items-center justify-center rounded-md hover:bg-card"
                              >
                                <Plus className="size-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Pilihan Metode Pembayaran */}
            <Card>
              <CardContent className="p-4">
                <h2 className="mb-3 text-sm font-extrabold">Metode Pembayaran</h2>

                {paymentMethods.length === 0 ? (
                  <p className="text-xs text-destructive">
                    Belum ada metode pembayaran yang aktif. Silakan hubungi kasir.
                  </p>
                ) : (
                  <RadioGroup
                    value={paymentMethodCode}
                    onValueChange={setPaymentMethodCode}
                    className="grid gap-2.5"
                  >
                    {paymentMethods.map((pm) => {
                      const isQris = pm.provider !== "CASH";
                      const disabledQris = isQris && paymentMode === "UNCONFIGURED";
                      const selected = paymentMethodCode === pm.code;

                      return (
                        <label
                          key={pm.code}
                          className={`flex items-start gap-3 rounded-2xl border p-3.5 transition ${
                            disabledQris
                              ? "cursor-not-allowed opacity-50"
                              : selected
                                ? "border-brand bg-brand-tint/30 ring-1 ring-brand"
                                : "bg-card hover:border-foreground/30"
                          }`}
                        >
                          <RadioGroupItem
                            value={pm.code}
                            disabled={disabledQris}
                            className="mt-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {isQris ? (
                                <QrCode className="size-4 text-brand" />
                              ) : (
                                <Banknote className="size-4 text-success" />
                              )}
                              <span className="text-sm font-bold">{pm.name}</span>
                              {isQris && paymentMode === "SIMULATION" && (
                                <Badge variant="warning" className="text-[10px]">
                                  Mode Simulasi Dev
                                </Badge>
                              )}
                            </div>
                            {pm.description && (
                              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                {pm.description}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </RadioGroup>
                )}
              </CardContent>
            </Card>

            {/* Rincian Biaya Server */}
            <Card>
              <CardContent className="grid gap-2 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">Rincian Pembayaran</h2>
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Lock className="size-3" /> Tervalidasi Server
                  </span>
                </div>

                {quoting && !quote ? (
                  <div className="grid gap-2 pt-2">
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-7 w-full" />
                  </div>
                ) : quote ? (
                  <>
                    <div className="mt-1 flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="tabular font-medium">{formatRupiah(quote.subtotal)}</span>
                    </div>
                    {quote.serviceChargeAmount > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Service Charge ({quote.serviceChargePercent}%)</span>
                        <span className="tabular font-medium">
                          {formatRupiah(quote.serviceChargeAmount)}
                        </span>
                      </div>
                    )}
                    {quote.taxAmount > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Pajak ({quote.taxPercent}%)</span>
                        <span className="tabular font-medium">{formatRupiah(quote.taxAmount)}</span>
                      </div>
                    )}
                    <div className="mt-1 flex justify-between border-t pt-2.5 text-base font-extrabold">
                      <span>Total Pembayaran</span>
                      <span className="tabular text-lg text-brand">
                        {formatRupiah(quote.total)}
                      </span>
                    </div>
                  </>
                ) : null}
              </CardContent>
            </Card>

            {/* Sticky Bottom Submit */}
            <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur-md">
              <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 pt-3">
                <div>
                  <p className="text-xs text-muted-foreground">Total Tagihan</p>
                  <p className="tabular text-lg font-extrabold text-brand">
                    {quote ? formatRupiah(quote.total) : "..."}
                  </p>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="px-7"
                  loading={submitting}
                  disabled={
                    !restaurant.isOpen ||
                    quoting ||
                    !quote ||
                    quote.issues.length > 0 ||
                    paymentMethods.length === 0
                  }
                >
                  Buat Pesanan & Bayar
                </Button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
