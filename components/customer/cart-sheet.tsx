"use client";

import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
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
  taxPercent,
  serviceChargePercent,
  restaurantOpen,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableName: string;
  taxPercent: number;
  serviceChargePercent: number;
  restaurantOpen: boolean;
}) {
  const { tableToken, items, totalItems, estimatedSubtotal, updateQuantity, removeItem, clearCart } =
    useCart();

  const estimatedService = Math.round((estimatedSubtotal * serviceChargePercent) / 100);
  const estimatedTax = Math.round(((estimatedSubtotal + estimatedService) * taxPercent) / 100);
  const estimatedTotal = estimatedSubtotal + estimatedService + estimatedTax;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[90dvh] max-w-lg flex-col p-0 sm:bottom-6 sm:rounded-3xl sm:border"
      >
        <div className="flex items-center justify-between border-b px-5 py-4 pr-12">
          <div>
            <DialogTitle className="text-lg font-extrabold">Keranjang Pesanan</DialogTitle>
            <p className="text-xs text-muted-foreground">
              {tableName} · {totalItems} item dipilih
            </p>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-semibold text-destructive hover:underline"
            >
              Kosongkan
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Keranjang masih kosong"
            description="Pilih makanan atau minuman favorit Anda dari daftar menu."
            action={
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Lihat Menu
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex-1 divide-y overflow-y-auto px-5">
              {items.map((it) => {
                const addonSum = it.addons.reduce((s, a) => s + a.price, 0);
                const lineTotal = (it.unitPrice + addonSum) * it.quantity;
                return (
                  <div key={it.key} className="flex gap-3 py-4">
                    <MenuImage
                      src={it.imageUrl}
                      alt={it.menuName}
                      className="size-16 shrink-0 rounded-xl border"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm leading-snug font-bold">{it.menuName}</h4>
                        <button
                          type="button"
                          onClick={() => removeItem(it.key)}
                          className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-destructive"
                          aria-label={`Hapus ${it.menuName}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>

                      {it.variantName && (
                        <p className="text-xs font-medium text-brand">{it.variantName}</p>
                      )}
                      {it.addons.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          + {it.addons.map((a) => a.name).join(", ")}
                        </p>
                      )}
                      {it.notes && (
                        <p className="mt-0.5 text-xs italic text-muted-foreground">
                          &ldquo;{it.notes}&rdquo;
                        </p>
                      )}

                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="tabular text-sm font-extrabold">
                          {formatRupiah(lineTotal)}
                        </span>
                        <div className="flex items-center rounded-lg border bg-background p-0.5">
                          <button
                            type="button"
                            onClick={() => updateQuantity(it.key, it.quantity - 1)}
                            className="flex size-7 items-center justify-center rounded-md hover:bg-card"
                            aria-label="Kurangi"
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
                            aria-label="Tambah"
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

            {/* Ringkasan & Tombol Checkout */}
            <div className="pb-safe border-t bg-background/80 px-5 pt-4">
              <div className="mb-3 grid gap-1 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="tabular font-medium">{formatRupiah(estimatedSubtotal)}</span>
                </div>
                {estimatedService > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Service Charge ({serviceChargePercent}%)</span>
                    <span className="tabular font-medium">{formatRupiah(estimatedService)}</span>
                  </div>
                )}
                {estimatedTax > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Pajak ({taxPercent}%)</span>
                    <span className="tabular font-medium">{formatRupiah(estimatedTax)}</span>
                  </div>
                )}
                <div className="mt-1 flex justify-between border-t pt-2 text-base font-extrabold text-foreground">
                  <span>Estimasi Total</span>
                  <span className="tabular text-brand">{formatRupiah(estimatedTotal)}</span>
                </div>
              </div>

              {restaurantOpen ? (
                <Button size="lg" className="w-full justify-between" asChild>
                  <Link
                    href={`/order/${tableToken}/checkout`}
                    onClick={() => onOpenChange(false)}
                  >
                    <span>Lanjut ke Checkout</span>
                    <span className="inline-flex items-center gap-1 font-extrabold">
                      {formatRupiah(estimatedTotal)} <ArrowRight className="size-4" />
                    </span>
                  </Link>
                </Button>
              ) : (
                <Button size="lg" className="w-full" disabled>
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
