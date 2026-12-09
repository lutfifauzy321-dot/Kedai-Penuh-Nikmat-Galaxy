"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  QrCode,
  ReceiptText,
  Settings,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { cn, getInitials } from "@/lib/utils";
import { apiFetch } from "@/lib/fetcher";
import { Wordmark } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Dialog, DialogTitle, SheetContent } from "@/components/ui/dialog";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Pesanan", icon: ReceiptText },
  { href: "/admin/menu", label: "Manajemen Menu", icon: UtensilsCrossed },
  { href: "/admin/categories", label: "Kategori Menu", icon: FolderKanban },
  { href: "/admin/tables", label: "Meja & QR Code", icon: QrCode },
  { href: "/admin/reports", label: "Laporan", icon: BarChart3 },
  { href: "/admin/users", label: "Pengguna", icon: Users },
  { href: "/admin/settings", label: "Pengaturan", icon: Settings },
];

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
    <nav className="grid gap-1 px-3 py-4">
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
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] transition-colors",
              active
                ? "bg-brand font-semibold text-[#FFF6F6] shadow-xs"
                : "font-medium text-foreground/80 hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4 shrink-0", active ? "text-white" : "text-muted-foreground")} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-background">
      {/* Sidebar Desktop */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-card lg:flex">
        <div className="flex h-16 items-center border-b px-5">
          <Link href="/admin">
            <Wordmark compact logoUrl={logoUrl} />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNav()}</div>

        <div className="border-t p-3">
          <Link
            href="/cashier"
            className="mb-2 flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-xs font-semibold text-foreground/80 transition hover:border-brand hover:text-brand"
          >
            <span>Buka Layar Kasir</span>
            <ExternalLink className="size-3.5" />
          </Link>

          <div className="flex items-center gap-2.5 rounded-xl bg-muted/60 p-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-xs font-extrabold text-brand">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold">{user.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Keluar"
              className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-card hover:text-destructive"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0">
          <DialogTitle className="sr-only">Navigasi Admin</DialogTitle>
          <div className="flex h-16 items-center border-b px-5">
            <Wordmark compact logoUrl={logoUrl} />
          </div>
          <div className="flex-1 overflow-y-auto">{renderNav(() => setMobileOpen(false))}</div>
          <div className="border-t p-3">
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-start text-destructive"
              loading={loggingOut}
              onClick={handleLogout}
            >
              <LogOut /> Keluar ({user.name})
            </Button>
          </div>
        </SheetContent>
      </Dialog>

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-card/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
            >
              <MenuIcon className="size-4" />
            </Button>
            <span className="text-[13px] font-medium text-muted-foreground">
              Panel Admin · Kedai Penuh Nikmat Galaxy
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Shortcut Buka / Tutup Restoran */}
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                isOpen
                  ? "border-emerald-200 bg-success-soft text-success"
                  : "border-red-200 bg-red-50 text-destructive",
              )}
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  isOpen ? "bg-success" : "bg-destructive",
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

            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/" target="_blank">
                Halaman Depan <ExternalLink className="size-3.5" />
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogout} loading={loggingOut}>
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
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
