"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CreditCard, Download, FileSpreadsheet, TrendingUp, Trophy } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { cn, formatDateTime, formatNumber, formatRupiah } from "@/lib/utils";
import type { OrderStatusValue } from "@/lib/orders/status";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, OrderStatusBadge, PageHeader } from "@/components/shared/common";
import { OrderDetailDialog } from "@/components/shared/order-detail-dialog";

type Granularity = "daily" | "weekly" | "monthly";

interface ReportsResponse {
  range: { from: string; to: string; granularity: Granularity };
  summary: {
    paidOrdersCount: number;
    cancelledCount: number;
    grossRevenue: number;
    netSubtotal: number;
    totalTax: number;
    totalService: number;
    simulatedRevenue: number;
    averageOrderValue: number;
  };
  series: Array<{
    key: string;
    label: string;
    orders: number;
    revenue: number;
    subtotal: number;
    tax: number;
  }>;
  paymentRecap: Array<{
    code: string;
    name: string;
    count: number;
    total: number;
    simulatedCount: number;
  }>;
  topMenus: Array<{ menuId: number; name: string; quantity: number; revenue: number }>;
  transactions: Array<{
    id: string;
    orderNumber: string;
    tableName: string;
    customerName: string | null;
    status: OrderStatusValue;
    paymentMethodCode: string;
    paymentMethodName: string;
    isSimulated: boolean;
    subtotal: number;
    serviceChargeAmount: number;
    taxAmount: number;
    total: number;
    paidAt: string;
  }>;
}

function todayWibKey() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function shiftDays(dateKey: string, days: number) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return new Date(d.getTime() + days * 86400_000).toISOString().slice(0, 10);
}

