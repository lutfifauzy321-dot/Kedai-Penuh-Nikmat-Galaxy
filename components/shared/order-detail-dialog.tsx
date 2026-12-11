"use client";

import { useState } from "react";
import { Banknote, CheckCircle2, Clock, Printer, User, UtensilsCrossed, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { formatDateTime, formatRupiah } from "@/lib/utils";
import {
  canTransition,
  NEXT_ACTION,
  ORDER_STATUS_META,
  STAFF_TRANSITIONS,
  type OrderStatusValue,
} from "@/lib/orders/status";
import type { OrderDTO, Role } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/shared/common";

export function OrderDetailDialog({
  orderId,
  onClose,
  role,
  onUpdated,
}: {
  orderId: string | null;
  onClose: () => void;
  role: Role;
  onUpdated?: () => void;
}) {
  const endpointBase = role === "ADMIN" ? "/api/admin/orders" : "/api/cashier/orders";
  const { data, isLoading, error, refresh } = useApi<{ data: OrderDTO }>(
    orderId ? `${endpointBase}/${orderId}` : null,
  );
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cashConfirmOpen, setCashConfirmOpen] = useState(false);

  const order = data?.data;

  const handleStatusChange = async (status: OrderStatusValue, note?: string) => {
    if (!order) return;
    setBusy(true);
    try {
      await apiFetch(`${endpointBase}/${order.id}`, {
        method: "PATCH",
        json: { status, note },
      });
      toast.success(`Status pesanan diperbarui ke "${ORDER_STATUS_META[status].label}".`);
      setCancelOpen(false);
      setCancelReason("");
      await refresh();
      onUpdated?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui status.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCash = async () => {
    if (!order) return;
    setBusy(true);
    try {
      await apiFetch(`${endpointBase}/${order.id}`, {
        method: "PATCH",
        json: { action: "confirm_cash" },
      });
      toast.success("Pembayaran tunai dikonfirmasi. Pesanan masuk ke antrean proses!");
      setCashConfirmOpen(false);
      await refresh();
      onUpdated?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengonfirmasi pembayaran tunai.");
    } finally {
      setBusy(false);
    }
  };

  const handlePrintReceipt = () => {
    if (!order) return;
    const win = window.open("", "_blank", "width=420,height=680");
    if (!win) {
      toast.error("Pop-up diblokir browser. Izinkan pop-up untuk mencetak struk.");
      return;
    }
    const itemsHtml = order.items
      .map(
        (it) => `
        <div style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;font-weight:600;">
            <span>${it.quantity}x ${it.name}${it.variantName ? ` (${it.variantName})` : ""}</span>
            <span>${formatRupiah(it.lineTotal)}</span>
          </div>
          ${it.addons.length ? `<div style="font-size:11px;color:#555;">+ ${it.addons.map((a) => a.name).join(", ")}</div>` : ""}
          ${it.notes ? `<div style="font-size:11px;color:#555;font-style:italic;">Catatan: ${it.notes}</div>` : ""}
        </div>`,
      )
      .join("");

    win.document.write(`<!doctype html>
      <html><head><title>Struk ${order.orderNumber}</title>
      <style>
        body { font-family: monospace; width: 300px; margin: 16px auto; color: #111; font-size: 12px; }
        hr { border: none; border-top: 1px dashed #888; margin: 10px 0; }
        .row { display: flex; justify-content: space-between; margin: 3px 0; }
      </style></head><body>
        <div style="text-align:center;">
          <div style="font-weight:bold;font-size:15px;">KEDAI PENUH NIKMAT GALAXY</div>
          <div style="font-size:11px;color:#555;">Ruko Galaxy RSN 02 No. 55, Bekasi</div>
        </div>
        <hr/>
        <div class="row"><span>No. Pesanan</span><strong>${order.orderNumber}</strong></div>
        <div class="row"><span>Meja</span><strong>${order.tableName}</strong></div>
        ${order.customerName ? `<div class="row"><span>Pelanggan</span><span>${order.customerName}</span></div>` : ""}
        <div class="row"><span>Waktu</span><span>${formatDateTime(order.createdAt)}</span></div>
        <div class="row"><span>Pembayaran</span><span>${order.paymentMethod.name}${order.payment?.isSimulated ? " (SIMULASI)" : ""}</span></div>
        <hr/>
        ${itemsHtml}
        <hr/>
        <div class="row"><span>Subtotal</span><span>${formatRupiah(order.subtotal)}</span></div>
        ${order.serviceChargeAmount > 0 ? `<div class="row"><span>${order.serviceChargePercent > 0 ? `Service (${order.serviceChargePercent}%)` : "Service Charge"}</span><span>${formatRupiah(order.serviceChargeAmount)}</span></div>` : ""}
        ${order.taxAmount > 0 ? `<div class="row"><span>${order.taxPercent > 0 ? `Pajak (${order.taxPercent}%)` : "Pajak"}</span><span>${formatRupiah(order.taxAmount)}</span></div>` : ""}
        <div class="row" style="font-weight:bold;font-size:14px;margin-top:6px;">
          <span>TOTAL</span><span>${formatRupiah(order.total)}</span>
        </div>
        <hr/>
        <div style="text-align:center;font-size:11px;">Terima kasih atas kunjungan Anda!</div>
        <script>window.onload = () => { window.print(); }</script>
      </body></html>`);
    win.document.close();
  };

  const nextAction = order ? NEXT_ACTION[order.status] : undefined;
  const canCancel = order ? canTransition(order.status, "CANCELLED", role) : false;
  const otherTransitions = order
    ? STAFF_TRANSITIONS[order.status].filter(
        (s) => s !== "CANCELLED" && s !== nextAction?.to && canTransition(order.status, s, role),
      )
    : [];
  const isPendingCash =
    order?.status === "PENDING_PAYMENT" &&
    order.payment?.provider === "CASH" &&
    order.payment.status === "PENDING";

  return (
    <>
      <Dialog open={!!orderId} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <span>{order ? `Pesanan ${order.orderNumber}` : "Detail Pesanan"}</span>
              {order && <OrderStatusBadge status={order.status} />}
            </DialogTitle>
            <DialogDescription>
              {order
                ? `${order.tableName} · Dibuat ${formatDateTime(order.createdAt)} WIB`
                : "Memuat rincian transaksi..."}
            </DialogDescription>
          </DialogHeader>

          {isLoading && (
            <div className="grid gap-3 py-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-destructive">
              {error}
            </div>
          )}

          {order && (
            <div className="grid gap-5">
              {/* Info Meja, Pelanggan, Pembayaran */}
              <div className="grid gap-3 rounded-xl border bg-background p-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Meja & Pelanggan</p>
                  <p className="mt-0.5 font-bold">{order.tableName}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <User className="size-3" /> {order.customerName || "Tanpa nama"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Metode Pembayaran</p>
                  <p className="mt-0.5 text-sm font-semibold">{order.paymentMethod.name}</p>
                  {order.payment && (
                    <div className="mt-1">
                      <PaymentStatusBadge
                        status={order.payment.status}
                        simulated={order.payment.isSimulated}
                      />
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Tagihan</p>
                  <p className="tabular mt-0.5 text-lg font-extrabold text-brand">
                    {formatRupiah(order.total)}
                  </p>
                  {order.paidAt && (
                    <p className="text-[11px] text-muted-foreground">
                      Lunas {formatDateTime(order.paidAt)}
                    </p>
                  )}
                </div>
              </div>

              {order.cancelReason && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-destructive">
                  <strong>Alasan pembatalan:</strong> {order.cancelReason}
                </div>
              )}

              {/* Daftar Item */}
              <div>
                <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  <UtensilsCrossed className="size-3.5" /> Rincian Pesanan ({order.itemCount} item)
                </h4>
                <div className="divide-y rounded-xl border">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 p-3.5 text-sm">
                      <div className="min-w-0">
                        <div className="font-semibold">
                          <span className="mr-1.5 inline-flex size-5 items-center justify-center rounded bg-brand-tint text-xs font-extrabold text-brand">
                            {item.quantity}
                          </span>
                          {item.name}
                          {item.variantName && (
                            <Badge variant="secondary" className="ml-2 text-[11px]">
                              {item.variantName}
                            </Badge>
                          )}
                        </div>
                        {item.addons.length > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            + Add-on:{" "}
                            {item.addons.map((a) => `${a.name} (${formatRupiah(a.price)})`).join(", ")}
                          </p>
                        )}
                        {item.notes && (
                          <p className="mt-1 rounded bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
                            Catatan: {item.notes}
                          </p>
                        )}
                      </div>
                      <div className="tabular shrink-0 text-right font-semibold">
                        {formatRupiah(item.lineTotal)}
                      </div>
                    </div>
                  ))}
                </div>

                {order.notes && (
                  <p className="mt-2 rounded-lg border bg-warning-soft/60 px-3 py-2 text-xs text-warning">
                    <strong>Catatan pesanan:</strong> {order.notes}
                  </p>
                )}

                {/* Kalkulasi Harga */}
                <div className="mt-3 grid gap-1.5 rounded-xl bg-muted/50 p-3.5 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="tabular">{formatRupiah(order.subtotal)}</span>
                  </div>
                  {order.serviceChargeAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>
                        {order.serviceChargePercent > 0
                          ? `Service Charge (${order.serviceChargePercent}%)`
                          : "Service Charge"}
                      </span>
                      <span className="tabular">{formatRupiah(order.serviceChargeAmount)}</span>
                    </div>
                  )}
                  {order.taxAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>{order.taxPercent > 0 ? `Pajak (${order.taxPercent}%)` : "Pajak"}</span>
                      <span className="tabular">{formatRupiah(order.taxAmount)}</span>
                    </div>
                  )}
                  <div className="mt-1 flex justify-between border-t pt-2 text-base font-extrabold">
                    <span>Total Pembayaran</span>
                    <span className="tabular text-brand">{formatRupiah(order.total)}</span>
                  </div>
                </div>
              </div>

              {/* Tombol Aksi */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3">
                <Button type="button" variant="outline" size="sm" onClick={handlePrintReceipt}>
                  <Printer /> Cetak Struk
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                  {canCancel && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:bg-red-50"
                      disabled={busy}
                      onClick={() => setCancelOpen(true)}
                    >
                      <XCircle /> Batalkan
                    </Button>
                  )}

                  {otherTransitions.map((st) => (
                    <Button
                      key={st}
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={busy}
                      onClick={() => handleStatusChange(st)}
                    >
                      {ORDER_STATUS_META[st].label}
                    </Button>
                  ))}

                  {isPendingCash && (
                    <Button
                      type="button"
                      variant="success"
                      size="sm"
                      disabled={busy}
                      onClick={() => setCashConfirmOpen(true)}
                    >
                      <Banknote /> Terima Pembayaran Tunai
                    </Button>
                  )}

                  {nextAction && (
                    <Button
                      type="button"
                      size="sm"
                      loading={busy}
                      onClick={() => handleStatusChange(nextAction.to)}
                    >
                      <CheckCircle2 /> {nextAction.label}
                    </Button>
                  )}
                </div>
              </div>

              {/* Riwayat Perubahan Status */}
              {order.statusLogs && order.statusLogs.length > 0 && (
                <div>
                  <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    <Clock className="size-3.5" /> Riwayat Status
                  </h4>
                  <ol className="grid gap-2 rounded-xl border bg-background p-3.5 text-xs">
                    {order.statusLogs.map((log) => (
                      <li key={log.id} className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="size-2 rounded-full bg-brand" />
                          <span className="font-bold">
                            {ORDER_STATUS_META[log.toStatus]?.label ?? log.toStatus}
                          </span>
                          {log.changedBy && (
                            <span className="text-muted-foreground">oleh {log.changedBy}</span>
                          )}
                          {log.note && (
                            <span className="text-muted-foreground">— {log.note}</span>
                          )}
                        </div>
                        <span className="tabular text-muted-foreground">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Terima Tunai */}
      <ConfirmDialog
        open={cashConfirmOpen}
        onOpenChange={setCashConfirmOpen}
        destructive={false}
        loading={busy}
        title="Konfirmasi Pembayaran Tunai"
        description={
          order
            ? `Pastikan Anda telah menerima uang tunai sebesar ${formatRupiah(order.total)} untuk pesanan ${order.orderNumber} (${order.tableName}).`
            : undefined
        }
        confirmLabel="Ya, Uang Sudah Diterima"
        onConfirm={handleConfirmCash}
      />

      {/* Dialog Pembatalan Pesanan */}
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        destructive
        loading={busy}
        title="Batalkan Pesanan?"
        description="Masukkan alasan pembatalan pesanan agar tercatat pada log audit transaksi."
        confirmLabel="Batalkan Pesanan"
        onConfirm={async () => {
          if (!cancelReason.trim()) {
            toast.error("Alasan pembatalan wajib diisi.");
            return;
          }
          await handleStatusChange("CANCELLED", cancelReason.trim());
        }}
      >
        <Input
          placeholder="Contoh: Stok bahan habis / Permintaan pelanggan"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
      </ConfirmDialog>
    </>
  );
}
