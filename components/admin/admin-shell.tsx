"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ExternalLink,
  FileText,
  FolderKanban,
  LayoutGrid,
  LogOut,
  QrCode,
  Settings,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { cn, getInitials } from "@/lib/utils";
import { apiFetch } from "@/lib/fetcher";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Dialog, DialogTitle, SheetContent } from "@/components/ui/dialog";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutGrid, exact: true },
  { href: "/admin/orders", label: "Pesanan", icon: FileText },
  { href: "/admin/menu", label: "Manajemen Menu", icon: UtensilsCrossed },
  { href: "/admin/categories", label: "Kategori Menu", icon: FolderKanban },
  { href: "/admin/tables", label: "Meja & QR Code", icon: QrCode },
  { href: "/admin/reports", label: "Laporan", icon: BarChart3 },
  { href: "/admin/users", label: "Pengguna", icon: Users },
  { href: "/admin/settings", label: "Pengaturan", icon: Settings },
];

function AdminBrand({ logoUrl }: { logoUrl?: string | null }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt="Logo Kedai Penuh Nikmat Galaxy"
          className="size-[42px] shrink-0 rounded-full object-cover shadow-[0_3px_10px_rgba(201,31,40,0.18)]"
        />
      ) : (
        <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#DF2028] to-[#C1131B] font-display text-[15px] font-extrabold tracking-tight text-white shadow-[0_3px_10px_rgba(201,31,40,0.22)]">
          PN
        </span>
      )}
      <div className="min-w-0 leading-[1.15]">
        <p className="truncate font-sans text-[12px] font-semibold tracking-tight text-[#252525]">
          Kedai Penuh Nikmat
        </p>
        <p className="truncate font-display text-[15.5px] font-extrabold tracking-[-0.02em] text-[#C91F28]">
          Galaxy
        </p>
      </div>
    </div>
  );
}

/** Gelombang sutra blush lembut di bagian bawah sidebar (sesuai referensi) */
function SidebarSilkSwirl({ idPrefix }: { idPrefix: string }) {
  const g1 = `${idPrefix}-silk-back`;
  const g2 = `${idPrefix}-silk-mid`;
  const g3 = `${idPrefix}-silk-front`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 260 320"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[300px] w-full"
    >
      <defs>
        <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FCE7E3" stopOpacity="0.88" />
          <stop offset="55%" stopColor="#FAD5CE" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#F8C4BA" stopOpacity="0.78" />
        </linearGradient>
        <linearGradient id={g2} x1="0" y1="0.15" x2="1" y2="0.95">
          <stop offset="0%" stopColor="#FAD2CA" stopOpacity="0.92" />
          <stop offset="48%" stopColor="#F7BDB3" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#F5B4A9" stopOpacity="0.86" />
        </linearGradient>
        <linearGradient id={g3} x1="0.1" y1="0.3" x2="0.95" y2="1">
          <stop offset="0%" stopColor="#F6C3BA" stopOpacity="0.72" />
          <stop offset="60%" stopColor="#F3ACA0" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#F9D6CF" stopOpacity="0.88" />
        </linearGradient>
      </defs>

      {/* Lapisan gelombang atas lembut (terlihat jelas di atas tombol Buka Layar Kasir) */}
      <path
        d="M 0 64 C 46 40, 108 52, 162 98 C 204 134, 234 152, 260 144 L 260 320 L 0 320 Z"
        fill={`url(#${g1})`}
      />

      {/* Lapisan pita sutra melengkung utama */}
      <path
        d="M 0 112 C 42 78, 102 86, 152 134 C 194 174, 230 198, 260 186 L 260 320 L 0 320 Z"
        fill={`url(#${g2})`}
      />

      {/* Kilau tipis sutra di puncak pita utama */}
      <path
        d="M 0 112 C 42 78, 102 86, 152 134 C 194 174, 230 198, 260 186"
        fill="none"
        stroke="#FFF8F6"
        strokeWidth="3.5"
        strokeOpacity="0.85"
      />

      {/* Lapisan lipatan lembut di sudut bawah belakang kartu profil */}
      <path
        d="M 0 202 C 58 176, 134 196, 194 238 C 222 258, 244 266, 260 262 L 260 320 L 0 320 Z"
        fill={`url(#${g3})`}
      />
    </svg>
  );
}