export default function AdminReportsPage() {
  const today = todayWibKey();
  const [from, setFrom] = useState(() => shiftDays(today, -29));
  const [to, setTo] = useState(today);
  const [activePreset, setActivePreset] = useState<1 | 7 | 30 | 90 | null>(30);
  const [granularity, setGranularity] = useState<Granularity>("daily");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const queryParams = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&granularity=${granularity}`;
  const { data, isLoading, error, reload, refresh } = useApi<ReportsResponse>(
    `/api/admin/reports?${queryParams}`,
  );

  const applyPreset = (days: 1 | 7 | 30 | 90) => {
    const t = todayWibKey();
    setTo(t);
    setFrom(shiftDays(t, -(days - 1)));
    setActivePreset(days);
  };

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const summary = data?.summary;

  return (
    <div>
      <PageHeader
        title="Laporan Penjualan & Keuangan"
        description="Analisis pendapatan harian, mingguan, bulanan, rekap metode pembayaran, dan menu terlaris."
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="rounded-full border-[#F3D8D4] bg-white px-5 font-bold text-[#C91F28] shadow-[0_6px_18px_rgba(120,20,25,0.16)] hover:border-[#C91F28] hover:bg-[#FFF5F3] hover:text-[#A8161E]"
              >
                <Download /> Export CSV / Excel
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Pilih Jenis Laporan (CSV UTF-8 Excel)</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href={`/api/admin/reports/export?type=transactions&${queryParams}`} download>
                  <FileSpreadsheet /> Daftar Transaksi Lengkap (.csv)
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={`/api/admin/reports/export?type=period&${queryParams}`} download>
                  <TrendingUp /> Rekap Pendapatan Periode (.csv)
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={`/api/admin/reports/export?type=top_menus&${queryParams}`} download>
                  <Trophy /> Laporan Menu Terlaris (.csv)
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      {/* Filter Bar */}
      <Card className="mb-6">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <Tabs value={granularity} onValueChange={(v) => setGranularity(v as Granularity)}>
            <TabsList className="w-full sm:w-auto">
              <TabsTrigger value="daily" className="flex-1 sm:flex-initial">Harian</TabsTrigger>
              <TabsTrigger value="weekly" className="flex-1 sm:flex-initial">Mingguan</TabsTrigger>
              <TabsTrigger value="monthly" className="flex-1 sm:flex-initial">Bulanan</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { days: 1, label: "Hari Ini" },
                  { days: 7, label: "7 Hari" },
                  { days: 30, label: "30 Hari" },
                  { days: 90, label: "90 Hari" },
                ] as const
              ).map((preset) => {
                const isActive = activePreset === preset.days;
                return (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() => applyPreset(preset.days)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                      isActive
                        ? "bg-gradient-to-r from-[#DC232B] to-[#C2171F] text-white shadow-[0_4px_12px_rgba(201,31,40,0.28)]"
                        : "bg-[#FAF1EE] text-[#4A3B39] hover:bg-[#F5E3DD]",
                    )}
                  >
                    {preset.label}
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
        </CardContent>
      </Card>

      {/* Ringkasan Angka */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-white/25 bg-gradient-to-br from-[#F04448] via-[#CE1922] to-[#9B0A12] text-white shadow-[0_14px_30px_-6px_rgba(201,31,40,0.34)] ring-1 ring-inset ring-white/25">
          <CardContent className="p-5">
            <p className="text-xs font-semibold text-[#FFF6F3]/90">Total Pendapatan Kotor</p>
            {isLoading || !summary ? (
              <Skeleton className="mt-2 h-8 w-36 bg-white/25" />
            ) : (
              <p className="tabular-nums mt-2 font-sans text-2xl font-extrabold tracking-tight text-white">
                {formatRupiah(summary.grossRevenue)}
              </p>
            )}
            <p className="mt-1 text-xs text-[#FFF6F3]/80">
              Subtotal bersih: {summary ? formatRupiah(summary.netSubtotal) : "-"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold text-[#7A6A67]">Transaksi Lunas</p>
            {isLoading || !summary ? (
              <Skeleton className="mt-2 h-8 w-24" />
            ) : (
              <p className="tabular-nums mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#1A1313]">
                {formatNumber(summary.paidOrdersCount)}
              </p>
            )}
            <p className="mt-1 text-xs text-[#7D6A66]">
              Dibatalkan: {summary ? summary.cancelledCount : 0} pesanan
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold text-[#7A6A67]">Rata-Rata Nilai Pesanan</p>
            {isLoading || !summary ? (
              <Skeleton className="mt-2 h-8 w-28" />
            ) : (
              <p className="tabular-nums mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#1A1313]">
                {formatRupiah(summary.averageOrderValue)}
              </p>
            )}
            <p className="mt-1 text-xs text-[#7D6A66]">Average order value</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold text-[#7A6A67]">Total Pajak &amp; Service</p>
            {isLoading || !summary ? (
              <Skeleton className="mt-2 h-8 w-28" />
            ) : (
              <p className="tabular-nums mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#1A1313]">
                {formatRupiah(summary.totalTax + summary.totalService)}
              </p>
            )}
            <p className="mt-1 text-xs text-[#7D6A66]">
              Pajak {summary ? formatRupiah(summary.totalTax) : "-"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Grafik Pendapatan Periode */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>
            Grafik Pendapatan{" "}
            {granularity === "daily" ? "Harian" : granularity === "weekly" ? "Mingguan" : "Bulanan"}
          </CardTitle>
          <CardDescription>
            Periode {from} sampai {to} (Zona waktu Asia/Jakarta).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading || !data ? (
            <Skeleton className="h-72 w-full" />
          ) : data.series.length === 0 ? (
            <EmptyState
              title="Belum ada data pendapatan"
              description="Tidak ada transaksi lunas pada periode tanggal ini."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="reportRevBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F24C50" />
                      <stop offset="100%" stopColor="#C91F28" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E5E0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#7D6A66" }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#7D6A66" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatRupiah(value), "Pendapatan"]}
                    contentStyle={{ borderRadius: 14, borderColor: "#F0DFD9", fontSize: 12 }}
                  />
                  <Bar dataKey="revenue" fill="url(#reportRevBar)" radius={[8, 8, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rekap Pembayaran & Menu Terlaris */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="size-4 text-brand" /> Rekap Metode Pembayaran
            </CardTitle>
            <CardDescription>Distribusi pembayaran berdasarkan metode yang dipilih pelanggan.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading || !data ? (
              <div className="grid gap-2 p-5">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : data.paymentRecap.length === 0 ? (
              <EmptyState
                title="Belum ada pembayaran"
                description="Rekap pembayaran akan muncul setelah ada pesanan lunas."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Metode</TableHead>
                    <TableHead>Transaksi</TableHead>
                    <TableHead className="text-right">Total Nominal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.paymentRecap.map((pm) => (
                    <TableRow key={pm.code}>
                      <TableCell>
                        <div className="font-bold">{pm.name}</div>
                        {pm.simulatedCount > 0 && (
                          <div className="text-[11px] text-warning">
                            Termasuk {pm.simulatedCount} transaksi simulasi dev
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="tabular">{pm.count}x</TableCell>
                      <TableCell className="tabular text-right font-extrabold">
                        {formatRupiah(pm.total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="size-4 text-brand" /> Menu Terlaris
            </CardTitle>
            <CardDescription>Peringkat penjualan menu selama periode terpilih.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading || !data ? (
              <div className="grid gap-2 p-5">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : data.topMenus.length === 0 ? (
              <EmptyState
                title="Belum ada menu terjual"
                description="Penjualan item menu akan direkap otomatis di sini."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Nama Menu</TableHead>
                    <TableHead>Terjual</TableHead>
                    <TableHead className="text-right">Omzet Item</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topMenus.slice(0, 10).map((m, idx) => (
                    <TableRow key={`${m.menuId}-${m.name}`}>
                      <TableCell className="font-bold text-brand">{idx + 1}</TableCell>
                      <TableCell className="font-semibold">{m.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{m.quantity} porsi</Badge>
                      </TableCell>
                      <TableCell className="tabular text-right font-bold">
                        {formatRupiah(m.revenue)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabel Laporan Transaksi */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Rincian Transaksi Lunas</CardTitle>
          <CardDescription>Klik baris untuk membuka detail lengkap pesanan.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading || !data ? (
            <div className="grid gap-2 p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : data.transactions.length === 0 ? (
            <EmptyState
              title="Tidak ada transaksi lunas"
              description="Belum ada transaksi yang selesai dibayar pada rentang tanggal yang dipilih."
            />
          ) : (
            <>
              {/* Mobile & iPad Cards untuk Rincian Transaksi Lunas */}
              <div className="grid gap-3 p-3.5 sm:p-4 md:grid-cols-2 lg:hidden">
                {data.transactions.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedOrderId(t.id)}
                    className="flex w-full flex-col gap-2 rounded-2xl border border-[#F3E4DE] bg-[#FFFDFC] p-4 text-left shadow-[0_2px_10px_rgba(120,40,30,0.04)] transition hover:border-[#C91F28]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-extrabold text-[#252525]">{t.orderNumber}</p>
                        <p className="text-xs text-[#7D6A66]">
                          {t.tableName}
                          {t.customerName ? ` · ${t.customerName}` : ""}
                        </p>
                        <p className="text-[11px] text-[#7D6A66]">{formatDateTime(t.paidAt)} WIB</p>
                      </div>
                      <span className="tabular-nums shrink-0 text-sm font-extrabold text-[#C91F28]">
                        {formatRupiah(t.total)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E4DE] pt-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <OrderStatusBadge status={t.status} />
                        <Badge variant="secondary">{t.paymentMethodCode}</Badge>
                        {t.isSimulated && (
                          <Badge variant="outline" className="border-dashed text-[10px] text-warning">
                            SIMULASI
                          </Badge>
                        )}
                      </div>
                      <span className="tabular-nums text-[11px] text-[#7D6A66]">
                        Pajak/Svc: {formatRupiah(t.taxAmount + t.serviceChargeAmount)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Desktop Table (lg+) */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Waktu Lunas</TableHead>
                      <TableHead>No. Pesanan</TableHead>
                      <TableHead>Meja</TableHead>
                      <TableHead>Metode</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                      <TableHead className="text-right">Pajak/Svc</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.transactions.map((t) => (
                      <TableRow
                        key={t.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedOrderId(t.id)}
                      >
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDateTime(t.paidAt)} WIB
                        </TableCell>
                        <TableCell className="font-extrabold">{t.orderNumber}</TableCell>
                        <TableCell>
                          <div className="font-semibold">{t.tableName}</div>
                          {t.customerName && (
                            <div className="text-xs text-muted-foreground">{t.customerName}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            <span>{t.paymentMethodCode}</span>
                            {t.isSimulated && (
                              <Badge variant="outline" className="border-dashed text-[10px] text-warning">
                                SIMULASI
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <OrderStatusBadge status={t.status} />
                        </TableCell>
                        <TableCell className="tabular text-right">
                          {formatRupiah(t.subtotal)}
                        </TableCell>
                        <TableCell className="tabular text-right text-muted-foreground">
                          {formatRupiah(t.taxAmount + t.serviceChargeAmount)}
                        </TableCell>
                        <TableCell className="tabular text-right font-extrabold">
                          {formatRupiah(t.total)}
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

      <OrderDetailDialog
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
        role="ADMIN"
        onUpdated={refresh}
      />
    </div>
  );
}
