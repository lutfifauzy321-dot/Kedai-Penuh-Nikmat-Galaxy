"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Flame,
  Plus,
  ReceiptText,
  Search,
  ShoppingCart,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn, formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import type { CustomerCategoryDTO, CustomerMenuDTO } from "@/types";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/common";
import { MenuImage } from "@/components/shared/menu-image";
import {
  CategoryFoodIcon,
  CustomerBrandMark,
  DiningTableIcon,
  resolveCategoryIconKind,
  WaveCornerDecoration,
} from "./customer-chrome";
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
    taxType?: "PERCENT" | "FIXED";
    taxPercent: number;
    taxFixedAmount?: number;
    serviceChargeType?: "PERCENT" | "FIXED";
    serviceChargePercent: number;
    serviceChargeFixedAmount?: number;
    openTime: string;
    closeTime: string;
    operatingHoursSummary?: string;
    isOpen: boolean;
    closedMessage: string | null;
  };
  categories: CustomerCategoryDTO[];
  menus: CustomerMenuDTO[];
}

export function OrderCatalog({ table, restaurant, categories, menus }: StorefrontProps) {
  const {
    totalItems,
    estimatedSubtotal,
    countForMenu,
    activeOrders,
    addItem,
  } = useCart();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<number | "all">("all");
  const [activeMenu, setActiveMenu] = useState<CustomerMenuDTO | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  // Langsung arahkan ke halaman Pembayaran / Lacak Pesanan jika ada 1 pesanan aktif,
  // atau ke halaman Pesanan khusus (tanpa popup modal).
  const pesananHref = useMemo(() => {
    if (activeOrders.length === 1) {
      const only = activeOrders[0]!;
      return only.status === "PENDING_PAYMENT"
        ? `/order/${table.token}/payment/${only.orderId}`
        : `/order/${table.token}/tracking/${only.orderId}`;
    }
    return `/order/${table.token}/orders`;
  }, [activeOrders, table.token]);

  const normalizedQuery = search.trim().toLowerCase();

  const filteredMenus = useMemo(() => {
    return menus.filter((m) => {
      if (typeof selectedCategory === "number" && m.categoryId !== selectedCategory) return false;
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

  const handleQuickAdd = (e: React.MouseEvent, menu: CustomerMenuDTO) => {
    e.stopPropagation();
    if (!menu.isAvailable || !restaurant.isOpen) return;
    if (menu.stock !== null && countForMenu(menu.id) >= menu.stock) {
      toast.error(`Stok ${menu.name} tersisa ${menu.stock} porsi.`);
      return;
    }
    if (menu.variants.length > 0 || menu.addons.length > 0) {
      setActiveMenu(menu);
      return;
    }
    addItem({
      menuId: menu.id,
      menuName: menu.name,
      imageUrl: menu.imageUrl,
      variantId: null,
      variantName: null,
      addons: [],
      unitPrice: menu.price,
      quantity: 1,
      notes: null,
    });
    toast.success(`1x ${menu.name} masuk ke keranjang.`);
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#FFF9F7]">
      {/* Header Screen 1: latar putih bersih menyatu mulus dengan tepi atas hero banner */}
      <header className="sticky top-0 z-30 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-3.5">
          <CustomerBrandMark logoUrl={restaurant.logoUrl} />

          <div className="flex shrink-0 items-center gap-2">
            {/* Pill Nomor Meja sesuai referensi */}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#EAD4CE] bg-white px-3.5 py-2 text-[12.5px] font-extrabold text-[#252525] shadow-[0_3px_10px_rgba(120,40,30,0.08)]">
              <DiningTableIcon />
              <span className="whitespace-nowrap">{table.name}</span>
            </div>

            {/* Pintasan Pesanan & Keranjang khusus iPad/Desktop */}
            {activeOrders.length > 0 && (
              <Link
                href={pesananHref}
                className="hidden items-center gap-1.5 rounded-full border border-[#EAD4CE] bg-white px-3 py-2 text-xs font-semibold text-[#252525] shadow-[0_2px_8px_rgba(120,40,30,0.06)] transition hover:border-[#C91F28] hover:text-[#C91F28] md:inline-flex"
              >
                <ReceiptText className="size-3.5 text-[#C91F28]" />
                <span>Pesanan ({activeOrders.length})</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Buka keranjang belanja"
              className="relative hidden size-9 shrink-0 items-center justify-center rounded-full border border-[#EAD4CE] bg-white text-[#252525] shadow-[0_2px_8px_rgba(120,40,30,0.06)] transition hover:border-[#C91F28] hover:text-[#C91F28] md:flex"
            >
              <ShoppingCart className="size-4" />
              {totalItems > 0 && (
                <span className="tabular-nums absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-[#C91F28] px-1 text-[10px] font-bold text-white shadow-xs">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Banner Sapuan Kuas Merah, Bercak Cat, & Mangkuk Mie persis referensi */}
      <div className="relative bg-white sm:mx-auto sm:w-full sm:max-w-5xl sm:bg-transparent sm:px-6 sm:pt-1">
        <section className="relative aspect-[16/9] w-full overflow-hidden bg-white sm:aspect-[16/7.8] sm:rounded-[28px] sm:shadow-[0_4px_20px_rgba(120,40,30,0.08)] md:aspect-[16/7] lg:max-h-[370px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-banner.jpg"
            alt="Hidangan spesial Kedai Penuh Nikmat Galaxy"
            className="h-full w-full object-cover object-center select-none"
          />

          {/* Teks Hero Kiri tajam & responsif di atas sapuan kuas merah */}
          <div className="absolute inset-y-0 left-0 z-10 flex w-[56%] flex-col justify-center pb-3 pl-5 sm:w-[54%] sm:pb-0 sm:pl-10 md:pl-12 lg:pl-14">
            <h1 className="-rotate-[2.5deg] origin-left font-sans text-[28px] leading-[1.04] font-extrabold tracking-[-0.025em] text-white italic drop-shadow-[0_2px_5px_rgba(85,8,12,0.34)] sm:text-[38px] md:text-[44px] lg:text-[50px]">
              Selamat
              <br />
              Menikmati!
            </h1>
            <p className="mt-2 max-w-[195px] font-sans text-[12.5px] leading-[1.35] font-medium text-[#FFF6F2] drop-shadow-[0_1px_3px_rgba(85,8,12,0.28)] sm:mt-3 sm:max-w-xs sm:text-[15.5px] md:text-[17px]">
              Pesan sekarang, nikmatnya
              <br className="sm:hidden" /> lebih praktis!
            </p>
          </div>
        </section>
      </div>

      {/* Lembaran Konten Melengkung Rapi di Atas Bagian Bawah Hero (persis referensi) */}
      <main className="relative z-20 mx-auto -mt-4 w-full max-w-5xl flex-1 rounded-t-[26px] bg-[#FFF9F7] px-4 pt-4 pb-6 shadow-[0_-4px_14px_rgba(120,40,30,0.05)] sm:mt-0 sm:rounded-none sm:px-6 sm:pt-4 sm:shadow-none">
        {/* Banner Tutup Restoran */}
        {!restaurant.isOpen && (
          <div className="mb-3 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-warning-soft px-3.5 py-2.5 text-xs font-medium text-warning">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>
              {restaurant.closedMessage ||
                "Maaf, restoran sedang tutup dan belum menerima pesanan baru."}
            </span>
          </div>
        )}

        {/* Search Menu Pill */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#524340]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari menu favorit kamu..."
            aria-label="Cari menu favorit kamu"
            className="h-11 w-full rounded-full border border-[#EFE0DA] bg-[#FFFDFB] pr-10 pl-11 font-sans text-[13.5px] text-[#252525] shadow-[0_1px_4px_rgba(120,40,30,0.04)] transition placeholder:text-[#8E7B77] focus:border-[#C91F28] focus:bg-white focus:ring-2 focus:ring-[#C91F28]/15 focus:outline-none sm:h-12 sm:text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute top-1/2 right-2.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-[#777777] hover:bg-[#FFF1EC]"
              aria-label="Hapus kata kunci pencarian"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Category Tiles (Screen 1: squircle tiles, gradien merah saat aktif, blush hangat + ikon ilustrasi saat non-aktif) */}
        <section className="mt-3.5 sm:mt-4" aria-label="Kategori menu">
          <div className="no-scrollbar flex snap-x scroll-px-1 gap-2.5 overflow-x-auto py-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={cn(
                "flex min-h-[76px] w-[74px] shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-[18px] px-2 py-2.5 text-[11.5px] transition active:scale-[0.97] sm:min-h-[84px] sm:w-[88px] sm:text-xs",
                selectedCategory === "all"
                  ? "bg-gradient-to-br from-[#DC2028] to-[#A7121A] font-bold text-white shadow-[0_6px_14px_rgba(201,31,40,0.28)]"
                  : "bg-[#FDEBE6] font-semibold text-[#2E2220] hover:bg-[#FADCD4]",
              )}
            >
              <CategoryFoodIcon kind="all" active={selectedCategory === "all"} />
              <span className="truncate">Semua</span>
            </button>

            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              const kind = resolveCategoryIconKind(cat.name);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "flex min-h-[76px] min-w-[78px] shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-[18px] px-3 py-2.5 text-[11.5px] whitespace-nowrap transition active:scale-[0.97] sm:min-h-[84px] sm:min-w-[92px] sm:px-3.5 sm:text-xs",
                    active
                      ? "bg-gradient-to-br from-[#DC2028] to-[#A7121A] font-bold text-white shadow-[0_6px_14px_rgba(201,31,40,0.28)]"
                      : "bg-[#FDEBE6] font-semibold text-[#2E2220] hover:bg-[#FADCD4]",
                  )}
                >
                  <CategoryFoodIcon kind={kind} active={active} />
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Menu Rekomendasi (Screen 1) */}
        {selectedCategory === "all" && !normalizedQuery && recommendedMenus.length > 0 && (
          <section className="mt-5 sm:mt-6">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Flame className="size-4 fill-[#C91F28] text-[#C91F28]" />
                <h2 className="font-sans text-[15px] font-extrabold tracking-tight text-[#252525] sm:text-lg">
                  Menu Rekomendasi
                </h2>
              </div>
              <a
                href="#daftar-menu"
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#C91F28] hover:underline"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="size-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4">
              {recommendedMenus.map((m) => (
                <MenuProductCard
                  key={m.id}
                  menu={m}
                  inCart={countForMenu(m.id)}
                  restaurantOpen={restaurant.isOpen}
                  showBestSeller
                  onOpen={() => setActiveMenu(m)}
                  onQuickAdd={(e) => handleQuickAdd(e, m)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Daftar Menu per Kategori (Screen 1) */}
        <div id="daftar-menu" className="mt-6 scroll-mt-20 sm:mt-7">
          {groupedSections.length === 0 ? (
            <div className="rounded-2xl border border-[#F3E4DE] bg-white">
              <EmptyState
                icon={UtensilsCrossed}
                title="Menu tidak ditemukan"
                description={
                  normalizedQuery
                    ? `Tidak ada hidangan yang cocok dengan "${search}".`
                    : "Belum ada menu tersedia pada kategori ini."
                }
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={() => {
                      setSearch("");
                      setSelectedCategory("all");
                    }}
                  >
                    Tampilkan Semua Menu
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="grid gap-6 sm:gap-7">
              {groupedSections.map(({ category, items }) => (
                <section key={category.id}>
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="font-sans text-[15px] font-extrabold tracking-tight text-[#252525] sm:text-lg">
                      {category.name}
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4">
                    {items.map((m) => (
                      <MenuProductCard
                        key={m.id}
                        menu={m}
                        inCart={countForMenu(m.id)}
                        restaurantOpen={restaurant.isOpen}
                        onOpen={() => setActiveMenu(m)}
                        onQuickAdd={(e) => handleQuickAdd(e, m)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Footer Info Restoran (transparan agar motif ombak bawah tampil tajam tanpa tertutup lapisan) */}
      <footer
        className={cn(
          "relative z-10 mt-auto border-t border-[#F3E4DE] bg-transparent px-4 pt-5 text-center",
          totalItems > 0
            ? "pb-[calc(9.4rem+env(safe-area-inset-bottom))] md:pb-36"
            : "pb-[calc(5.4rem+env(safe-area-inset-bottom))] md:pb-28",
        )}
      >
        <div className="mx-auto max-w-5xl">
          <p className="font-sans text-sm font-bold text-[#C91F28]">{restaurant.name}</p>
          {restaurant.address && (
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#777777]">
              {restaurant.address}
            </p>
          )}
          <p className="mt-0.5 text-[11.5px] text-[#777777]">
            Jam Buka {restaurant.operatingHoursSummary ?? `${restaurant.openTime} - ${restaurant.closeTime} WIB`}
            {restaurant.phone ? ` · ${restaurant.phone}` : ""}
          </p>
        </div>
      </footer>

      <WaveCornerDecoration className="hidden md:block" />

      {/* Floating Sticky Cart Bar */}
      {totalItems > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-5xl px-4 md:bottom-5 md:px-6">
          <div className="mx-auto max-w-xl">
            <Link
              href={`/order/${table.token}/cart`}
              className="flex w-full items-center justify-between rounded-full bg-[#C91F28] px-4 py-3 text-white shadow-[0_8px_24px_rgba(201,31,40,0.32)] transition hover:bg-[#B01921] active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <span className="tabular-nums flex size-8 items-center justify-center rounded-full bg-white/20 text-xs font-extrabold">
                  {totalItems}
                </span>
                <div className="text-left leading-tight">
                  <p className="text-[11px] font-medium text-[#FFF5F1]/85">
                    {table.name} · {totalItems} item
                  </p>
                  <p className="text-sm font-bold">Lihat Keranjang</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pr-1">
                <span className="tabular-nums text-sm font-extrabold sm:text-base">
                  {formatRupiah(estimatedSubtotal)}
                </span>
                <ArrowRight className="size-4" />
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (solid tanpa blur, motif ombak Seigaiha tegas di sudut bawah, 3 tab: Beranda, Pesanan, Keranjang) */}
      <nav
        aria-label="Navigasi pelanggan"
        className="fixed inset-x-0 bottom-0 z-30 overflow-hidden rounded-t-[24px] border-t border-[#F4E6E0] bg-[#FFFDFB] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(120,40,30,0.08)] md:hidden"
      >
        {/* Motif ombak Seigaiha berlapis tegas di sudut kiri & kanan bawah bar */}
        <svg
          aria-hidden="true"
          width="96"
          height="46"
          viewBox="0 0 96 46"
          fill="none"
          className="pointer-events-none absolute bottom-0 left-0"
        >
          {[
            { cx: 2, cy: 26, r: 17 },
            { cx: 30, cy: 36, r: 18 },
            { cx: 10, cy: 40, r: 17 },
            { cx: 56, cy: 44, r: 16 },
            { cx: 32, cy: 48, r: 16 },
          ].map((w, idx) => (
            <g key={idx} stroke="#E8493F">
              <circle cx={w.cx} cy={w.cy} r={w.r} fill="#FFFDFB" strokeWidth="1.6" />
              <circle cx={w.cx} cy={w.cy} r={w.r * 0.72} strokeWidth="1.45" />
              <circle cx={w.cx} cy={w.cy} r={w.r * 0.45} strokeWidth="1.35" />
            </g>
          ))}
        </svg>
        <svg
          aria-hidden="true"
          width="96"
          height="46"
          viewBox="0 0 96 46"
          fill="none"
          className="pointer-events-none absolute right-0 bottom-0 -scale-x-100"
        >
          {[
            { cx: 2, cy: 26, r: 17 },
            { cx: 30, cy: 36, r: 18 },
            { cx: 10, cy: 40, r: 17 },
            { cx: 56, cy: 44, r: 16 },
            { cx: 32, cy: 48, r: 16 },
          ].map((w, idx) => (
            <g key={idx} stroke="#E8493F">
              <circle cx={w.cx} cy={w.cy} r={w.r} fill="#FFFDFB" strokeWidth="1.6" />
              <circle cx={w.cx} cy={w.cy} r={w.r * 0.72} strokeWidth="1.45" />
              <circle cx={w.cx} cy={w.cy} r={w.r * 0.45} strokeWidth="1.35" />
            </g>
          ))}
        </svg>

        <div className="relative z-10 mx-auto grid h-[70px] max-w-xl grid-cols-3 items-center px-6">
          {/* 1. Beranda */}
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              setSearch("");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-bold text-[#C91F28] transition"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="size-[22px]"
            >
              <path d="M11.34 3.24a1 1 0 0 1 1.32 0l8 7.1A1 1 0 0 1 20 12h-1v7a2 2 0 0 1-2 2h-3.5a.5.5 0 0 1-.5-.5V15a1 1 0 0 0-1-1h-0a1 1 0 0 0-1 1v5.5a.5.5 0 0 1-.5.5H7a2 2 0 0 1-2-2v-7H4a1 1 0 0 1-.66-1.75l8-7.01Z" />
            </svg>
            <span>Beranda</span>
          </button>

          {/* 2. Pesanan (langsung masuk ke halaman pembayaran / lacak pesanan tanpa popup) */}
          <Link
            href={pesananHref}
            className="relative flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#3B3332] transition hover:text-[#C91F28]"
          >
            <div className="relative">
              <ReceiptText className="size-[21px]" strokeWidth={1.85} />
              {activeOrders.length > 0 && (
                <span className="tabular-nums absolute -top-1.5 -right-2.5 flex size-[18px] items-center justify-center rounded-full bg-[#C91F28] text-[10px] font-bold text-white shadow-xs">
                  {activeOrders.length}
                </span>
              )}
            </div>
            <span>Pesanan</span>
          </Link>

          {/* 3. Keranjang */}
          <Link
            href={`/order/${table.token}/cart`}
            className="relative flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#3B3332] transition hover:text-[#C91F28]"
          >
            <div className="relative">
              <ShoppingCart className="size-[21px]" strokeWidth={1.85} />
              {totalItems > 0 && (
                <span className="tabular-nums absolute -top-1.5 -right-2.5 flex size-[18px] items-center justify-center rounded-full bg-[#C91F28] text-[10px] font-bold text-white shadow-xs">
                  {totalItems}
                </span>
              )}
            </div>
            <span>Keranjang</span>
          </Link>
        </div>
      </nav>

      {/* Sheet Detail Menu (Screen 2) */}
      <MenuDetailSheet
        menu={activeMenu}
        open={!!activeMenu}
        onOpenChange={(open) => !open && setActiveMenu(null)}
        restaurantOpen={restaurant.isOpen}
      />

      {/* Quick Cart Sheet */}
      <CartSheet
        open={cartOpen}
        onOpenChange={setCartOpen}
        tableName={table.name}
        taxType={restaurant.taxType}
        taxPercent={restaurant.taxPercent}
        taxFixedAmount={restaurant.taxFixedAmount}
        serviceChargeType={restaurant.serviceChargeType}
        serviceChargePercent={restaurant.serviceChargePercent}
        serviceChargeFixedAmount={restaurant.serviceChargeFixedAmount}
        restaurantOpen={restaurant.isOpen}
      />
    </div>
  );
}

/** Card produk Screen 1: foto 4:3, badge Best Seller, judul 1 baris, harga merah & tombol + bulat */
function MenuProductCard({
  menu,
  inCart,
  restaurantOpen,
  showBestSeller,
  onOpen,
  onQuickAdd,
}: {
  menu: CustomerMenuDTO;
  inCart: number;
  restaurantOpen: boolean;
  showBestSeller?: boolean;
  onOpen: () => void;
  onQuickAdd: (e: React.MouseEvent) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border border-[#F3E4DE] bg-white shadow-[0_2px_10px_rgba(120,40,30,0.06)] transition",
        menu.isAvailable ? "hover:border-[#C91F28]/40 hover:shadow-[0_4px_16px_rgba(120,40,30,0.1)]" : "opacity-75",
      )}
    >
      <div className="relative overflow-hidden bg-[#FFF1EC]">
        <MenuImage
          src={menu.imageUrl}
          alt={menu.name}
          className="aspect-[4/3] w-full"
          imgClassName="group-hover:scale-105"
        />

        {showBestSeller && menu.isAvailable && (
          <span className="absolute top-2 left-2 rounded-full bg-[#C91F28] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
            Best Seller
          </span>
        )}

        {menu.isAvailable && menu.stock !== null && menu.stock > 0 && menu.stock <= 5 && (
          <span className="tabular-nums absolute bottom-2 left-2 rounded-full bg-amber-100/95 px-2 py-0.5 text-[10px] font-bold text-amber-800 shadow-xs">
            Sisa {menu.stock}
          </span>
        )}

        {!menu.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#C91F28]">
              Habis
            </span>
          </div>
        )}

        {inCart > 0 && menu.isAvailable && (
          <span className="tabular-nums absolute right-2 bottom-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C91F28] px-1.5 text-[10px] font-bold text-white shadow">
            {inCart}x
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">
        <h3 className="line-clamp-1 font-sans text-[13px] leading-snug font-bold text-[#252525] sm:text-[14px]">
          {menu.name}
        </h3>

        <div className="mt-2 flex items-center justify-between gap-1.5">
          <span className="tabular-nums font-sans text-[13.5px] font-extrabold text-[#C91F28] sm:text-[15px]">
            {formatRupiah(menu.price)}
          </span>
          <button
            type="button"
            disabled={!menu.isAvailable || !restaurantOpen}
            onClick={onQuickAdd}
            aria-label={`Tambah ${menu.name}`}
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full transition sm:size-8",
              menu.isAvailable && restaurantOpen
                ? "bg-[#C91F28] text-white shadow-xs hover:bg-[#B01921] active:scale-95"
                : "cursor-not-allowed bg-muted text-muted-foreground",
            )}
          >
            <Plus className="size-4" strokeWidth={2.6} />
          </button>
        </div>
      </div>
    </div>
  );
}
