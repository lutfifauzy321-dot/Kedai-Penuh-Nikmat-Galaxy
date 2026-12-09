import Link from "next/link";
import { Clock, MapPin, Phone, QrCode, ShieldCheck, Store, UtensilsCrossed } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { getSettings } from "@/lib/settings";
import { Wordmark } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getSettings();
  const isDev = process.env.NODE_ENV !== "production";

  const demoTables = isDev
    ? await prisma.restaurantTable.findMany({
        where: { isActive: true, deletedAt: null },
        orderBy: { number: "asc" },
        take: 8,
        select: { id: true, number: true, name: true, location: true, capacity: true, token: true },
      })
    : [];

  return (
    <div className="min-h-dvh bg-background">
      {/* Header */}
      <header className="border-b bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Wordmark logoUrl={settings.logoUrl} />
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/cashier">Kasir</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin">Admin</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        {/* Hero */}
        <section className="rounded-3xl border bg-card p-6 shadow-xs sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <Badge variant="brand" className="mb-4 px-3 py-1 font-semibold">
                <QrCode className="size-3.5" /> Pemesanan Mandiri via QR Meja
              </Badge>
              <h1 className="font-display text-3xl leading-[1.15] font-extrabold tracking-[-0.02em] text-brand sm:text-4xl">
                {settings.restaurantName}
              </h1>
              <p className="mt-3 font-sans text-base font-normal leading-relaxed text-foreground/85">
                {settings.tagline ||
                  "Duduk santai di meja Anda, pindai kode QR yang tersedia, pilih hidangan favorit, dan bayar praktis tanpa perlu antre di kasir."}
              </p>

              <div className="mt-6 grid gap-2.5 font-sans text-sm font-normal leading-relaxed text-foreground/80">
                {settings.address && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-brand" />
                    <span>{settings.address}</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="inline-flex items-center gap-2">
                    <Clock className="size-4 text-brand" />
                    Jam buka {settings.openTime} – {settings.closeTime} WIB
                  </span>
                  {settings.phone && (
                    <span className="inline-flex items-center gap-2">
                      <Phone className="size-4 text-brand" />
                      {settings.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Cara Pesan */}
            <div className="rounded-2xl border bg-background p-5">
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-brand">
                Cara Memesan di Meja
              </h2>
              <ol className="mt-4 grid gap-3.5 text-sm">
                {[
                  { step: "1", title: "Scan QR Code di Meja", desc: "Buka kamera atau pemindai QR di smartphone Anda." },
                  { step: "2", title: "Pilih Makanan & Minuman", desc: "Atur level pedas, varian, topping, dan catatan pesanan." },
                  { step: "3", title: "Bayar via QRIS / Kasir", desc: "Pembayaran terverifikasi otomatis masuk ke antrean dapur." },
                  { step: "4", title: "Pantau Status Pesanan", desc: "Tunggu di meja hingga hidangan siap diantar." },
                ].map((item) => (
                  <li key={item.step} className="flex items-start gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-[#FFF6F6]">
                      {item.step}
                    </span>
                    <div>
                      <p className="font-semibold text-foreground">{item.title}</p>
                      <p className="font-normal leading-relaxed text-muted-foreground">{item.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Simulasi Scan QR Meja — hanya muncul di mode development untuk mempermudah pengujian */}
        {isDev && demoTables.length > 0 && (
          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-brand">
                  Pintasan Simulasi Scan QR Meja
                </h2>
                <p className="text-xs font-normal leading-relaxed text-muted-foreground">
                  Hanya tampil pada lingkungan development untuk menguji alur pelanggan per meja.
                </p>
              </div>
              <Badge variant="warning">Mode Development</Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {demoTables.map((t) => (
                <Link
                  key={t.id}
                  href={`/order/${t.token}`}
                  className="group rounded-xl border bg-card p-4 transition hover:border-brand hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-brand-tint text-sm font-extrabold text-brand">
                      {t.number}
                    </span>
                    <QrCode className="size-4 text-muted-foreground transition group-hover:text-brand" />
                  </div>
                  <p className="mt-3 font-bold group-hover:text-brand">{t.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.capacity} kursi{t.location ? ` · ${t.location}` : ""}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Portal Petugas */}
        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <Card>
            <CardContent className="flex items-start justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold">
                  <UtensilsCrossed className="size-4 text-brand" /> Dashboard Kasir
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pantau pesanan masuk secara real-time, konfirmasi pembayaran tunai, dan perbarui status dapur.
                </p>
              </div>
              <Button variant="soft" size="sm" asChild>
                <Link href="/cashier">Buka Kasir</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold">
                  <ShieldCheck className="size-4 text-brand" /> Admin Dashboard
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Kelola menu, kategori, QR meja, pengguna, pengaturan pajak, dan laporan penjualan restoran.
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin">Buka Admin</Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="bg-brand py-8 text-[#FFF6F6]">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:px-6 sm:text-left">
          <div className="flex items-center gap-2.5">
            <Store className="size-4 shrink-0 text-[#FFF6F6]" />
            <span className="font-display text-base font-bold tracking-[-0.01em]">
              {settings.restaurantName}
            </span>
          </div>
          <div className="text-xs font-normal leading-relaxed text-[#FFF6F6]/90">
            {settings.address ? `${settings.address} · ` : ""}
            Buka {settings.openTime} - {settings.closeTime} WIB
          </div>
        </div>
      </footer>
    </div>
  );
}
