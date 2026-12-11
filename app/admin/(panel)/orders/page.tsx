"use client";

import { useState } from "react";
import { Eye, ReceiptText, Search, X } from "lucide-react";
import { useApi, useDebounced } from "@/hooks/use-api";
import { cn, formatDateTime, formatNumber, formatRupiah } from "@/lib/utils";
import { ORDER_STATUSES, ORDER_STATUS_META } from "@/lib/orders/status";
import type { OrderDTO, Paginated } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  PageHeader,
  Pagination,
  PaymentStatusBadge,
} from "@/components/shared/common";
import { OrderDetailDialog } from "@/components/shared/order-detail-dialog";

interface TableOption {
  id: number;
  name: string;
}

type DatePresetKey = "all" | "today" | "7d" | "30d" | "month";

function getTodayWibKey() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function shiftDateKey(dateKey: string, days: number) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return new Date(d.getTime() + days * 86400_000).toISOString().slice(0, 10);
}

export default function AdminOrdersPage() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 300);
  const [status, setStatus] = useState("all");
  const [tableId, setTableId] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const tablesRes = useApi<{ data: TableOption[] }>("/api/admin/tables");
  const tables = tablesRes.data?.data ?? [];

  const params = new URLSearchParams({
    q: debouncedSearch,
    status,
    tableId,
    page: String(page),
    pageSize: "12",
  });
  if (from) params.set("from", from);
  if (to) params.set("to", to);

  const { data, isLoading, error, refresh, reload } = useApi<Paginated<OrderDTO>>(
    `/api/admin/orders?${params.toString()}`,
    { refreshInterval: 10_000 },
  );

  const resetFilters = () => {
    setSearch("");
    setStatus("all");
    setTableId("all");
    setFrom("");
    setTo("");
    setPage(1);
  };

  const today = getTodayWibKey();
  const presetRanges: Record<DatePresetKey, { label: string; from: string; to: string }> = {
    all: { label: "Semua", from: "", to: "" },
    today: { label: "Hari Ini", from: today, to: today },
    "7d": { label: "7 Hari", from: shiftDateKey(today, -6), to: today },
    "30d": { label: "30 Hari", from: shiftDateKey(today, -29), to: today },
    month: { label: "Bulan Ini", from: `${today.slice(0, 7)}-01`, to: today },
  };

  const activePreset = (Object.keys(presetRanges) as DatePresetKey[]).find(
    (k) => presetRanges[k].from === from && presetRanges[k].to === to,
  );

  const applyDatePreset = (key: DatePresetKey) => {
    const range = presetRanges[key];
    setFrom(range.from);
    setTo(range.to);
    setPage(1);
  };

  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (status !== "all" ? 1 : 0) +
    (tableId !== "all" ? 1 : 0) +
    (from || to ? 1 : 0);

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Pesanan"
        description="Pantau seluruh transaksi pelanggan, status pembayaran, dan riwayat perubahan status pesanan."
      />

      {/* Filter */}
      <Card className="mb-4">
        <CardContent className="grid gap-3.5 p-4">
          {/* Baris 1: Pencarian, Status, Meja */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_190px_170px]">
            <div className="grid gap-1 sm:col-span-2 lg:col-span-1">
              <span className="px-1 text-[11px] font-bold tracking-wide text-[#7A6A67]">
                Cari Pesanan
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari no. pesanan atau nama pelanggan..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="grid gap-1">
              <span className="px-1 text-[11px] font-bold tracking-wide text-[#7A6A67]">
                Status Pesanan
              </span>
              <Select
                value={status}
                onValueChange={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  {ORDER_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {ORDER_STATUS_META[s].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1">
              <span className="px-1 text-[11px] font-bold tracking-wide text-[#7A6A67]">
                Meja
              </span>
              <Select
                value={tableId}
                onValueChange={(v) => {
                  setTableId(v);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Semua Meja" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Meja</SelectItem>
                  {tables.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Baris 2: Rentang Tanggal + Periode Cepat + Ringkasan & Reset */}
          <div className="flex flex-col gap-3 border-t border-[#F4E6E1] pt-3 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between">
            <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end md:gap-4">
              {/* Dari Tanggal s/d Sampai Tanggal */}
              <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end md:w-[390px] md:shrink-0">
                <div className="grid gap-1">
                  <span className="px-1 text-[11px] font-bold tracking-wide text-[#7A6A67]">
                    Dari Tanggal
                  </span>
                  <DatePicker
                    value={from}
                    max={to || undefined}
                    clearable
                    placeholder="Pilih tanggal mulai"
                    aria-label="Dari tanggal"
                    onChange={(val) => {
                      setFrom(val);
                      setPage(1);
                    }}
                  />
                </div>

                <span className="hidden pb-2.5 text-center text-xs font-bold text-[#9B8A86] sm:inline">
                  s/d
                </span>

                <div className="grid gap-1">
                  <span className="px-1 text-[11px] font-bold tracking-wide text-[#7A6A67]">
                    Sampai Tanggal
                  </span>
                  <DatePicker
                    value={to}
                    min={from || undefined}
                    clearable
                    align="right"
                    placeholder="Pilih tanggal akhir"
                    aria-label="Sampai tanggal"
                    onChange={(val) => {
                      setTo(val);
                      setPage(1);
                    }}
                  />
                </div>
              </div>

              {/* Shortcut Periode Cepat */}
              <div className="grid gap-1">
                <span className="px-1 text-[11px] font-bold tracking-wide text-[#7A6A67]">
                  Periode Cepat
                </span>
                <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#F3E4DE] bg-[#FFF9F7] p-1 sm:rounded-full">
                  {(Object.keys(presetRanges) as DatePresetKey[]).map((key) => {
                    const isActive = activePreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyDatePreset(key)}
                        className={cn(
                          "h-8 rounded-full px-3 text-xs font-bold whitespace-nowrap transition",
                          isActive
                            ? "bg-gradient-to-r from-[#DC232B] to-[#C2171F] text-white shadow-[0_3px_10px_rgba(201,31,40,0.28)]"
                            : "text-[#5E4E4B] hover:bg-[#FCEEEB] hover:text-[#C91F28]",
                        )}
                      >
                        {presetRanges[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Ringkasan Total & Tombol Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
              {data && (
                <div className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#F3E4DE] bg-[#FFF9F7] px-3.5 text-xs font-semibold text-[#5E4E4B]">
                  <ReceiptText className="size-3.5 text-[#C91F28]" />
                  <span className="tabular-nums font-extrabold text-[#252525]">
                    {formatNumber(data.total)}
                  </span>
                  <span>pesanan</span>
                </div>
              )}

              <Button
                variant="outline"
                onClick={resetFilters}
                disabled={activeFilterCount === 0}
                title="Reset semua filter"
                className="h-10 shrink-0 rounded-full border-[#EFE0DA] bg-white px-4 text-xs font-bold text-[#5E4E4B] hover:border-[#C91F28] hover:bg-[#FFF0EC] hover:text-[#C91F28] disabled:opacity-50"
              >
                <X className="size-3.5" />
                <span>Reset Filter</span>
                {activeFilterCount > 0 && (
                  <span className="ml-0.5 flex size-4 items-center justify-center rounded-full bg-[#C91F28] text-[10px] font-extrabold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading || !data ? (
            <div className="grid gap-3 p-5">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : data.data.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="Tidak ada pesanan ditemukan"
              description="Belum ada pesanan yang sesuai dengan filter tanggal, meja, atau status yang dipilih."
            />
          ) : (
            <>
              {/* Mobile & iPad Order Cards (tanpa kolom terpotong) */}
              <div className="grid gap-3 p-3.5 sm:p-4 md:grid-cols-2 lg:hidden">
                {data.data.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setSelectedId(o.id)}
                    className="flex w-full flex-col gap-2.5 rounded-2xl border border-[#F3E4DE] bg-[#FFFDFC] p-4 text-left shadow-[0_2px_10px_rgba(120,40,30,0.04)] transition hover:border-[#C91F28]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-extrabold text-foreground">{o.orderNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          {o.tableName} · {o.customerName || "Tanpa nama"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatDateTime(o.createdAt)} WIB
                        </p>
                      </div>
                      <span className="tabular-nums shrink-0 text-sm font-extrabold text-brand">
                        {formatRupiah(o.total)}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      {o.itemCount} item: {o.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E4DE] pt-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <OrderStatusBadge status={o.status} />
                        {o.payment && (
                          <PaymentStatusBadge
                            status={o.payment.status}
                            simulated={o.payment.isSimulated}
                          />
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#C91F28]">
                        <Eye className="size-3.5" /> Detail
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
                      <TableHead>No. Pesanan</TableHead>
                      <TableHead>Meja & Pelanggan</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Pembayaran</TableHead>
                      <TableHead>Status Pesanan</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Detail</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.data.map((o) => (
                      <TableRow
                        key={o.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedId(o.id)}
                      >
                        <TableCell>
                          <div className="font-extrabold">{o.orderNumber}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatDateTime(o.createdAt)} WIB
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-semibold">{o.tableName}</div>
                          <div className="text-xs text-muted-foreground">
                            {o.customerName || "Tanpa nama"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-medium">{o.itemCount} item</div>
                          <div className="line-clamp-1 max-w-[200px] text-xs text-muted-foreground">
                            {o.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="mb-1 text-xs font-medium">{o.paymentMethod.name}</div>
                          {o.payment && (
                            <PaymentStatusBadge
                              status={o.payment.status}
                              simulated={o.payment.isSimulated}
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          <OrderStatusBadge status={o.status} />
                        </TableCell>
                        <TableCell className="tabular text-right font-extrabold">
                          {formatRupiah(o.total)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedId(o.id);
                            }}
                          >
                            <Eye /> Detail
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                total={data.total}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <OrderDetailDialog
        orderId={selectedId}
        onClose={() => setSelectedId(null)}
        role="ADMIN"
        onUpdated={refresh}
      />
    </div>
  );
}
