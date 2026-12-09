"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChefHat, History, LayoutDashboard, LogOut } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/fetcher";
import type { Role } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Wordmark } from "@/components/shared/common";
import { RestaurantOpenToggle } from "@/components/shared/restaurant-open-toggle";

export function CashierShell({
  user,
  logoUrl,
  initialIsOpen,
  children,
}: {
  user: { name: string; email: string; role: Role };
  logoUrl?: string | null;
  initialIsOpen: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      toast.success("Berhasil keluar sesi kasir.");
      router.replace("/cashier/login");
      router.refresh();
    } catch {
      toast.error("Gagal keluar sesi.");
      setLoggingOut(false);
    }
  };

  const nav = [
    { href: "/cashier", label: "Pesanan Masuk", icon: ChefHat, active: pathname === "/cashier" },
    {
      href: "/cashier/history",
      label: "Riwayat Transaksi",
      icon: History,
      active: pathname.startsWith("/cashier/history"),
    },
  ];

  return (
    <div className="min-h-dvh bg-background">
      <header className="no-print sticky top-0 z-30 border-b bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/cashier">
              <Wordmark compact logoUrl={logoUrl} />
            </Link>

            <nav className="hidden items-center gap-1 sm:flex">
              {nav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition",
                      item.active
                        ? "bg-brand text-white shadow-xs"
                        : "text-foreground/75 hover:bg-muted",
                    )}
                  >
                    <Icon className="size-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <RestaurantOpenToggle
              initialIsOpen={initialIsOpen}
              endpoint="/api/cashier/restaurant-status"
            />
            {user.role === "ADMIN" && (
              <Button variant="outline" size="sm" asChild className="hidden md:inline-flex">
                <Link href="/admin">
                  <LayoutDashboard /> Panel Admin
                </Link>
              </Button>
            )}
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {user.name}
            </Badge>
            <Button variant="outline" size="sm" onClick={handleLogout} loading={loggingOut}>
              <LogOut />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>

        {/* Mobile Nav Bar */}
        <div className="flex border-t sm:hidden">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-bold",
                  item.active
                    ? "border-b-2 border-brand text-brand"
                    : "text-muted-foreground",
                )}
              >
                <Icon className="size-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
