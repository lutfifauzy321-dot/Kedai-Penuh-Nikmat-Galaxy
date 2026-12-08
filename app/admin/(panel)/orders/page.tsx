"use client";

import { useState } from "react";
import { Eye, ReceiptText, RefreshCw, Search, X } from "lucide-react";
import { useApi, useDebounced } from "@/hooks/use-api";
import { formatDateTime, formatRupiah } from "@/lib/utils";
import { ORDER_STATUSES, ORDER_STATUS_META } from "@/lib/orders/status";
import type { OrderDTO, Paginated } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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

  const { data, isLoading, isValidating, error, refresh, reload } = useApi<Paginated<OrderDTO>>(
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

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Pesanan"
        description="Pantau seluruh transaksi pelanggan, status pembayaran, dan riwayat perubahan status pesanan."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={isValidating}>
            <RefreshCw className={isValidating ? "animate-spin" : ""} /> Segarkan
          </Button>
        }
      />

      {/* Filter */}
      <Card className="mb-4">
        <CardContent className="grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-[1.3fr_180px_160px_150px_150px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari no. pesanan / pelanggan..."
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
              {ORDER_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {ORDER_STATUS_META[s].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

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

          <Input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            title="Dari tanggal"
          />

          <Input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            title="Sampai tanggal"
          />

          <Button variant="ghost" onClick={resetFilters} title="Reset filter">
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
