"use client";

import { useState } from "react";
import { Eye, History, RefreshCw, Search, X } from "lucide-react";
import { useApi, useDebounced } from "@/hooks/use-api";
import { formatDateTime, formatRupiah } from "@/lib/utils";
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

export default function CashierHistoryPage() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 300);
  const [status, setStatus] = useState("all");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const params = new URLSearchParams({
    view: "history",
    q: debouncedSearch,
    status,
    page: String(page),
    pageSize: "15",
  });
  if (date) params.set("date", date);

  const { data, isLoading, isValidating, error, refresh, reload } = useApi<Paginated<OrderDTO>>(
    `/api/cashier/orders?${params.toString()}`,
  );

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  return (
    <div>
      <PageHeader
        title="Riwayat Transaksi"
        description="Cari transaksi sebelumnya berdasarkan nomor pesanan, meja, atau nama pelanggan."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={isValidating}>
            <RefreshCw className={isValidating ? "animate-spin" : ""} /> Segarkan
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card className="mb-4">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-[1fr_180px_165px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nomor pesanan (mis. GX-...) / meja..."
              className="pl-9"
            />
          </div>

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
              <SelectItem value="COMPLETED">Selesai</SelectItem>
              <SelectItem value="READY">Siap Disajikan</SelectItem>
              <SelectItem value="PROCESSING">Sedang Diproses</SelectItem>
              <SelectItem value="WAITING">Menunggu Diproses</SelectItem>
              <SelectItem value="PAID">Pembayaran Berhasil</SelectItem>
              <SelectItem value="CANCELLED">Dibatalkan</SelectItem>
            </SelectContent>
          </Select>

          <DatePicker
            value={date}
            clearable
            align="right"
            placeholder="Pilih tanggal"
            aria-label="Filter tanggal transaksi"
            onChange={(val) => {
              setDate(val);
              setPage(1);
            }}
          />

          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setStatus("all");
              setDate("");
              setPage(1);
            }}
          >
            <X /> Reset
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading || !data ? (
            <div className="grid gap-3 p-5">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : data.data.length === 0 ? (
            <EmptyState
              icon={History}
              title="Belum ada transaksi ditemukan"
              description="Ubah kata kunci pencarian nomor pesanan atau pilih tanggal lain."
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>No. Pesanan</TableHead>
                    <TableHead>Meja & Pelanggan</TableHead>
                    <TableHead>Rincian Menu</TableHead>
                    <TableHead>Pembayaran</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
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
                        <div className="line-clamp-1 max-w-xs text-xs text-muted-foreground">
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
        role="CASHIER"
        onUpdated={refresh}
      />
    </div>
  );
}
