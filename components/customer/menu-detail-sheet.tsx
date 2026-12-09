"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  Minus,
  PencilLine,
  Plus,
  ShoppingCart,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { cn, formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import type { CustomerMenuDTO } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/controls";
import { Dialog, DialogTitle, SheetContent } from "@/components/ui/dialog";
import { MenuImage } from "@/components/shared/menu-image";

export function MenuDetailConfigurator({
  menu,
  restaurantOpen,
  backHref,
  onClose,
  onAdded,
}: {
  menu: CustomerMenuDTO;
  restaurantOpen: boolean;
  backHref?: string;
  onClose?: () => void;
  onAdded?: () => void;
}) {
  const { addItem, countForMenu } = useCart();
  const maxOrderQty =
    menu.stock !== null ? Math.max(1, Math.min(50, menu.stock - countForMenu(menu.id))) : 50;

  const initialVariantId = useMemo(() => {
    const def = menu.variants.find((v) => v.isDefault && v.isAvailable);
    if (def) return def.id;
    const firstAvail = menu.variants.find((v) => v.isAvailable);
    return firstAvail?.id ?? null;
  }, [menu]);

  const [variantId, setVariantId] = useState<number | null>(initialVariantId);
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setVariantId(initialVariantId);
    setSelectedAddonIds([]);
    setNotes("");
    setQuantity(1);
  }, [menu.id, initialVariantId]);

  const selectedVariant = menu.variants.find((v) => v.id === variantId) ?? null;
  const selectedAddons = menu.addons.filter(
    (a) => selectedAddonIds.includes(a.id) && a.isAvailable,
  );

  const unitPrice = Math.max(0, menu.price + (selectedVariant?.priceAdjustment ?? 0));
  const addonsSum = selectedAddons.reduce((s, a) => s + a.price, 0);
  const totalPrice = (unitPrice + addonsSum) * quantity;

  const toggleAddon = (id: number) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const canOrder =
    restaurantOpen &&
    menu.isAvailable &&
    (menu.stock === null || menu.stock - countForMenu(menu.id) > 0) &&
    (menu.variants.length === 0 || (selectedVariant !== null && selectedVariant.isAvailable));

  const handleAdd = () => {
    if (!canOrder) {
      if (menu.variants.length > 0 && !selectedVariant) {
        toast.error("Pilih salah satu varian terlebih dahulu.");
      }
      return;
    }
    addItem({
      menuId: menu.id,
      menuName: menu.name,
      imageUrl: menu.imageUrl,
      variantId: selectedVariant?.id ?? null,
      variantName: selectedVariant?.name ?? null,
      addons: selectedAddons.map((a) => ({ id: a.id, name: a.name, price: a.price })),
      unitPrice,
      quantity,
      notes: notes.trim() || null,
    });
    toast.success(`${quantity}x ${menu.name} ditambahkan ke keranjang.`);
    onAdded?.();
  };

  return (
    <div className="flex flex-col bg-[#FFF9F7]">
      {/* Foto Produk Full-Bleed melengkung di bawah */}
      <div className="relative overflow-hidden rounded-b-[28px] bg-[#FFF1EC] shadow-[0_6px_20px_rgba(37,20,18,0.1)]">
        <MenuImage
          src={menu.imageUrl}
          alt={menu.name}
          className="aspect-[16/10] w-full"
          imgClassName="object-cover object-center"
        />

        {/* Subtle gradient scrim agar tombol kembali & badge selalu terbaca tajam */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/25"
        />

        {backHref ? (
          <Link
            href={backHref}
            aria-label="Kembali ke menu"
            className="absolute top-3.5 left-3.5 flex size-10 items-center justify-center rounded-full bg-white/95 text-[#252525] shadow-md transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C91F28]"
          >
            <ChevronLeft className="size-5" />
          </Link>
        ) : onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail menu"
            className="absolute top-3.5 left-3.5 flex size-10 items-center justify-center rounded-full bg-white/95 text-[#252525] shadow-md transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C91F28]"
          >
            <ChevronLeft className="size-5" />
          </button>
        ) : null}

        {menu.isRecommended && menu.isAvailable && (
          <span className="absolute bottom-3.5 left-4 rounded-full bg-[#C91F28] px-3 py-1 text-[11px] font-bold text-white shadow-sm">
            Best Seller
          </span>
        )}

        {!menu.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <Badge variant="danger" className="px-3.5 py-1 text-sm">
              Stok Sedang Habis
            </Badge>
          </div>
        )}
      </div>

      {/* Konten Detail */}
      <div className="grid gap-4 px-5 pt-4 pb-5">
        {/* Judul, Harga, Stok & Deskripsi */}
        <div>
          <h2 className="font-sans text-[21px] leading-snug font-extrabold tracking-tight text-[#252525]">
            {menu.name}
          </h2>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="tabular-nums font-sans text-[20px] font-extrabold text-[#C91F28]">
              {formatRupiah(menu.price)}
            </p>
            {menu.stock !== null && menu.isAvailable && (
              <span
                className={cn(
                  "tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  menu.stock <= 5
                    ? "bg-amber-100 text-amber-800"
                    : "border border-[#F0DFD9] bg-white text-[#6E5C58]",
                )}
              >
                Stok tersisa: {menu.stock}
              </span>
            )}
          </div>
          {menu.description && (
            <p className="mt-2 font-sans text-[13.5px] leading-relaxed text-[#6E5C58]">
              {menu.description.replace(/^\[Menu Demo\]\s*/i, "").trim()}
            </p>
          )}
        </div>

        {/* Pilihan Varian */}
        {menu.variants.length > 0 && (
          <div className="border-t border-[#F0DFD9] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-sans text-[14px] font-bold text-[#252525]">
                <UtensilsCrossed className="size-4 text-[#C91F28]" />
                <span>Pilih Varian</span>
              </h3>
              <span className="rounded-full bg-[#FDECE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#C91F28]">
                Wajib pilih 1
              </span>
            </div>

            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pilih varian menu">
              {menu.variants.map((v) => {
                const selected = variantId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!v.isAvailable}
                    onClick={() => setVariantId(v.id)}
                    className={cn(
                      "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-4 py-1.5 text-[13px] font-semibold transition",
                      !v.isAvailable
                        ? "cursor-not-allowed border-[#F0DFD9] bg-muted text-muted-foreground line-through opacity-55"
                        : selected
                          ? "border-[#C91F28] bg-[#C91F28] text-white shadow-[0_2px_8px_rgba(201,31,40,0.22)]"
                          : "border-[#EBD8D1] bg-white text-[#252525] hover:border-[#C91F28]/50",
                    )}
                  >
                    <span>{v.name}</span>
                    {v.priceAdjustment !== 0 && (
                      <span
                        className={cn(
                          "tabular-nums text-[11px]",
                          selected ? "text-[#FFF5F1]" : "text-[#777777]",
                        )}
                      >
                        {v.priceAdjustment > 0
                          ? `+${formatRupiah(v.priceAdjustment)}`
                          : formatRupiah(v.priceAdjustment)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Pilihan Topping / Add-on */}
        {menu.addons.length > 0 && (
          <div className="border-t border-[#F0DFD9] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-sans text-[14px] font-bold text-[#252525]">
                <Sparkles className="size-4 text-[#C91F28]" />
                <span>Tambah Topping</span>
              </h3>
              <span className="text-[11px] font-medium text-[#8E7B77]">Opsional</span>
            </div>

            <div className="divide-y divide-[#F3E4DE]">
              {menu.addons.map((a) => {
                const checked = selectedAddonIds.includes(a.id);
                return (
                  <label
                    key={a.id}
                    className={cn(
                      "flex min-h-10 cursor-pointer items-center justify-between gap-3 py-2 text-[13.5px]",
                      !a.isAvailable && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <Checkbox
                        checked={checked}
                        disabled={!a.isAvailable}
                        onCheckedChange={() => a.isAvailable && toggleAddon(a.id)}
                      />
                      <span className="font-medium text-[#252525]">{a.name}</span>
                      {!a.isAvailable && <Badge variant="muted">Habis</Badge>}
                    </div>
                    <span className="tabular-nums text-[13px] font-semibold text-[#5E4E4B]">
                      +{formatRupiah(a.price)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Catatan Pesanan */}
        <div className="border-t border-[#F0DFD9] pt-4">
          <label
            htmlFor="item-notes"
            className="mb-2 flex items-center gap-1.5 font-sans text-[14px] font-bold text-[#252525]"
          >
            <PencilLine className="size-4 text-[#C91F28]" />
            <span>Catatan Pesanan</span>
            <span className="font-normal text-[#8E7B77]">(Opsional)</span>
          </label>
          <input
            id="item-notes"
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: tanpa bawang, extra pedas..."
            className="h-11 w-full rounded-xl border border-[#EBD8D1] bg-white px-3.5 text-sm text-[#252525] shadow-[0_1px_2px_rgba(120,40,30,0.03)] placeholder:text-[#A38F8A] focus:border-[#C91F28] focus:ring-2 focus:ring-[#C91F28]/15 focus:outline-none"
          />
        </div>

        {/* Centered Quantity Stepper */}
        <div className="flex items-center justify-center gap-5 pt-1 pb-1">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            className="flex size-10 items-center justify-center rounded-full border border-[#EED7CE] bg-[#FDECE7] text-[#252525] shadow-[0_1px_3px_rgba(120,40,30,0.05)] transition hover:bg-[#F9DDD4] disabled:border-[#EFE0DA] disabled:bg-[#F5EAE6] disabled:text-[#B8A39D]"
            aria-label="Kurangi jumlah"
          >
            <Minus className="size-4" />
          </button>
          <span className="tabular-nums min-w-8 text-center text-[17px] font-extrabold text-[#252525]">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(maxOrderQty, q + 1))}
            disabled={quantity >= maxOrderQty}
            className="flex size-10 items-center justify-center rounded-full border border-[#EED7CE] bg-[#FDECE7] text-[#252525] shadow-[0_1px_3px_rgba(120,40,30,0.05)] transition hover:bg-[#F9DDD4] disabled:border-[#EFE0DA] disabled:bg-[#F5EAE6] disabled:text-[#B8A39D]"
            aria-label="Tambah jumlah"
          >
            <Plus className="size-4" />
          </button>
        </div>

        {/* Sticky Bottom Total + CTA */}
        <div className="pb-safe sticky bottom-0 -mx-5 -mb-5 flex items-center justify-between gap-4 border-t border-[#F0DFD9] bg-white px-5 pt-3.5 shadow-[0_-6px_20px_rgba(120,40,30,0.06)]">
          <div className="shrink-0 leading-tight">
            <p className="text-[11px] font-medium text-[#8E7B77]">Total</p>
            <p className="tabular-nums font-sans text-[19px] font-extrabold text-[#C91F28]">
              {formatRupiah(totalPrice)}
            </p>
          </div>

          <Button
            type="button"
            size="lg"
            className="h-12 flex-1 rounded-full bg-[#C91F28] text-sm font-bold text-white shadow-[0_4px_14px_rgba(201,31,40,0.28)] hover:bg-[#B01921]"
            disabled={!canOrder}
            onClick={handleAdd}
          >
            <ShoppingCart className="size-4" />
            <span>
              {!restaurantOpen
                ? "Restoran Tutup"
                : !menu.isAvailable
                  ? "Stok Habis"
                  : "Tambah ke Keranjang"}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function MenuDetailSheet({
  menu,
  open,
  onOpenChange,
  restaurantOpen,
}: {
  menu: CustomerMenuDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantOpen: boolean;
}) {
  return (
    <Dialog open={open && !!menu} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        hideClose
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="mx-auto w-full max-w-lg overflow-hidden bg-[#FFF9F7] p-0 sm:bottom-6 sm:rounded-3xl sm:border sm:border-[#F3E4DE]"
      >
        <DialogTitle className="sr-only">{menu?.name ?? "Detail Menu"}</DialogTitle>
        {menu && (
          <div className="max-h-[92dvh] overflow-y-auto">
            <MenuDetailConfigurator
              menu={menu}
              restaurantOpen={restaurantOpen}
              onClose={() => onOpenChange(false)}
              onAdded={() => onOpenChange(false)}
            />
          </div>
        )}
      </SheetContent>
    </Dialog>
  );
}
