"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Clock,
  MapPin,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { cn, formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import type { CustomerCategoryDTO, CustomerMenuDTO } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Wordmark } from "@/components/shared/common";
import { MenuImage } from "@/components/shared/menu-image";
import { MenuDetailSheet } from "./menu-detail-sheet";
import { CartSheet } from "./cart-sheet";

interface StorefrontProps {
  table: {
    id: number;
    number: string;
    name: string;
    capacity: number;
    location: string | null;
    token: string;
  };
  restaurant: {
    name: string;
    tagline: string | null;
    logoUrl: string | null;
    address: string | null;
    phone: string | null;
    taxPercent: number;
    serviceChargePercent: number;
    openTime: string;
    closeTime: string;
    isOpen: boolean;
    closedMessage: string | null;
  };
  categories: CustomerCategoryDTO[];
  menus: CustomerMenuDTO[];
}

export function OrderCatalog({ table, restaurant, categories, menus }: StorefrontProps) {
  const { totalItems, estimatedSubtotal, countForMenu, recentOrders } = useCart();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<number | "all">("all");
  const [activeMenu, setActiveMenu] = useState<CustomerMenuDTO | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersModalOpen, setOrdersModalOpen] = useState(false);

  const normalizedQuery = search.trim().toLowerCase();

  const filteredMenus = useMemo(() => {
    return menus.filter((m) => {
      if (selectedCategory !== "all" && m.categoryId !== selectedCategory) return false;
      if (normalizedQuery) {
        const hay = `${m.name} ${m.description ?? ""}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [menus, selectedCategory, normalizedQuery]);

  const recommendedMenus = useMemo(
    () => menus.filter((m) => m.isRecommended && m.isAvailable),
    [menus],
  );

  const groupedSections = useMemo(() => {
    const cats =
      selectedCategory === "all"
        ? categories
        : categories.filter((c) => c.id === selectedCategory);
    return cats
      .map((cat) => ({
        category: cat,
        items: filteredMenus.filter((m) => m.categoryId === cat.id),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [categories, filteredMenus, selectedCategory]);

  return (
    <div className="min-h-dvh bg-background pb-28">
      {/* Top Brand & Table Bar */}
      <header className="border-b bg-card">
        <div className="mx-auto max-w-2xl px-4 pt-4 pb-3.5">
          <div className="flex items-center justify-between gap-3">
            <Wordmark compact logoUrl={restaurant.logoUrl} />

            <div className="flex items-center gap-2">
              {recentOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOrdersModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-tint px-3 py-1.5 text-xs font-bold text-brand transition hover:bg-brand hover:text-white"
                >
                  <ReceiptText className="size-3.5" />
                  <span>Pesanan ({recentOrders.length})</span>
                </button>
              )}

              <div className="rounded-full bg-brand px-3 py-1.5 text-xs font-extrabold text-white shadow-xs">
                {table.name}
              </div>
            </div>
          </div>

          {/* Info Bar Restoran */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5 text-brand" />
              {restaurant.openTime} – {restaurant.closeTime} WIB
            </span>
            {table.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 text-brand" />
                {table.location}
              </span>
            )}
          </div>

          {/* Banner bila restoran sedang tutup */}
          {!restaurant.isOpen && (
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-warning-soft px-3.5 py-2.5 text-xs font-medium text-warning">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>
                {restaurant.closedMessage ||
                  "Maaf, restoran sedang tutup dan belum menerima pesanan baru."}
              </span>
            </div>
          )}

          {/* Search Input */}
          <div className="relative mt-3.5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari mie, nasi, camilan, atau minuman..."
              className="h-11 rounded-xl bg-background pr-9 pl-10 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
                aria-label="Hapus pencarian"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>

        {/* Sticky Category Tabs */}
        <div className="sticky top-0 z-20 border-t bg-card/95 backdrop-blur-md">
          <div className="no-scrollbar mx-auto flex max-w-2xl items-center gap-2 overflow-x-auto px-4 py-2.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={cn(
                "shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition",
                selectedCategory === "all"
                  ? "bg-brand text-white shadow-xs"
                  : "bg-muted text-foreground/75 hover:bg-secondary",
              )}
            >
              Semua Menu
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition",
                  selectedCategory === cat.id
                    ? "bg-brand text-white shadow-xs"
                    : "bg-muted text-foreground/75 hover:bg-secondary",
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Menu Feed */}
      <main className="mx-auto max-w-2xl px-4 pt-5">
        {/* Menu Rekomendasi */}
        {selectedCategory === "all" && !normalizedQuery && recommendedMenus.length > 0 && (
          <section className="mb-7">
            <div className="mb-3 flex items-center gap-1.5">
              <Sparkles className="size-4 text-brand" />
              <h2 className="text-base font-extrabold">Rekomendasi Favorit</h2>
            </div>

            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
              {recommendedMenus.map((m) => {
                const inCart = countForMenu(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveMenu(m)}
                    className="group flex w-44 shrink-0 flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-xs transition hover:border-brand/50"
                  >
                    <div className="relative">
                      <MenuImage
                        src={m.imageUrl}
                        alt={m.name}
                        className="aspect-[4/3] w-full"
                        imgClassName="group-hover:scale-105"
                      />
                      {inCart > 0 && (
                        <span className="tabular absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-brand text-xs font-extrabold text-white shadow">
                          {inCart}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-3">
                      <h3 className="line-clamp-2 text-sm leading-snug font-bold">{m.name}</h3>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="tabular text-sm font-extrabold text-brand">
                          {formatRupiah(m.price)}
                        </span>
                        <span className="flex size-7 items-center justify-center rounded-lg bg-brand-tint text-brand transition group-hover:bg-brand group-hover:text-white">
                          <Plus className="size-4" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Daftar Menu per Kategori */}
        {groupedSections.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="Menu tidak ditemukan"
            description={
              normalizedQuery
                ? `Tidak ada hidangan yang cocok dengan "${search}".`
                : "Belum ada menu tersedia pada kategori ini."
            }
            action={
              normalizedQuery ? (
                <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                  Reset Pencarian
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-7">
            {groupedSections.map(({ category, items }) => (
              <section key={category.id}>
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="text-base font-extrabold">{category.name}</h2>
                  <span className="text-xs text-muted-foreground">{items.length} menu</span>
                </div>

                <div className="grid gap-3">
                  {items.map((m) => {
                    const inCart = countForMenu(m.id);
                    return (
                      <div
                        key={m.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveMenu(m)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setActiveMenu(m);
                          }
                        }}
                        className={cn(
                          "group flex gap-3.5 rounded-2xl border bg-card p-3 shadow-xs transition",
                          m.isAvailable
                            ? "hover:border-brand/50"
                            : "opacity-70",
                        )}
                      >
                        <div className="relative shrink-0">
                          <MenuImage
                            src={m.imageUrl}
                            alt={m.name}
                            className="size-24 rounded-xl border sm:size-28"
                            imgClassName="group-hover:scale-105"
                          />
                          {!m.isAvailable && (
                            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/55">
                              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-destructive">
                                Habis
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm leading-snug font-bold sm:text-base">
                                {m.name}
                              </h3>
                              {inCart > 0 && (
                                <Badge variant="default" className="tabular shrink-0">
                                  {inCart}x
                                </Badge>
                              )}
                            </div>

                            {m.description && (
                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                {m.description}
                              </p>
                            )}

                            {(m.variants.length > 0 || m.addons.length > 0) && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {m.variants.length > 0 && (
                                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                    Pilihan Varian
                                  </span>
                                )}
                                {m.addons.length > 0 && (
                                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                    + Topping
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="tabular text-sm font-extrabold text-brand sm:text-base">
                              {formatRupiah(m.price)}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/order/${table.token}/menu/${m.slug}`}
                                onClick={(e) => e.stopPropagation()}
                                className="rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                Detail
                              </Link>
                              <Button
                                type="button"
                                size="sm"
                                variant={m.isAvailable ? "default" : "secondary"}
                                disabled={!m.isAvailable || !restaurant.isOpen}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveMenu(m);
                                }}
                                className="h-8 rounded-xl px-3 text-xs"
                              >
                                {m.isAvailable ? (
                                  <>
                                    <Plus className="size-3.5" /> Tambah
                                  </>
                                ) : (
                                  "Habis"
                                )}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Floating Cart Bar */}
      {totalItems > 0 && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-2xl px-4 pt-2">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-brand px-4 py-3.5 text-white shadow-lg transition hover:bg-brand-strong active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <span className="tabular flex size-8 items-center justify-center rounded-xl bg-white/20 text-sm font-extrabold">
                {totalItems}
              </span>
              <div className="text-left">
                <p className="text-xs font-medium text-white/85">Keranjang · {table.name}</p>
                <p className="text-sm font-extrabold">Lihat Pesanan & Checkout</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="tabular text-base font-extrabold">
                {formatRupiah(estimatedSubtotal)}
              </span>
              <ShoppingBag className="size-4" />
            </div>
          </button>
        </div>
      )}

      {/* Sheet Detail Menu */}
      <MenuDetailSheet
        menu={activeMenu}
        open={!!activeMenu}
        onOpenChange={(open) => !open && setActiveMenu(null)}
        restaurantOpen={restaurant.isOpen}
      />

      {/* Sheet Shopping Cart */}
      <CartSheet
        open={cartOpen}
        onOpenChange={setCartOpen}
        tableName={table.name}
        taxPercent={restaurant.taxPercent}
        serviceChargePercent={restaurant.serviceChargePercent}
        restaurantOpen={restaurant.isOpen}
      />

      {/* Modal Riwayat Pesanan Saya di Meja Ini */}
      <Dialog open={ordersModalOpen} onOpenChange={setOrdersModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pesanan Saya di {table.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            {recentOrders.map((o) => (
              <Link
                key={o.orderId}
                href={`/order/${table.token}/tracking/${o.orderId}`}
                onClick={() => setOrdersModalOpen(false)}
                className="flex items-center justify-between rounded-xl border p-3.5 transition hover:border-brand"
              >
                <div>
                  <p className="font-extrabold">{o.orderNumber}</p>
                  <p className="text-xs text-muted-foreground">Ketuk untuk memantau status pesanan</p>
                </div>
                <Badge variant="brand">Pantau</Badge>
              </Link>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
