"use client";

import Link from "next/link";
import { ArrowRight, CreditCard, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTitle, SheetContent } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/common";
import { MenuImage } from "@/components/shared/menu-image";

export function CartSheet({
  open,
  onOpenChange,
  tableName,
  taxType = "PERCENT",
  taxPercent,
  taxFixedAmount = 0,
  serviceChargeType = "PERCENT",
  serviceChargePercent,
  serviceChargeFixedAmount = 0,
  restaurantOpen,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableName: string;
  taxType?: "PERCENT" | "FIXED";
  taxPercent: number;
  taxFixedAmount?: number;
  serviceChargeType?: "PERCENT" | "FIXED";
  serviceChargePercent: number;
  serviceChargeFixedAmount?: number;
  restaurantOpen: boolean;
}) {
  const { tableToken, items, totalItems, estimatedSubtotal, updateQuantity, removeItem, clearCart } =
    useCart();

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[90dvh] max-w-lg flex-col bg-[#FFF9F7] p-0 sm:bottom-6 sm:rounded-3xl sm:border sm:border-[#F3E4DE]"
      >
        <div className="flex items-center justify-between border-b border-[#F0DFD9] bg-[#FFF9F7] px-5 py-4 pr-14">
          <div>
            <DialogTitle className="font-sans text-lg font-extrabold text-[#252525]">
              Keranjang
            </DialogTitle>
            <p className="text-xs text-[#777777]">
              {tableName} · {totalItems} item dipilih
            </p>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              aria-label="Kosongkan keranjang"
              className="flex size-9 items-center justify-center rounded-full bg-[#FDECE7] text-[#C91F28] transition hover:bg-[#C91F28] hover:text-white"
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Keranjang masih kosong"
            description="Pilih makanan atau minuman favorit kamu dari daftar menu."
            action={
              <Button
                variant="outline"
                className="rounded-full border-[#EFE0DA]"
                onClick={() => onOpenChange(false)}
              >
                Lihat Menu
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto bg-[#FFF9F7] p-4">
              {items.map((it) => {
                const addonSum = it.addons.reduce((s, a) => s + a.price, 0);
                const lineTotal = (it.unitPrice + addonSum) * it.quantity;
                return (
                  <div
                    key={it.key}
                    className="flex gap-3 rounded-2xl border border-[#F3E4DE] bg-white p-3 shadow-[0_2px_8px_rgba(120,40,30,0.05)]"
                  >
                    <MenuImage
                      src={it.imageUrl}
                      alt={it.menuName}
                      className="size-16 shrink-0 rounded-xl bg-[#FFF1EC]"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="font-sans text-[13.5px] leading-snug font-bold text-[#252525]">
                        {it.menuName}
                        {it.variantName ? ` (${it.variantName})` : ""}
                      </h4>
                      {it.addons.length > 0 && (
                        <p className="text-[11.5px] text-[#777777]">
                          + {it.addons.map((a) => a.name).join(", ")}
                        </p>
                      )}
                      {it.notes && (
                        <p className="mt-0.5 text-[11.5px] italic text-[#777777]">
                          &ldquo;{it.notes}&rdquo;
                        </p>
                      )}
                      <p className="tabular-nums mt-0.5 font-sans text-sm font-extrabold text-[#C91F28]">
                        {formatRupiah(lineTotal)}
                      </p>

                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center gap-2 rounded-full border border-[#EFE0DA] bg-[#FAF5F3] px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() => updateQuantity(it.key, it.quantity - 1)}
                            className="flex size-6 items-center justify-center rounded-full bg-white text-[#252525] shadow-xs"
                            aria-label="Kurangi"
                          >
                            <Minus className="size-3" />
                          </button>
                          <span className="tabular-nums min-w-4 text-center text-xs font-bold">
                            {it.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(it.key, it.quantity + 1)}
                            className="flex size-6 items-center justify-center rounded-full bg-white text-[#252525] shadow-xs"
                            aria-label="Tambah"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(it.key)}
                          className="flex size-7 items-center justify-center rounded-full text-[#8B7A76] hover:bg-[#FDECE7] hover:text-[#C91F28]"
                          aria-label={`Hapus ${it.menuName}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pb-safe border-t border-[#F0DFD9] bg-white px-5 pt-3.5">
              <div className="mb-3 grid gap-1 text-xs">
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
                <div className="mt-1 flex items-baseline justify-between border-t border-[#EFE0DA] pt-2 text-base font-extrabold text-[#252525]">
                  <span>Total</span>
                  <span className="tabular-nums text-xl text-[#C91F28]">
                    {formatRupiah(estimatedTotal)}
                  </span>
                </div>
              </div>

              {restaurantOpen ? (
                <Button
                  size="lg"
                  className="h-12 w-full rounded-full bg-[#C91F28] font-bold text-white shadow-[0_4px_14px_rgba(201,31,40,0.28)] hover:bg-[#B01921]"
                  asChild
                >
                  <Link
                    href={`/order/${tableToken}/checkout`}
                    onClick={() => onOpenChange(false)}
                  >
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
          </>
        )}
      </SheetContent>
    </Dialog>
  );
}
