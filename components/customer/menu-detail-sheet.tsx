"use client";

import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import type { CustomerMenuDTO } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox, RadioGroup, RadioGroupItem } from "@/components/ui/controls";
import { Dialog, DialogTitle, SheetContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { MenuImage } from "@/components/shared/menu-image";

export function MenuDetailConfigurator({
  menu,
  restaurantOpen,
  onAdded,
}: {
  menu: CustomerMenuDTO;
  restaurantOpen: boolean;
  onAdded?: () => void;
}) {
  const { addItem } = useCart();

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
  const selectedAddons = menu.addons.filter((a) => selectedAddonIds.includes(a.id) && a.isAvailable);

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
    (menu.variants.length === 0 || (selectedVariant !== null && selectedVariant.isAvailable));

  const handleAdd = () => {
    if (!canOrder) return;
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
    <div className="flex flex-col">
      <div className="relative">
        <MenuImage src={menu.imageUrl} alt={menu.name} className="aspect-[16/10] w-full" />
        {!menu.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <Badge variant="danger" className="px-3 py-1 text-sm">
              Stok Sedang Habis
            </Badge>
          </div>
        )}
      </div>

      <div className="grid gap-5 p-5">
        {/* Judul & Harga */}
        <div>
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xl leading-snug font-extrabold">{menu.name}</h2>
            <span className="tabular shrink-0 text-lg font-extrabold text-brand">
              {formatRupiah(menu.price)}
            </span>
          </div>
          {menu.description && (
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {menu.description}
            </p>
          )}
        </div>

        {/* Pilihan Varian */}
        {menu.variants.length > 0 && (
          <div className="rounded-2xl border bg-background p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Pilih Varian</h3>
                <p className="text-xs text-muted-foreground">Wajib pilih 1</p>
              </div>
              <Badge variant="brand">Wajib</Badge>
            </div>

            <RadioGroup
              value={variantId ? String(variantId) : ""}
              onValueChange={(val) => setVariantId(Number(val))}
              className="grid gap-2"
            >
              {menu.variants.map((v) => (
                <label
                  key={v.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-3 text-sm transition ${
                    !v.isAvailable
                      ? "cursor-not-allowed opacity-50"
                      : variantId === v.id
                        ? "border-brand ring-1 ring-brand"
                        : "hover:border-foreground/30"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <RadioGroupItem value={String(v.id)} disabled={!v.isAvailable} />
                    <span className="font-semibold">{v.name}</span>
                    {!v.isAvailable && <Badge variant="muted">Habis</Badge>}
                  </div>
                  <span className="tabular text-xs font-bold text-muted-foreground">
                    {v.priceAdjustment === 0
                      ? "Gratis"
                      : v.priceAdjustment > 0
                        ? `+${formatRupiah(v.priceAdjustment)}`
                        : formatRupiah(v.priceAdjustment)}
                  </span>
                </label>
              ))}
            </RadioGroup>
          </div>
        )}

        {/* Pilihan Add-ons / Topping */}
        {menu.addons.length > 0 && (
          <div className="rounded-2xl border bg-background p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Tambahan / Topping</h3>
                <p className="text-xs text-muted-foreground">Opsional, boleh pilih lebih dari satu</p>
              </div>
              <Badge variant="secondary">Opsional</Badge>
            </div>

            <div className="grid gap-2">
              {menu.addons.map((a) => {
                const checked = selectedAddonIds.includes(a.id);
                return (
                  <label
                    key={a.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-3 text-sm transition ${
                      !a.isAvailable
                        ? "cursor-not-allowed opacity-50"
                        : checked
                          ? "border-brand ring-1 ring-brand"
                          : "hover:border-foreground/30"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={checked}
                        disabled={!a.isAvailable}
                        onCheckedChange={() => a.isAvailable && toggleAddon(a.id)}
                      />
                      <span className="font-semibold">{a.name}</span>
                      {!a.isAvailable && <Badge variant="muted">Habis</Badge>}
                    </div>
                    <span className="tabular text-xs font-bold text-muted-foreground">
                      +{formatRupiah(a.price)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Catatan Khusus */}
        <div>
          <label htmlFor="item-notes" className="mb-1.5 block text-sm font-bold">
            Catatan Khusus <span className="font-normal text-muted-foreground">(Opsional)</span>
          </label>
          <Textarea
            id="item-notes"
            rows={2}
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Jangan pakai daun bawang, kuah dipisah..."
          />
        </div>

        {/* Kuantitas & Tombol Tambah */}
        <div className="pb-safe sticky bottom-0 -mx-5 -mb-5 flex items-center gap-3 border-t bg-card px-5 pt-4">
          <div className="flex items-center rounded-xl border bg-background p-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="flex size-9 items-center justify-center rounded-lg text-foreground transition hover:bg-card disabled:opacity-40"
              aria-label="Kurangi jumlah"
            >
              <Minus className="size-4" />
            </button>
            <span className="tabular w-9 text-center text-sm font-extrabold">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(50, q + 1))}
              className="flex size-9 items-center justify-center rounded-lg text-foreground transition hover:bg-card"
              aria-label="Tambah jumlah"
            >
              <Plus className="size-4" />
            </button>
          </div>

          <Button
            type="button"
            size="lg"
            className="flex-1 justify-between"
            disabled={!canOrder}
            onClick={handleAdd}
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="size-4" />
              {!restaurantOpen
                ? "Restoran Tutup"
                : !menu.isAvailable
                  ? "Stok Habis"
                  : "Tambah"}
            </span>
            <span className="tabular font-extrabold">{formatRupiah(totalPrice)}</span>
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
        className="mx-auto max-w-lg overflow-hidden p-0 sm:bottom-6 sm:rounded-3xl sm:border"
      >
        <DialogTitle className="sr-only">{menu?.name ?? "Detail Menu"}</DialogTitle>
        {menu && (
          <div className="max-h-[88dvh] overflow-y-auto">
            <MenuDetailConfigurator
              menu={menu}
              restaurantOpen={restaurantOpen}
              onAdded={() => onOpenChange(false)}
            />
          </div>
        )}
      </SheetContent>
    </Dialog>
  );
}
