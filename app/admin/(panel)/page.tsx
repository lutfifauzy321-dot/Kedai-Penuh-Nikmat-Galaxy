"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, TrendingUp } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { cn, formatDateTime, formatNumber, formatRupiah } from "@/lib/utils";
import type { OrderStatusValue, PaymentStatusValue } from "@/lib/orders/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/shared/common";
import { OrderDetailDialog } from "@/components/shared/order-detail-dialog";

interface OverviewResponse {
  range: { from: string; to: string };
  stats: {
    todayRevenue: number;
    todayOrders: number;
    todayPaidOrders: number;
    activeMenus: number;
    totalTables: number;
    activeTables: number;
    processingOrders: number;
    pendingCashOrders: number;
    periodRevenue: number;
    periodOrders: number;
  };
  chart: Array<{ date: string; label: string; revenue: number; orders: number; paidOrders: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    tableName: string;
    customerName: string | null;
    status: OrderStatusValue;
    total: number;
    paymentMethod: string;
    paymentStatus: PaymentStatusValue;
    isSimulated: boolean;
    createdAt: string;
  }>;
  topMenus: Array<{ menuId: number; name: string; quantity: number; revenue: number }>;
}

function getTodayLocalKey() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function shiftDays(dateKey: string, days: number) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return new Date(d.getTime() + days * 86400_000).toISOString().slice(0, 10);
}

/** 1. Ikon Trend Naik Putih Tebal (Kartu Pendapatan Hari Ini) */
function SolidTrendIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 16.5L9.2 10.3L13.4 14.5L21 6.9"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.2 6.9H21V12.7"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 2. Ikon Dokumen Solid Merah Coral (Kartu Pesanan Hari Ini) */
function SolidOrderDocIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.2 2.5H14.2L19.5 7.8V19.6C19.5 20.8 18.5 21.8 17.3 21.8H6.2C5 21.8 4 20.8 4 19.6V4.7C4 3.5 5 2.5 6.2 2.5Z"
        fill="currentColor"
      />
      <path d="M14.2 2.5V6.6C14.2 7.3 14.7 7.8 15.4 7.8H19.5L14.2 2.5Z" fill="#FFD5D1" />
      <rect x="7.2" y="9.8" width="5.2" height="1.8" rx="0.9" fill="#FFFFFF" />
      <rect x="7.2" y="13.2" width="9.1" height="1.8" rx="0.9" fill="#FFFFFF" />
      <rect x="7.2" y="16.6" width="7.2" height="1.8" rx="0.9" fill="#FFFFFF" />
    </svg>
  );
}

/** 3. Ikon Topi Koki Solid Oranye (Kartu Sedang Diproses) */
function SolidChefHatIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5.4 15.1C3.2 14.7 1.6 12.8 1.6 10.4C1.6 7.9 3.6 5.9 6.1 5.9C6.5 5.9 6.9 6 7.3 6.1C8.2 4.2 10 3 12 3C14 3 15.8 4.2 16.7 6.1C17.1 6 17.5 5.9 17.9 5.9C20.4 5.9 22.4 7.9 22.4 10.4C22.4 12.8 20.8 14.7 18.6 15.1V17.3H5.4V15.1Z"
        fill="currentColor"
      />
      <rect x="5.4" y="18.3" width="13.2" height="2.7" rx="1.2" fill="currentColor" />
    </svg>
  );
}

/** 4. Ikon Garpu & Sendok Bersilang Solid Ungu (Kartu Total Menu Aktif) */
function SolidCutleryIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {/* Sendok (kanan atas ke kiri bawah) */}
      <g transform="rotate(45 12 12)">
        <ellipse cx="12" cy="5.8" rx="3.1" ry="4.1" fill="currentColor" />
        <rect x="10.75" y="9" width="2.5" height="13.2" rx="1.25" fill="currentColor" />
      </g>
      {/* Garpu (kiri atas ke kanan bawah) */}
      <g transform="rotate(-45 12 12)">
        <rect x="9.1" y="1.8" width="1.45" height="6.1" rx="0.72" fill="currentColor" />
        <rect x="11.27" y="1.8" width="1.45" height="6.1" rx="0.72" fill="currentColor" />
        <rect x="13.45" y="1.8" width="1.45" height="6.1" rx="0.72" fill="currentColor" />
        <path
          d="M9.1 6.4H14.9V7.5C14.9 9.1 13.7 10.3 12 10.3C10.3 10.3 9.1 9.1 9.1 7.5V6.4Z"
          fill="currentColor"
        />
        <rect x="10.75" y="9.5" width="2.5" height="12.7" rx="1.25" fill="currentColor" />
      </g>
    </svg>
  );
}

