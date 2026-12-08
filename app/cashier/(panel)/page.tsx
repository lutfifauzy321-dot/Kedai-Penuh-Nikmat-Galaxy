"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Eye,
  Inbox,
  MessageSquareText,
  RefreshCw,
  Search,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { cn, formatRupiah, formatTime, timeAgo } from "@/lib/utils";
import { NEXT_ACTION, ORDER_STATUS_META, type OrderStatusValue } from "@/lib/orders/status";
import type { OrderDTO } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import {
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/shared/common";
import { OrderDetailDialog } from "@/components/shared/order-detail-dialog";

interface ActiveCashierResponse {
  queue: OrderDTO[];
  pendingCash: OrderDTO[];
  counts: {
    all: number;
    paid: number;
    waiting: number;
    processing: number;
    ready: number;
    cashPending: number;
    completedToday: number;
  };
  serverTime: string;
}

type TabKey = "ALL" | "PAID" | "WAITING" | "PROCESSING" | "READY" | "CASH";

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);
      gain.gain.setValueAtTime(0.001, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.13 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.13 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.3);
    });
  } catch {
    // Browser memerlukan interaksi user pertama kali sebelum audio aktif
  }
}

export default function CashierActiveOrdersPage() {
  const [tab, setTab] = useState<TabKey>("ALL");
  const [search, setSearch] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [cashConfirmOrder, setCashConfirmOrder] = useState<OrderDTO | null>(null);

  const { data, isLoading, isValidating, error, refresh, reload } =
    useApi<ActiveCashierResponse>("/api/cashier/orders?view=active", {
      refreshInterval: 4000,
    });

  // Deteksi pesanan baru masuk agar kasir mendapat notifikasi instan tanpa reload
  const knownIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data) return;
    const currentIds = new Set(data.queue.map((o) => o.id));
    if (knownIdsRef.current !== null) {
      const newArrivals = data.queue.filter(
        (o) => !knownIdsRef.current!.has(o.id) && o.status === "PAID",
      );
      if (newArrivals.length > 0) {
        if (soundEnabled) playChime();
        const first = newArrivals[0]!;
        toast.success(
          newArrivals.length === 1
            ? `Pesanan baru masuk: ${first.orderNumber} (${first.tableName})`
            : `${newArrivals.length} pesanan baru telah masuk!`,
        );
      }
    }
    knownIdsRef.current = currentIds;
  }, [data, soundEnabled]);

  const handleAdvanceStatus = async (order: OrderDTO, toStatus: OrderStatusValue) => {
    setBusyOrderId(order.id);
    try {
      await apiFetch(`/api/cashier/orders/${order.id}`, {
        method: "PATCH",
        json: { status: toStatus },
      });
      toast.success(
        `${order.orderNumber} (${order.tableName}) → ${ORDER_STATUS_META[toStatus].label}`,
      );
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui status pesanan.");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmCash = async () => {
    if (!cashConfirmOrder) return;
    setBusyOrderId(cashConfirmOrder.id);
    try {
      await apiFetch(`/api/cashier/orders/${cashConfirmOrder.id}`, {
        method: "PATCH",
        json: { action: "confirm_cash" },
      });
      toast.success(
        `Pembayaran tunai ${cashConfirmOrder.orderNumber} diterima! Pesanan masuk antrean aktif.`,
      );
      setCashConfirmOrder(null);
      setTab("ALL");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menerima pembayaran tunai.");
    } finally {
      setBusyOrderId(null);
    }
  };

  const displayedOrders = useMemo(() => {
    if (!data) return [];
    const base =
      tab === "CASH"
        ? data.pendingCash
        : tab === "ALL"
          ? data.queue
          : data.queue.filter((o) => o.status === tab);

    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((o) =>
      `${o.orderNumber} ${o.tableName} ${o.customerName ?? ""}`.toLowerCase().includes(q),
    );
  }, [data, tab, search]);

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const counts = data?.counts;

  const tabs: Array<{ key: TabKey; label: string; count: number; urgent?: boolean }> = [
    { key: "ALL", label: "Semua Aktif", count: counts?.all ?? 0 },
    { key: "PAID", label: "Baru Masuk", count: counts?.paid ?? 0, urgent: (counts?.paid ?? 0) > 0 },
    { key: "WAITING", label: "Menunggu Diproses", count: counts?.waiting ?? 0 },
    { key: "PROCESSING", label: "Sedang Diproses", count: counts?.processing ?? 0 },
    { key: "READY", label: "Siap Disajikan", count: counts?.ready ?? 0 },
    {
      key: "CASH",
      label: "Tunai di Kasir",
      count: counts?.cashPending ?? 0,
      urgent: (counts?.cashPending ?? 0) > 0,
    },
  ];

  return (
    <div>
      {/* Top Status & Controls */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight">Pesanan Masuk</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success">
              <span className="size-2 animate-pulse rounded-full bg-success" />
              Live Auto-Update
            </span>
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Pesanan yang pembayarannya sudah terverifikasi otomatis tampil di sini. Selesai hari ini:{" "}
            <strong className="text-foreground">{counts?.completedToday ?? 0} pesanan</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playChime();
            }}
          >
            {soundEnabled ? <Bell className="text-brand" /> : <BellOff />}
            <span>{soundEnabled ? "Suara Aktif" : "Suara Mati"}</span>
          </Button>

          <Button variant="outline" size="sm" onClick={refresh} disabled={isValidating}>
            <RefreshCw className={cn(isValidating && "animate-spin")} /> Segarkan
          </Button>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition",
                  active
                    ? "border-brand bg-brand text-white shadow-xs"
                    : "bg-card text-foreground/80 hover:bg-muted",
                )}
              >
                <span>{t.label}</span>
                <span
                  className={cn(
                    "tabular rounded-full px-2 py-0.5 text-[11px] font-extrabold",
                    active
                      ? "bg-white/20 text-white"
                      : t.urgent
                        ? "bg-brand text-white"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. pesanan / meja..."
            className="h-9 bg-card pl-9 text-xs"
          />
        </div>
      </div>

      {/* Order Cards Grid */}
      {isLoading || !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      ) : displayedOrders.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={Inbox}
              title={
                tab === "CASH"
                  ? "Tidak ada tagihan tunai yang menunggu"
                  : "Belum ada pesanan pada antrean ini"
              }
              description="Halaman ini memperbarui data secara otomatis setiap beberapa detik saat pelanggan menyelesaikan pembayaran."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {displayedOrders.map((order) => {
            const isNew = order.status === "PAID";
            const isCashPending =
              order.status === "PENDING_PAYMENT" && order.payment?.provider === "CASH";
            const next = NEXT_ACTION[order.status];
            const isBusy = busyOrderId === order.id;

            return (
              <Card
                key={order.id}
                className={cn(
                  "flex flex-col justify-between overflow-hidden transition",
                  isNew && "border-brand ring-2 ring-brand/20",
                  isCashPending && "border-amber-400",
                )}
              >
                <div>
                  {/* Card Top Header */}
                  <div
                    className={cn(
                      "flex items-center justify-between gap-2 border-b px-4 py-3",
                      isNew ? "bg-brand-tint/60" : "bg-muted/40",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-brand px-2.5 py-1 text-sm font-extrabold text-white">
                        {order.tableName}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-extrabold">{order.orderNumber}</span>
                          {isNew && (
                            <span className="animate-pulse rounded bg-brand px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                              BARU
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Clock className="size-3" />
                          <span>
                            {formatTime(order.createdAt)} WIB ({timeAgo(order.createdAt)})
                          </span>
                        </div>
                      </div>
                    </div>

                    <OrderStatusBadge status={order.status} />
                  </div>

                  {/* Customer & Items */}
                  <div className="p-4">
                    {order.customerName && (
                      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <User className="size-3.5 text-brand" />
                        <span>Pelanggan: {order.customerName}</span>
                      </div>
                    )}

                    <ul className="divide-y rounded-xl border bg-background px-3">
                      {order.items.map((item) => (
                        <li key={item.id} className="py-2.5 text-sm">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-bold">
                              <span className="tabular mr-1.5 inline-flex size-5 items-center justify-center rounded bg-brand text-xs font-extrabold text-white">
                                {item.quantity}
                              </span>
                              {item.name}
                            </div>
                          </div>
                          {item.variantName && (
                            <p className="mt-0.5 pl-6 text-xs font-semibold text-brand">
                              Varian: {item.variantName}
                            </p>
                          )}
                          {item.addons.length > 0 && (
                            <p className="mt-0.5 pl-6 text-xs text-muted-foreground">
                              + {item.addons.map((a) => a.name).join(", ")}
                            </p>
                          )}
                          {item.notes && (
                            <p className="mt-1 ml-6 rounded-md bg-warning-soft px-2 py-1 text-xs font-semibold text-warning">
                              Catatan: {item.notes}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>

                    {order.notes && (
                      <div className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-amber-300 bg-warning-soft px-3 py-2 text-xs font-semibold text-warning">
                        <MessageSquareText className="mt-0.5 size-3.5 shrink-0" />
                        <span>Catatan: {order.notes}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer: Payment + Action */}
                <div className="border-t bg-card px-4 py-3">
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-muted-foreground">
                        {order.paymentMethod.code}
                      </span>
                      {order.payment && (
                        <PaymentStatusBadge
                          status={order.payment.status}
                          simulated={order.payment.isSimulated}
                        />
                      )}
                    </div>
                    <span className="tabular text-base font-extrabold text-brand">
                      {formatRupiah(order.total)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedOrderId(order.id)}
                    >
                      <Eye /> Detail
                    </Button>

                    {isCashPending && (
                      <Button
                        variant="success"
                        size="sm"
                        className="flex-1"
                        loading={isBusy}
                        onClick={() => setCashConfirmOrder(order)}
                      >
                        <Banknote /> Terima Tunai
                      </Button>
                    )}

                    {next && (
                      <Button
                        size="sm"
                        variant={next.to === "READY" || next.to === "COMPLETED" ? "success" : "default"}
                        className="flex-1"
                        loading={isBusy}
                        onClick={() => handleAdvanceStatus(order, next.to)}
                      >
                        <CheckCircle2 /> {next.label}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Detail Pesanan */}
      <OrderDetailDialog
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
        role="CASHIER"
        onUpdated={refresh}
      />

      {/* Konfirmasi Terima Pembayaran Tunai */}
      <ConfirmDialog
        open={!!cashConfirmOrder}
        onOpenChange={(open) => !open && setCashConfirmOrder(null)}
        destructive={false}
        loading={!!busyOrderId}
        title="Konfirmasi Pembayaran Tunai"
        description={
          cashConfirmOrder
            ? `Pastikan pelanggan telah membayar tunai sebesar ${formatRupiah(cashConfirmOrder.total)} untuk pesanan ${cashConfirmOrder.orderNumber} (${cashConfirmOrder.tableName}).`
            : undefined
        }
        confirmLabel="Uang Diterima — Masuk Antrean"
        onConfirm={handleConfirmCash}
      />
    </div>
  );
}
