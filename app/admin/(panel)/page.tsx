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
import {
  ArrowRight,
  ChefHat,
  QrCode,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { formatDateTime, formatNumber, formatRupiah } from "@/lib/utils";
import type { OrderStatusValue, PaymentStatusValue } from "@/lib/orders/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  PageHeader,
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

export default function AdminOverviewPage() {
  const today = getTodayLocalKey();
  const [from, setFrom] = useState(() => shiftDays(today, -6));
  const [to, setTo] = useState(today);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const query = `/api/admin/overview?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  const { data, isLoading, isValidating, error, refresh, reload } = useApi<OverviewResponse>(query, {
    refreshInterval: 15_000,
  });

  const applyPreset = (days: number) => {
    const t = getTodayLocalKey();
    setTo(t);
    setFrom(shiftDays(t, -(days - 1)));
  };

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const stats = data?.stats;

  return (
    <div>
      <PageHeader
        title="Dashboard Overview"
        description="Ringkasan performa operasional Kedai Penuh Nikmat Galaxy secara real-time."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={isValidating}>
            <RefreshCw className={isValidating ? "animate-spin" : ""} /> Segarkan
          </Button>
        }
      />

      {/* Statistik Utama */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Pendapatan Hari Ini"
          value={stats ? formatRupiah(stats.todayRevenue) : null}
          sub={stats ? `${stats.todayPaidOrders} transaksi lunas` : undefined}
          icon={Wallet}
          highlight
        />
        <StatCard
          label="Pesanan Hari Ini"
          value={stats ? formatNumber(stats.todayOrders) : null}
          sub={stats?.pendingCashOrders ? `${stats.pendingCashOrders} menunggu bayar tunai` : "Pesanan masuk hari ini"}
          icon={ReceiptText}
        />
        <StatCard
          label="Sedang Diproses"
          value={stats ? formatNumber(stats.processingOrders) : null}
          sub="Aktif di antrean kasir/dapur"
          icon={ChefHat}
        />
        <StatCard
          label="Total Menu Aktif"
          value={stats ? formatNumber(stats.activeMenus) : null}
          sub="Tampil di halaman QR meja"
          icon={UtensilsCrossed}
        />
        <StatCard
          label="Total Meja"
          value={stats ? `${stats.activeTables} / ${stats.totalTables}` : null}
          sub="Meja aktif siap scan QR"
          icon={QrCode}
        />
      </div>

      {/* Filter Tanggal Grafik */}
      <Card className="mt-6">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <TrendingUp className="size-4 text-brand" />
            <span>Periode Grafik &amp; Menu Terlaris</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1">
              <Button variant="secondary" size="sm" onClick={() => applyPreset(7)}>
                7 Hari
              </Button>
              <Button variant="secondary" size="sm" onClick={() => applyPreset(14)}>
                14 Hari
              </Button>
              <Button variant="secondary" size="sm" onClick={() => applyPreset(30)}>
                30 Hari
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                type="date"
                value={from}
                max={to}
                onChange={(e) => e.target.value && setFrom(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <span className="text-xs text-muted-foreground">s/d</span>
              <Input
                type="date"
                value={to}
                min={from}
                onChange={(e) => e.target.value && setTo(e.target.value)}
                className="h-8 w-36 text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Grafik Pendapatan & Jumlah Pesanan */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Grafik Pendapatan</CardTitle>
            <CardDescription>
              Total periode:{" "}
              <span className="font-bold text-foreground">
                {stats ? formatRupiah(stats.periodRevenue) : "-"}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#DB1A1A" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#DB1A1A" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(219,26,26,0.12)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#5C4B4B" }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#5C4B4B" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                    />
                    <Tooltip
                      formatter={(value: number) => [formatRupiah(value), "Pendapatan"]}
                      labelFormatter={(label) => `Tanggal ${label}`}
                      contentStyle={{ borderRadius: 12, borderColor: "rgba(219,26,26,0.16)", fontSize: 12 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#DB1A1A"
                      strokeWidth={2.5}
                      fill="url(#revFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Grafik Jumlah Pesanan</CardTitle>
            <CardDescription>
              Total pesanan periode:{" "}
              <span className="font-bold text-foreground">
                {stats ? `${formatNumber(stats.periodOrders)} pesanan` : "-"}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(219,26,26,0.12)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#5C4B4B" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5C4B4B" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(value: number) => [`${value} pesanan`, "Jumlah Pesanan"]}
                      labelFormatter={(label) => `Tanggal ${label}`}
                      contentStyle={{ borderRadius: 12, borderColor: "rgba(219,26,26,0.16)", fontSize: 12 }}
                    />
                    <Bar dataKey="orders" fill="#E54545" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transaksi Terbaru & Menu Terlaris */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Transaksi Terbaru</CardTitle>
              <CardDescription>Klik baris pesanan untuk melihat detail & riwayat status.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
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
                      className="cursor-pointer"
                      onClick={() => setSelectedOrderId(o.id)}
                    >
                      <TableCell>
                        <div className="font-bold">{o.orderNumber}</div>
                        <div className="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold">{o.tableName}</div>
                        {o.customerName && (
                          <div className="text-xs text-muted-foreground">{o.customerName}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={o.paymentStatus} simulated={o.isSimulated} />
                      </TableCell>
                      <TableCell>
                        <OrderStatusBadge status={o.status} />
                      </TableCell>
                      <TableCell className="tabular text-right font-bold">
                        {formatRupiah(o.total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Menu Terlaris</CardTitle>
              <CardDescription>Berdasarkan porsi terjual pada periode terpilih.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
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
              <ol className="grid gap-3">
                {data.topMenus.map((m, idx) => {
                  const maxQty = Math.max(1, data.topMenus[0]?.quantity ?? 1);
                  const pct = Math.round((m.quantity / maxQty) * 100);
                  return (
                    <li key={`${m.menuId}-${m.name}`} className="grid gap-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-semibold">
                          <span className="mr-2 inline-flex size-5 items-center justify-center rounded-full bg-brand-tint text-xs font-extrabold text-brand">
                            {idx + 1}
                          </span>
                          {m.name}
                        </span>
                        <span className="tabular shrink-0 text-xs font-bold text-muted-foreground">
                          {m.quantity} porsi · {formatRupiah(m.revenue)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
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

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  highlight,
}: {
  label: string;
  value: string | null;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? "border-brand bg-brand text-[#FFF6F6]" : undefined}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={
              highlight
                ? "text-[13px] font-medium text-[#FFF6F6]/90"
                : "text-[13px] font-medium text-muted-foreground"
            }
          >
            {label}
          </span>
          <div
            className={
              highlight
                ? "flex size-9 items-center justify-center rounded-xl bg-white/15 text-[#FFF6F6]"
                : "flex size-9 items-center justify-center rounded-xl bg-brand-tint text-brand"
            }
          >
            <Icon className="size-4" />
          </div>
        </div>
        {value === null ? (
          <Skeleton className="mt-3 h-8 w-28" />
        ) : (
          <p className="tabular-nums mt-3 font-sans text-[26px] leading-none font-bold tracking-tight">
            {value}
          </p>
        )}
        {sub && (
          <p
            className={
              highlight
                ? "mt-2 text-xs font-normal leading-normal text-[#FFF6F6]/85"
                : "mt-2 text-xs font-normal leading-normal text-muted-foreground"
            }
          >
            {sub}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