/** 5. Ikon Meja Makan & 2 Kursi Solid Hijau (Kartu Total Meja) */
function SolidDiningTableIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {/* Permukaan meja + 2 kaki */}
      <rect x="5.5" y="9.2" width="13" height="2.6" rx="1.2" fill="currentColor" />
      <rect x="8.2" y="11.2" width="2.1" height="8.6" rx="1" fill="currentColor" />
      <rect x="13.7" y="11.2" width="2.1" height="8.6" rx="1" fill="currentColor" />
      {/* Kursi kiri */}
      <rect x="2" y="5.8" width="2.1" height="14" rx="1" fill="currentColor" />
      <rect x="2" y="13.2" width="4.8" height="2.2" rx="1" fill="currentColor" />
      <rect x="4.8" y="14.4" width="2" height="5.4" rx="1" fill="currentColor" />
      {/* Kursi kanan */}
      <rect x="19.9" y="5.8" width="2.1" height="14" rx="1" fill="currentColor" />
      <rect x="17.2" y="13.2" width="4.8" height="2.2" rx="1" fill="currentColor" />
      <rect x="17.2" y="14.4" width="2" height="5.4" rx="1" fill="currentColor" />
    </svg>
  );
}

type StatCardTone = "crimson" | "rose" | "amber" | "lavender" | "mint";