export function AdminShell({
  user,
  logoUrl,
  initialIsOpen,
  children,
}: {
  user: { name: string; email: string; role: string };
  logoUrl?: string | null;
  initialIsOpen: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isOpen, setIsOpen] = useState(initialIsOpen);
  const [togglingOpen, setTogglingOpen] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const applyOpenState = async (next: boolean) => {
    setTogglingOpen(true);
    try {
      const res = await apiFetch<{ isOpen: boolean }>("/api/admin/settings", {
        method: "PATCH",
        json: { isOpen: next },
      });
      setIsOpen(res.isOpen);
      setConfirmCloseOpen(false);
      toast.success(
        res.isOpen
          ? "Restoran dibuka. Pelanggan kini dapat membuat pesanan."
          : "Restoran ditutup sementara. Pesanan baru dihentikan.",
      );
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengubah status restoran.");
    } finally {
      setTogglingOpen(false);
    }
  };

  const handleToggleRequest = (next: boolean) => {
    if (!next) {
      setConfirmCloseOpen(true);
      return;
    }
    void applyOpenState(true);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      toast.success("Berhasil keluar.");
      router.replace("/admin/login");
      router.refresh();
    } catch {
      toast.error("Gagal keluar sesi.");
      setLoggingOut(false);
    }
  };

  const renderNav = (onNavigate?: () => void) => (
    <nav className="grid gap-1 px-3.5 pt-2 pb-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname === item.href || pathname === "/admin/dashboard"
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-full px-4 py-2.5 text-[13.5px] transition-all",
              active
                ? "bg-gradient-to-r from-[#E4242C] via-[#D41A22] to-[#C2141C] font-semibold text-white shadow-[0_6px_16px_-2px_rgba(201,31,40,0.32)]"
                : "font-semibold text-[#2E2424] hover:bg-[#FCEEEB]/80 hover:text-[#C91F28]",
            )}
          >
            <Icon
              className={cn(
                "size-[18px] shrink-0",
                active ? "text-white" : "text-[#4A3E3C]",
              )}
              strokeWidth={1.75}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[#FDF6F4]">
      {/* Sidebar Desktop dengan gelombang sutra blush di bagian bawah (muncul mulai xl/1280px agar iPad Pro Portrait 1024px tetap lega penuh) */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-hidden border-r border-[#F3E5E0]/75 bg-gradient-to-b from-[#FFFFFF] via-[#FFFDFC] to-[#FFF6F4] shadow-[6px_0_28px_rgba(145,45,35,0.06)] xl:flex">
        <SidebarSilkSwirl idPrefix="desktop" />

        <div className="relative z-10 flex h-[76px] items-center px-4.5">
          <Link href="/admin" className="min-w-0">
            <AdminBrand logoUrl={logoUrl} />
          </Link>
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto">{renderNav()}</div>

        <div className="relative z-10 grid gap-2.5 px-3.5 pt-2 pb-4">
          <Link
            href="/cashier"
            className="flex items-center justify-between rounded-full border border-white/90 bg-white/95 px-4 py-2.5 text-[13px] font-bold text-[#252525] shadow-[0_6px_18px_rgba(165,65,55,0.09)] backdrop-blur-xs transition hover:border-[#F2C5BC] hover:text-[#C91F28]"
          >
            <span>Buka Layar Kasir</span>
            <ExternalLink className="size-4 text-[#4A3F3D]" />
          </Link>

          <div className="flex items-center gap-2 rounded-[18px] border border-white/90 bg-white/95 px-2.5 py-2.5 shadow-[0_8px_22px_rgba(165,65,55,0.1)] backdrop-blur-xs">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#DF2028] to-[#BF131B] text-[12px] font-extrabold tracking-tight text-white">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] leading-tight font-bold text-[#252525]">
                {user.name}
              </p>
              <p className="mt-0.5 truncate text-[10.5px] leading-tight font-medium text-[#7D6A66]">
                {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Keluar"
              className="shrink-0 rounded-lg p-1 text-[#5E4E4B] transition hover:bg-[#FFF0EC] hover:text-[#C91F28]"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile & iPad Drawer */}
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-[82%] max-w-[288px] overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#FFFDFC] to-[#FFF6F4] p-0"
        >
          <SidebarSilkSwirl idPrefix="mobile" />
          <DialogTitle className="sr-only">Navigasi Admin</DialogTitle>
          <div className="relative z-10 flex h-18 items-center border-b border-[#F3E5E0]/75 px-4.5 pr-14">
            <AdminBrand logoUrl={logoUrl} />
          </div>
          <div className="relative z-10 flex-1 overflow-y-auto">
            {renderNav(() => setMobileOpen(false))}
          </div>
          <div className="relative z-10 grid gap-2.5 px-3.5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <Link
              href="/cashier"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-full border border-white/90 bg-white/95 px-4 py-2.5 text-[13px] font-bold text-[#252525] shadow-[0_6px_18px_rgba(165,65,55,0.09)]"
            >
              <span>Buka Layar Kasir</span>
              <ExternalLink className="size-4 text-[#4A3F3D]" />
            </Link>
            <Link
              href="/"
              target="_blank"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between rounded-full border border-white/90 bg-white/95 px-4 py-2.5 text-[13px] font-bold text-[#252525] shadow-[0_6px_18px_rgba(165,65,55,0.09)] sm:hidden"
            >
              <span>Halaman Depan</span>
              <ExternalLink className="size-4 text-[#4A3F3D]" />
            </Link>
            <div className="flex items-center gap-2 rounded-[18px] border border-white/90 bg-white/95 px-2.5 py-2.5 shadow-[0_8px_22px_rgba(165,65,55,0.1)]">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#DF2028] to-[#BF131B] text-[12px] font-extrabold tracking-tight text-white">
                {getInitials(user.name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] leading-tight font-bold text-[#252525]">
                  {user.name}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] leading-tight font-medium text-[#7D6A66]">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Keluar"
                className="shrink-0 rounded-lg p-1 text-[#5E4E4B] transition hover:bg-[#FFF0EC] hover:text-[#C91F28]"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </SheetContent>
      </Dialog>

      {/* Main Content dengan latar proporsional untuk Mobile, iPad / iPad Pro, & Desktop */}
      <div className="relative min-h-dvh xl:pl-64">
        {/* Layer 1: Pita sutra merah + garpu-sendok kanan atas utuh (tidak terpotong garis header) */}
        <div
          aria-hidden="true"
          className="no-print pointer-events-none absolute top-0 right-0 left-0 z-0 h-[175px] overflow-hidden sm:h-[220px] md:h-[255px] lg:h-[290px] xl:left-64 xl:h-[340px]"
          style={{
            maskImage: "linear-gradient(to bottom, black 64%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, black 64%, transparent 100%)",
          }}
        >
          <div
            className="absolute top-0 right-0 h-full w-[380px] bg-right-top bg-no-repeat opacity-70 sm:w-[580px] sm:opacity-90 md:w-[740px] md:opacity-100 lg:w-[940px] xl:w-[1140px]"
            style={{
              backgroundImage: "url('/images/admin-bg-canvas.jpg')",
              backgroundSize: "100% auto",
            }}
          />
        </div>

        {/* Layer 2: Ombak Seigaiha sudut kanan bawah (selalu proporsional di dasar halaman) */}
        <div
          aria-hidden="true"
          className="no-print pointer-events-none absolute right-0 bottom-0 z-0 h-[64px] w-[160px] overflow-hidden opacity-85 sm:h-[80px] sm:w-[210px] lg:h-[92px] lg:w-[245px]"
        >
          <svg viewBox="0 0 220 84" fill="none" className="h-full w-full">
            {[
              { cx: 210, cy: 36, r: 28 },
              { cx: 162, cy: 52, r: 28 },
              { cx: 196, cy: 62, r: 27 },
              { cx: 118, cy: 68, r: 26 },
              { cx: 158, cy: 76, r: 26 },
              { cx: 74, cy: 80, r: 24 },
              { cx: 212, cy: 84, r: 26 },
              { cx: 120, cy: 86, r: 25 },
            ].map((w, idx) => (
              <g key={idx} stroke="#E47169" strokeLinecap="round">
                <circle cx={w.cx} cy={w.cy} r={w.r} fill="#FDF6F4" strokeWidth="1.7" />
                <circle cx={w.cx} cy={w.cy} r={w.r * 0.72} strokeWidth="1.5" />
                <circle cx={w.cx} cy={w.cy} r={w.r * 0.45} strokeWidth="1.4" />
              </g>
            ))}
          </svg>
        </div>

        <header className="no-print relative z-20 flex h-14 items-center justify-between gap-2 bg-transparent px-3.5 sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            {/* Tombol Menu Branded untuk Mobile & iPad / iPad Pro Portrait */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-[#F0D9D2] bg-white py-1.5 pr-3 pl-1.5 text-xs font-bold text-[#252525] shadow-[0_3px_12px_rgba(120,40,30,0.09)] transition hover:border-[#C91F28] hover:bg-[#FFF8F6] active:scale-[0.97] xl:hidden"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-[#DF252D] to-[#B7141C] font-sans text-[10px] font-extrabold tracking-tight text-white shadow-xs">
                PN
              </span>
              <svg
                width="16"
                height="14"
                viewBox="0 0 16 14"
                fill="none"
                aria-hidden="true"
                className="shrink-0 text-[#C91F28] transition-transform group-hover:translate-x-0.5"
              >
                <path
                  d="M1.5 2H14.5M1.5 7H10.5M1.5 12H13"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <span className="hidden sm:inline">Menu</span>
            </button>

            <span className="hidden truncate text-[13px] font-medium text-[#5E4E4B] md:inline">
              Panel Admin · Kedai Penuh Nikmat Galaxy
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5 lg:gap-3">
            {/* Shortcut Buka / Tutup Restoran (pill putih elevated dengan switch hijau) */}
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full border bg-white px-2.5 py-1 text-[11px] font-bold shadow-[0_3px_12px_rgba(120,40,30,0.08)] transition sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-xs",
                isOpen
                  ? "border-[#E3EFE8] text-[#1D8C53]"
                  : "border-red-200 text-[#C91F28]",
              )}
            >
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  isOpen ? "bg-[#22B567]" : "bg-[#C91F28]",
                )}
              />
              <span className="whitespace-nowrap">
                {isOpen ? "Resto Buka" : "Resto Tutup"}
              </span>
              <Switch
                checked={isOpen}
                disabled={togglingOpen}
                onCheckedChange={handleToggleRequest}
                aria-label="Ubah status buka atau tutup restoran"
              />
            </div>

            <Link
              href="/"
              target="_blank"
              className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[#252525] transition hover:bg-white/80 hover:text-[#C91F28] md:inline-flex"
            >
              <span>Halaman Depan</span>
              <ExternalLink className="size-3.5" />
            </Link>

            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              loading={loggingOut}
              aria-label="Keluar dari panel admin"
              className="h-9 rounded-full border-[#EFE0DA] bg-white px-2.5 font-bold text-[#252525] shadow-[0_3px_10px_rgba(120,40,30,0.07)] hover:border-[#C91F28] hover:text-[#C91F28] sm:px-3.5"
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </header>

        <main className="relative z-10 mx-auto max-w-7xl px-3.5 pt-4 pb-16 sm:px-6 sm:pt-3 sm:pb-20 lg:px-8 lg:pt-2">{children}</main>
      </div>

      <ConfirmDialog
        open={confirmCloseOpen}
        onOpenChange={setConfirmCloseOpen}
        loading={togglingOpen}
        title="Tutup Restoran Sementara?"
        description="Pelanggan yang memindai QR meja masih bisa melihat menu, tetapi tidak dapat membuat pesanan baru sampai restoran dibuka kembali."
        confirmLabel="Ya, Tutup Restoran"
        onConfirm={() => applyOpenState(false)}
      />
    </div>
  );
}
