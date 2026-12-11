"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CreditCard, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/common";
import { MenuImage } from "@/components/shared/menu-image";
import { WaveCornerDecoration } from "./customer-chrome";

export function CartView({
  tableName,
  taxType = "PERCENT",
  taxPercent,
  taxFixedAmount = 0,
  serviceChargeType = "PERCENT",
  serviceChargePercent,
  serviceChargeFixedAmount = 0,
  restaurantOpen,
}: {
  tableName: string;
  taxType?: "PERCENT" | "FIXED";
  taxPercent: number;
  taxFixedAmount?: number;
  serviceChargeType?: "PERCENT" | "FIXED";
  serviceChargePercent: number;
  serviceChargeFixedAmount?: number;
  restaurantOpen: boolean;
}) {
  const {
    tableToken,
    items,
    hydrated,
    totalItems,
    estimatedSubtotal,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const estimatedService =
    serviceChargeType === "FIXED"
      ? estimatedSubtotal > 0
        ? Math.round(serviceChargeFixedAmount)
        : 0
      : Math.round((estimatedSubtotal * serviceChargePercent) / 100);
  const estimatedTax =
    taxType === "FIXED"
      ? estimatedSubtotal > 0
        ? Math.round(taxFixedAmount)
        : 0
      : Math.round(((estimatedSubtotal + estimatedService) * taxPercent) / 100);
  const estimatedTotal = estimatedSubtotal + estimatedService + estimatedTax;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#FFF9F7]">
      {/* Header Screen 3 */}
      <header className="sticky top-0 z-20 bg-[#FFF9F7]">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4 sm:px-6 md:max-w-2xl">
          <Link
            href={`/order/${tableToken}`}
            aria-label="Kembali ke menu"
            className="flex size-10 items-center justify-center rounded-full text-[#252525] transition hover:bg-[#FDECE7]"
          >
            <ArrowLeft className="size-5" />
          </Link>

          <h1 className="font-sans text-[17px] font-extrabold tracking-tight text-[#252525]">
            Keranjang
          </h1>

          {items.length > 0 ? (
            <button
              type="button"
              onClick={clearCart}
              aria-label="Kosongkan keranjang"
              className="flex size-9 items-center justify-center rounded-full bg-[#FDECE7] text-[#C91F28] transition hover:bg-[#C91F28] hover:text-white"
            >
              <Trash2 className="size-4" />
            </button>
          ) : (
            <span className="size-9" aria-hidden />
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-xl flex-1 px-4 pt-2 pb-64 sm:px-6 md:max-w-2xl">
        {!hydrated ? (
          <div className="grid gap-3">
            <div className="h-28 animate-pulse rounded-2xl bg-white" />
            <div className="h-28 animate-pulse rounded-2xl bg-white" />
          </div>
        ) : items.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-[#F3E4DE] bg-white shadow-[0_2px_10px_rgba(120,40,30,0.05)]">
            <EmptyState
              icon={ShoppingBag}
              title="Keranjang masih kosong"
              description={`Tambahkan makanan atau minuman untuk ${tableName} terlebih dahulu.`}
              action={
                <Button asChild className="rounded-full bg-[#C91F28] px-6 hover:bg-[#B01921]">
                  <Link href={`/order/${tableToken}`}>Lihat Daftar Menu</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid gap-3">
            {items.map((it) => {
              const addonSum = it.addons.reduce((s, a) => s + a.price, 0);
              const lineTotal = (it.unitPrice + addonSum) * it.quantity;

              return (
                <div
                  key={it.key}
                  className="flex gap-3.5 rounded-2xl border border-[#F3E4DE] bg-white p-3 shadow-[0_2px_10px_rgba(120,40,30,0.06)]"
                >
                  <MenuImage
                    src={it.imageUrl}
                    alt={it.menuName}
                    className="size-20 shrink-0 rounded-xl bg-[#FFF1EC]"
                  />

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <h2 className="font-sans text-[14px] leading-snug font-bold text-[#252525]">
                        {it.menuName}
                        {it.variantName ? ` (${it.variantName})` : ""}
                      </h2>

                      {it.addons.length > 0 && (
                        <p className="mt-0.5 text-[11.5px] text-[#777777]">
                          + {it.addons.map((a) => a.name).join(", ")}
                        </p>
                      )}
                      {it.notes && (
                        <p className="mt-0.5 text-[11.5px] italic text-[#777777]">
                          &ldquo;{it.notes}&rdquo;
                        </p>
                      )}

                      <p className="tabular-nums mt-1 font-sans text-[14.5px] font-extrabold text-[#C91F28]">
                        {formatRupiah(lineTotal)}
                      </p>
                    </div>

                    {/* Baris Stepper Kiri + Tombol Hapus Kanan (sesuai Screen 3) */}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2.5 rounded-full border border-[#EFE0DA] bg-[#FAF5F3] px-1.5 py-0.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(it.key, it.quantity - 1)}
                          aria-label="Kurangi jumlah"
                          className="flex size-6 items-center justify-center rounded-full bg-white text-[#252525] shadow-xs transition hover:text-[#C91F28]"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="tabular-nums min-w-4 text-center text-xs font-bold text-[#252525]">
                          {it.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(it.key, it.quantity + 1)}
                          aria-label="Tambah jumlah"
                          className="flex size-6 items-center justify-center rounded-full bg-white text-[#252525] shadow-xs transition hover:text-[#C91F28]"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(it.key)}
                        aria-label={`Hapus ${it.menuName}`}
                        className="flex size-8 items-center justify-center rounded-full text-[#8B7A76] transition hover:bg-[#FDECE7] hover:text-[#C91F28]"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="pt-1 text-center">
              <Link
                href={`/order/${tableToken}`}
                className="inline-flex text-xs font-semibold text-[#C91F28] hover:underline"
              >
                + Tambah menu lainnya ({tableName} · {totalItems} item)
              </Link>
            </div>
          </div>
        )}
      </main>

      <WaveCornerDecoration />

      {/* Bottom Summary & Checkout CTA (Screen 3) */}
      {items.length > 0 && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#F0DFD9] bg-[#FFF9F7]">
          <div className="mx-auto max-w-xl px-4 pt-3.5 sm:px-6 md:max-w-2xl">
            <div className="mb-3.5 grid gap-1.5 text-[13.5px]">
              <div className="flex justify-between text-[#5E4E4B]">
                <span>Subtotal</span>
                <span className="tabular-nums font-semibold text-[#252525]">
                  {formatRupiah(estimatedSubtotal)}
                </span>
              </div>
              {estimatedService > 0 && (
                <div className="flex justify-between text-[#5E4E4B]">
                  <span>
                    {serviceChargeType === "FIXED"
                      ? "Service Charge"
                      : `Service Charge (${serviceChargePercent}%)`}
                  </span>
                  <span className="tabular-nums font-semibold text-[#252525]">
                    {formatRupiah(estimatedService)}
                  </span>
                </div>
              )}
              {estimatedTax > 0 && (
                <div className="flex justify-between text-[#5E4E4B]">
                  <span>{taxType === "FIXED" ? "Pajak" : `Pajak (${taxPercent}%)`}</span>
                  <span className="tabular-nums font-semibold text-[#252525]">
                    {formatRupiah(estimatedTax)}
                  </span>
                </div>
              )}
              <div className="mt-1 flex items-baseline justify-between border-t border-[#EFE0DA] pt-2.5">
                <span className="text-[16px] font-extrabold text-[#252525]">Total</span>
                <span className="tabular-nums font-sans text-[22px] font-extrabold text-[#C91F28]">
                  {formatRupiah(estimatedTotal)}
                </span>
              </div>
            </div>

            {restaurantOpen ? (
              <Button
                size="lg"
                className="h-12 w-full rounded-full bg-[#C91F28] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(201,31,40,0.28)] hover:bg-[#B01921]"
                asChild
              >
                <Link href={`/order/${tableToken}/checkout`}>
                  <CreditCard className="size-4" />
                  <span>Checkout</span>
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            ) : (
              <Button size="lg" className="h-12 w-full rounded-full" disabled>
                Restoran Sedang Tutup
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