export default function AdminOverviewPage() {
  const today = getTodayLocalKey();
  const [from, setFrom] = useState(() => shiftDays(today, -6));
  const [to, setTo] = useState(today);
  const [activePreset, setActivePreset] = useState<7 | 14 | 30 | null>(7);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const query = `/api/admin/overview?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  const { data, isLoading, error, refresh, reload } = useApi<OverviewResponse>(query, {
    refreshInterval: 15_000,
  });

  const applyPreset = (days: 7 | 14 | 30) => {
    const t = getTodayLocalKey();
    setTo(t);
    setFrom(shiftDays(t, -(days - 1)));
    setActivePreset(days);
  };

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const stats = data?.stats;

  return (
    <div>
      {/* Header Dua Warna + Garis Aksen Merah */}
      <div className="mb-5 sm:mb-6">
        <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em] text-[#252525] sm:text-[32px] lg:text-[34px]">
          Dashboard <span className="text-[#C91F28]">Overview</span>
        </h1>
        <p className="mt-1 font-sans text-xs font-normal leading-relaxed text-[#5E4E4B] sm:text-sm">
          Ringkasan performa operasional Kedai Penuh Nikmat Galaxy secara real-time.
        </p>
        <div className="mt-2.5 h-[3px] w-9 rounded-full bg-[#C91F28] sm:mt-3" />
      </div>

      {/* 5 Kartu Statistik Utama simetris tanpa ruang kosong (Mobile: 1 penuh + 2x2; iPad: 2 atas + 3 bawah; Desktop xl: 5 sejajar) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-6 xl:grid-cols-5">
        <StatCard
          label="Pendapatan Hari Ini"
          value={stats ? formatRupiah(stats.todayRevenue) : null}
          sub={stats ? `${stats.todayPaidOrders} transaksi lunas` : undefined}
          icon={SolidTrendIcon}
          tone="crimson"
          className="col-span-2 md:col-span-3 xl:col-span-1"
        />
        <StatCard
          label="Pesanan Hari Ini"
          value={stats ? formatNumber(stats.todayOrders) : null}
          sub={
            stats?.pendingCashOrders
              ? `${stats.pendingCashOrders} menunggu bayar tunai`
              : "Pesanan masuk hari ini"
          }
          icon={SolidOrderDocIcon}
          tone="rose"
          className="md:col-span-3 xl:col-span-1"
        />
        <StatCard
          label="Sedang Diproses"
          value={stats ? formatNumber(stats.processingOrders) : null}
          sub="Aktif di antrean kasir/dapur"
          icon={SolidChefHatIcon}
          tone="amber"
          className="md:col-span-2 xl:col-span-1"
        />
        <StatCard
          label="Total Menu Aktif"
          value={stats ? formatNumber(stats.activeMenus) : null}
          sub="Tampil di halaman QR meja"
          icon={SolidCutleryIcon}
          tone="lavender"
          className="md:col-span-2 xl:col-span-1"
        />
        <StatCard
          label="Total Meja"
          value={stats ? `${stats.activeTables} / ${stats.totalTables}` : null}
          sub="Meja aktif siap scan QR"
          icon={SolidDiningTableIcon}
          tone="mint"
          className="md:col-span-2 xl:col-span-1"
        />
      </div>

      {/* Panel Terpadu: Filter Periode + Grafik Pendapatan & Jumlah Pesanan */}
      <section className="mt-5 rounded-[22px] border border-[#F3E4DE] bg-white/95 p-4 shadow-[0_10px_30px_rgba(140,45,35,0.06)] sm:mt-6 sm:rounded-[26px] sm:p-6">
        {/* Baris Filter Periode (responsif HP, iPad, iPad Pro, Desktop tanpa meluber) */}
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 font-display text-[15.5px] font-bold tracking-[-0.015em] text-[#252525] sm:text-[16.5px]">
            <TrendingUp className="size-4 shrink-0 text-[#C91F28]" />
            <span>Periode Grafik &amp; Menu Terlaris</span>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {([7, 14, 30] as const).map((days) => {
                const isActive = activePreset === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => applyPreset(days)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                      isActive
                        ? "bg-gradient-to-r from-[#DC232B] to-[#C2171F] text-white shadow-[0_4px_12px_rgba(201,31,40,0.28)]"
                        : "bg-[#FAF1EE] text-[#4A3B39] hover:bg-[#F5E3DD]",
                    )}
                  >
                    {days} Hari
                  </button>
                );
              })}
            </div>

            <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:flex sm:w-auto">
              <div className="min-w-0 sm:w-[172px]">
                <DatePicker
                  value={from}
                  max={to}
                  prefixLabel="Dari"
                  aria-label="Dari tanggal"
                  onChange={(val) => {
                    if (val) {
                      setFrom(val);
                      setActivePreset(null);
                    }
                  }}
                  className="h-9 px-3"
                />
              </div>
              <span className="text-center text-xs font-medium text-[#8A7671]">s/d</span>
              <div className="min-w-0 sm:w-[188px]">
                <DatePicker
                  value={to}
                  min={from}
                  prefixLabel="Sampai"
                  align="right"
                  aria-label="Sampai tanggal"
                  onChange={(val) => {
                    if (val) {
                      setTo(val);
                      setActivePreset(null);
                    }
                  }}
                  className="h-9 px-3"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 2 Kartu Grafik Berdampingan (1 kolom di HP, 2 kolom rapi di iPad, iPad Pro & Desktop) */}
        <div className="mt-4 grid gap-4 sm:mt-5 sm:gap-5 md:grid-cols-2">
          {/* Grafik Pendapatan */}
          <div className="min-w-0 rounded-2xl border border-[#F4E7E2] bg-gradient-to-b from-[#FFF7F5] to-white p-4 shadow-[0_2px_12px_rgba(140,45,35,0.03)] sm:p-5">
            <div className="mb-3 sm:mb-4">
              <div className="flex items-center gap-2">
                <span className="flex size-5 items-center justify-center rounded-md bg-[#DC232B] text-white shadow-xs">
                  <SolidTrendIcon className="size-3.5" />
                </span>
                <h2 className="font-display text-[15.5px] font-bold tracking-[-0.015em] text-[#252525] sm:text-[16px]">
                  Grafik Pendapatan
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#7D6A66]">
                Total periode:{" "}
                <span className="tabular-nums font-extrabold text-[#252525]">
                  {stats ? formatRupiah(stats.periodRevenue) : "-"}
                </span>
              </p>
            </div>

            {isLoading || !data ? (
              <Skeleton className="h-52 w-full rounded-xl sm:h-60" />
            ) : (
              <div className="h-52 w-full sm:h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.chart} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#DC232B" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#DC232B" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3E5E0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11.5, fill: "#6B5A57" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#6B5A57" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                    />
                    <Tooltip
                      formatter={(value: number) => [formatRupiah(value), "Pendapatan"]}
                      labelFormatter={(label) => `Tanggal ${label}`}
                      contentStyle={{
                        borderRadius: 14,
                        borderColor: "#F0DFD9",
                        boxShadow: "0 8px 24px rgba(120,40,30,0.08)",
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#C91F28"
                      strokeWidth={2.5}
                      fill="url(#revFill)"
                      dot={(dotProps) => {
                        const val = Number(dotProps.value ?? 0);
                        if (!val || typeof dotProps.cx !== "number" || typeof dotProps.cy !== "number") {
                          return <g key={dotProps.key} />;
                        }
                        return (
                          <circle
                            key={dotProps.key}
                            cx={dotProps.cx}
                            cy={dotProps.cy}
                            r={4.5}
                            fill="#C91F28"
                            stroke="#FFFFFF"
                            strokeWidth={2}
                          />
                        );
                      }}
                      activeDot={{ r: 6, fill: "#C91F28", stroke: "#FFFFFF", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Grafik Jumlah Pesanan */}
          <div className="min-w-0 rounded-2xl border border-[#F4E7E2] bg-gradient-to-b from-[#FFFDFC] to-white p-4 shadow-[0_2px_12px_rgba(140,45,35,0.03)] sm:p-5">
            <div className="mb-3 sm:mb-4">
              <div className="flex items-center gap-2">
                <svg viewBox="0 0 18 18" fill="none" className="size-4 shrink-0" aria-hidden="true">
                  <rect x="1.5" y="9.5" width="3.5" height="7" rx="1.2" fill="#E35558" />
                  <rect x="7.2" y="3" width="3.5" height="13.5" rx="1.2" fill="#C91F28" />
                  <rect x="13" y="6.5" width="3.5" height="10" rx="1.2" fill="#DC2E35" />
                </svg>
                <h2 className="font-display text-[15.5px] font-bold tracking-[-0.015em] text-[#252525] sm:text-[16px]">
                  Grafik Jumlah Pesanan
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#7D6A66]">
                Total pesanan periode:{" "}
                <span className="tabular-nums font-extrabold text-[#252525]">
                  {stats ? `${formatNumber(stats.periodOrders)} pesanan` : "-"}
                </span>
              </p>
            </div>

            {isLoading || !data ? (
              <Skeleton className="h-52 w-full rounded-xl sm:h-60" />
            ) : (
              <div className="h-52 w-full sm:h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.chart} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="orderBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F24C50" />
                        <stop offset="100%" stopColor="#C91F28" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3E5E0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11.5, fill: "#6B5A57" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#6B5A57" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value: number) => [`${value} pesanan`, "Jumlah Pesanan"]}
                      labelFormatter={(label) => `Tanggal ${label}`}
                      contentStyle={{
                        borderRadius: 14,
                        borderColor: "#F0DFD9",
                        boxShadow: "0 8px 24px rgba(120,40,30,0.08)",
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="orders"
                      fill="url(#orderBarGrad)"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Transaksi Terbaru & Menu Terlaris (1 kolom lega di HP, iPad Mini & iPad Pro Portrait; 2 kolom di iPad Pro Landscape & Desktop) */}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.65fr_1fr]">
        <Card className="min-w-0 overflow-hidden rounded-[24px] border-[#F3E4DE] bg-white/95 shadow-[0_8px_24px_rgba(140,45,35,0.05)]">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="text-[17px] text-[#252525]">
                Transaksi Terbaru
              </CardTitle>
              <CardDescription>
                Klik baris pesanan untuk melihat detail &amp; riwayat status.
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full text-[#C91F28] hover:bg-[#FFF0EC] hover:text-[#C91F28]"
              asChild
            >
              <Link href="/admin/orders">
                Lihat Semua <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading || !data ? (
              <div className="grid gap-2 p-5">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : data.recentOrders.length === 0 ? (
              <EmptyState
                title="Belum ada transaksi"
                description="Pesanan pelanggan dari QR meja akan muncul secara otomatis di sini."
              />
            ) : (
              <>
                {/* Mobile Card List (ramah sentuh tanpa scroll horizontal) */}
                <div className="divide-y divide-[#F3E4DE] md:hidden">
                  {data.recentOrders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setSelectedOrderId(o.id)}
                      className="flex w-full flex-col gap-2 px-4 py-3.5 text-left transition hover:bg-[#FFF8F6]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#252525]">{o.orderNumber}</p>
                          <p className="text-[11.5px] text-[#7D6A66]">
                            {o.tableName}
                            {o.customerName ? ` · ${o.customerName}` : ""} ·{" "}
                            {formatDateTime(o.createdAt)}
                          </p>
                        </div>
                        <span className="tabular-nums shrink-0 text-sm font-extrabold text-[#C91F28]">
                          {formatRupiah(o.total)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PaymentStatusBadge status={o.paymentStatus} simulated={o.isSimulated} />
                        <OrderStatusBadge status={o.status} />
                      </div>
                    </button>
                  ))}
                </div>

                {/* iPad & Desktop Table */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pesanan</TableHead>
                        <TableHead>Meja</TableHead>
                        <TableHead>Pembayaran</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.recentOrders.map((o) => (
                        <TableRow
                          key={o.id}
                          className="cursor-pointer transition-colors hover:bg-[#FFF8F6]"
                          onClick={() => setSelectedOrderId(o.id)}
                        >
                          <TableCell>
                            <div className="font-bold text-[#252525]">{o.orderNumber}</div>
                            <div className="text-xs text-[#7D6A66]">{formatDateTime(o.createdAt)}</div>
                          </TableCell>
                          <TableCell>
                            <div className="font-semibold text-[#252525]">{o.tableName}</div>
                            {o.customerName && (
                              <div className="text-xs text-[#7D6A66]">{o.customerName}</div>
                            )}
                          </TableCell>
                          <TableCell>
                            <PaymentStatusBadge status={o.paymentStatus} simulated={o.isSimulated} />
                          </TableCell>
                          <TableCell>
                            <OrderStatusBadge status={o.status} />
                          </TableCell>
                          <TableCell className="tabular-nums text-right font-bold text-[#252525]">
                            {formatRupiah(o.total)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-[24px] border-[#F3E4DE] bg-white/95 shadow-[0_8px_24px_rgba(140,45,35,0.05)]">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="text-[17px] text-[#252525]">
                Menu Terlaris
              </CardTitle>
              <CardDescription>Berdasarkan porsi terjual pada periode terpilih.</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full text-[#C91F28] hover:bg-[#FFF0EC] hover:text-[#C91F28]"
              asChild
            >
              <Link href="/admin/reports">Laporan</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="grid gap-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : data.topMenus.length === 0 ? (
              <EmptyState
                title="Belum ada penjualan"
                description="Belum ada transaksi lunas pada rentang tanggal ini."
                className="py-10"
              />
            ) : (
              <ol className="grid gap-3.5">
                {data.topMenus.map((m, idx) => {
                  const maxQty = Math.max(1, data.topMenus[0]?.quantity ?? 1);
                  const pct = Math.round((m.quantity / maxQty) * 100);
                  return (
                    <li key={`${m.menuId}-${m.name}`} className="grid gap-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-semibold text-[#252525]">
                          <span className="mr-2 inline-flex size-5 items-center justify-center rounded-full bg-[#FDECE9] text-xs font-extrabold text-[#C91F28]">
                            {idx + 1}
                          </span>
                          {m.name}
                        </span>
                        <span className="tabular-nums shrink-0 text-xs font-bold text-[#7D6A66]">
                          {m.quantity} porsi · {formatRupiah(m.revenue)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#FAF1EE]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#E6393F] to-[#C91F28]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <OrderDetailDialog
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
        role="ADMIN"
        onUpdated={refresh}
      />
    </div>
  );
}

const TONE_STYLES: Record<
  StatCardTone,
  {
    card: string;
    iconBg: string;
    label: string;
    value: string;
    sub: string;
    waves?: {
      back: string;
      mid: string;
      front: string;
      highlight: string;
    };
  }
> = {
  crimson: {
    card: "border-white/25 bg-gradient-to-br from-[#F04448] via-[#CE1922] to-[#9B0A12] text-white shadow-[0_14px_30px_-6px_rgba(201,31,40,0.34)] ring-1 ring-inset ring-white/25",
    iconBg:
      "bg-gradient-to-br from-white/40 via-white/25 to-white/15 text-white ring-1 ring-white/30 shadow-[0_4px_12px_rgba(140,15,22,0.18)]",
    label: "text-[#FFF6F3]/95",
    value: "text-white",
    sub: "text-[#FFF6F3]/85",
  },
  rose: {
    card: "border-[#F5E6E3] bg-white shadow-[0_10px_26px_-6px_rgba(145,45,35,0.08)]",
    iconBg: "bg-gradient-to-br from-[#FDECE9] to-[#FAD3CD] text-[#E03B3D]",
    label: "text-[#2A2020]",
    value: "text-[#1A1313]",
    sub: "text-[#7A6A67]",
    waves: {
      back: "#FDE8E4",
      mid: "#FACCC4",
      front: "#F6B5AA",
      highlight: "#FFF6F4",
    },
  },
  amber: {
    card: "border-[#F6E9DC] bg-white shadow-[0_10px_26px_-6px_rgba(145,45,35,0.08)]",
    iconBg: "bg-gradient-to-br from-[#FEF0DA] to-[#FBD9AC] text-[#EB8824]",
    label: "text-[#2A2020]",
    value: "text-[#1A1313]",
    sub: "text-[#7A6A67]",
    waves: {
      back: "#FEEFD8",
      mid: "#FDD8AE",
      front: "#FBC284",
      highlight: "#FFF9F0",
    },
  },
  lavender: {
    card: "border-[#EDE5F8] bg-white shadow-[0_10px_26px_-6px_rgba(145,45,35,0.08)]",
    iconBg: "bg-gradient-to-br from-[#F4ECFE] to-[#E4D1FA] text-[#914EDB]",
    label: "text-[#2A2020]",
    value: "text-[#1A1313]",
    sub: "text-[#7A6A67]",
    waves: {
      back: "#F2EAFF",
      mid: "#E0CEFC",
      front: "#CEB5F8",
      highlight: "#FAF7FF",
    },
  },
  mint: {
    card: "border-[#E1F1E8] bg-white shadow-[0_10px_26px_-6px_rgba(145,45,35,0.08)]",
    iconBg: "bg-gradient-to-br from-[#E4F9ED] to-[#C2EED6] text-[#1F9E5A]",
    label: "text-[#2A2020]",
    value: "text-[#1A1313]",
    sub: "text-[#7A6A67]",
    waves: {
      back: "#E2F8EC",
      mid: "#C0EED5",
      front: "#A0E4C0",
      highlight: "#F4FDF8",
    },
  },
};

/** Gelombang pita sutra pastel berlapis di kanan bawah kartu KPI (sesuai referensi) */
function CardSilkWaves({
  tone,
  colors,
}: {
  tone: Exclude<StatCardTone, "crimson">;
  colors: NonNullable<(typeof TONE_STYLES)[StatCardTone]["waves"]>;
}) {
  const gradBack = `kpiWaveBack-${tone}`;
  const gradMid = `kpiWaveMid-${tone}`;
  const gradFront = `kpiWaveFront-${tone}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 150"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        <linearGradient id={gradBack} x1="0.2" y1="1" x2="1" y2="0.1">
          <stop offset="0%" stopColor={colors.back} stopOpacity="0.18" />
          <stop offset="55%" stopColor={colors.mid} stopOpacity="0.52" />
          <stop offset="100%" stopColor={colors.front} stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id={gradMid} x1="0.15" y1="1" x2="1" y2="0.2">
          <stop offset="0%" stopColor={colors.back} stopOpacity="0.28" />
          <stop offset="50%" stopColor={colors.mid} stopOpacity="0.68" />
          <stop offset="100%" stopColor={colors.front} stopOpacity="0.78" />
        </linearGradient>
        <linearGradient id={gradFront} x1="0.3" y1="1" x2="1" y2="0.35">
          <stop offset="0%" stopColor={colors.mid} stopOpacity="0.35" />
          <stop offset="100%" stopColor={colors.front} stopOpacity="0.88" />
        </linearGradient>
      </defs>

      {/* Lapisan gelombang sutra lembut paling belakang */}
      <path
        d="M 55 150 C 98 136, 128 96, 174 78 C 204 66, 224 58, 240 42 L 240 150 Z"
        fill={`url(#${gradBack})`}
      />

      {/* Lapisan pita sutra tengah yang mengalir melengkung */}
      <path
        d="M 88 150 C 122 140, 150 108, 186 96 C 210 88, 226 78, 240 62 L 240 150 Z"
        fill={`url(#${gradMid})`}
      />

      {/* Kilau tipis sutra di tepi atas pita tengah */}
      <path
        d="M 92 149 C 125 138, 152 108, 186 96 C 210 88, 226 78, 240 62"
        fill="none"
        stroke={colors.highlight}
        strokeWidth="2.2"
        strokeOpacity="0.85"
      />

      {/* Lapisan gelombang aksen sudut kanan bawah */}
      <path
        d="M 132 150 C 160 144, 184 126, 208 118 C 222 113, 232 106, 240 94 L 240 150 Z"
        fill={`url(#${gradFront})`}
      />
    </svg>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
  className,
}: {
  label: string;
  value: string | null;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: StatCardTone;
  className?: string;
}) {
  const style = TONE_STYLES[tone];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[20px] border p-4 transition-transform duration-200 hover:-translate-y-0.5 sm:rounded-[22px] sm:px-[18px] sm:py-[18px]",
        style.card,
        className,
      )}
    >
      {/* Kilau glossy merah muda di kiri atas kartu crimson */}
      {tone === "crimson" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at 14% 8%, rgba(255,205,205,0.52) 0%, rgba(255,150,150,0.16) 38%, transparent 66%)",
          }}
        />
      )}

      {/* Gelombang pita sutra pastel berlapis untuk kartu 2-5 */}
      {tone !== "crimson" && style.waves && (
        <CardSilkWaves tone={tone} colors={style.waves} />
      )}

      {/* Watermark grafik batang naik di pojok kanan bawah kartu crimson */}
      {tone === "crimson" && (
        <svg
          aria-hidden="true"
          viewBox="0 0 132 86"
          fill="none"
          className="pointer-events-none absolute right-2 bottom-0 h-[78px] w-[126px] opacity-[0.28]"
        >
          <defs>
            <linearGradient id="kpiBarFade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          <rect x="6" y="56" width="11" height="30" rx="3" fill="url(#kpiBarFade)" />
          <rect x="23" y="45" width="11" height="41" rx="3" fill="url(#kpiBarFade)" />
          <rect x="40" y="51" width="11" height="35" rx="3" fill="url(#kpiBarFade)" />
          <rect x="57" y="34" width="11" height="52" rx="3" fill="url(#kpiBarFade)" />
          <rect x="74" y="25" width="11" height="61" rx="3" fill="url(#kpiBarFade)" />
          <rect x="91" y="15" width="11" height="71" rx="3" fill="url(#kpiBarFade)" />
          <rect x="108" y="4" width="11" height="82" rx="3" fill="url(#kpiBarFade)" />
        </svg>
      )}

      <div className="relative z-10">
        <div
          className={cn(
            "flex size-11 items-center justify-center rounded-full sm:size-[46px]",
            style.iconBg,
          )}
        >
          <Icon className="size-[23px] sm:size-[25px]" />
        </div>

        <p className={cn("mt-3 text-[13px] font-bold tracking-[-0.01em]", style.label)}>
          {label}
        </p>

        {value === null ? (
          <Skeleton className={cn("mt-1.5 h-8 w-24", tone === "crimson" && "bg-white/25")} />
        ) : (
          <p
            className={cn(
              "tabular-nums mt-1 font-sans text-[24px] leading-[1.1] font-extrabold tracking-tight sm:text-[28px]",
              style.value,
            )}
          >
            {value}
          </p>
        )}

        {sub && (
          <p className={cn("mt-1.5 text-[11.5px] font-medium leading-snug", style.sub)}>
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}
