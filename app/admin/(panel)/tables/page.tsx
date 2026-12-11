"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Copy,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  MapPin,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { formatDateTime, formatRupiah } from "@/lib/utils";
import { z } from "zod";
import { tableSchema, type TableInput } from "@/lib/validations";
import type { OrderStatusValue } from "@/lib/orders/status";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/controls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, OrderStatusBadge, PageHeader } from "@/components/shared/common";

interface TableCardItem {
  id: number;
  number: string;
  name: string;
  token: string;
  capacity: number;
  location: string | null;
  isActive: boolean;
  totalOrders: number;
  activeOrdersCount: number;
  orderUrl: string;
  qrDataUrl: string;
}

interface TableDetail extends TableCardItem {
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string | null;
    status: OrderStatusValue;
    total: number;
    paymentMethod: string;
    itemLines: number;
    createdAt: string;
  }>;
}

export default function AdminTablesPage() {
  const { data, isLoading, error, refresh, reload } = useApi<{ data: TableCardItem[] }>("/api/admin/tables");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TableCardItem | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TableCardItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenConfirmId, setRegenConfirmId] = useState<number | null>(null);

  const detailRes = useApi<{ data: TableDetail }>(detailId ? `/api/admin/tables/${detailId}` : null);

  const form = useForm<z.input<typeof tableSchema>, unknown, TableInput>({
    resolver: zodResolver(tableSchema),
    defaultValues: { number: "", name: "", capacity: 4, location: "", isActive: true },
  });

  const tables = data?.data ?? [];

  const openCreate = () => {
    setEditing(null);
    const nextNum = String(tables.length + 1).padStart(2, "0");
    form.reset({
      number: nextNum,
      name: `Meja ${nextNum}`,
      capacity: 4,
      location: "Area Utama",
      isActive: true,
    });
    setFormOpen(true);
  };

  const openEdit = (table: TableCardItem) => {
    setEditing(table);
    form.reset({
      number: table.number,
      name: table.name,
      capacity: table.capacity,
      location: table.location ?? "",
      isActive: table.isActive,
    });
    setFormOpen(true);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      if (editing) {
        await apiFetch(`/api/admin/tables/${editing.id}`, { method: "PUT", json: values });
        toast.success(`${values.name} berhasil diperbarui.`);
      } else {
        await apiFetch("/api/admin/tables", { method: "POST", json: values });
        toast.success(`${values.name} beserta QR Code unik berhasil dibuat.`);
      }
      setFormOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan meja.");
    }
  });

  const handleToggleActive = async (table: TableCardItem, isActive: boolean) => {
    try {
      await apiFetch(`/api/admin/tables/${table.id}`, {
        method: "PATCH",
        json: { isActive },
      });
      toast.success(`${table.name} ${isActive ? "diaktifkan" : "dinonaktifkan"}.`);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui meja.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/admin/tables/${deleteTarget.id}`, { method: "DELETE" });
      toast.success(`${deleteTarget.name} berhasil dihapus.`);
      setDeleteTarget(null);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus meja.");
    } finally {
      setDeleting(false);
    }
  };

  const handleRegenerateToken = async () => {
    if (!regenConfirmId) return;
    setRegenerating(true);
    try {
      await apiFetch(`/api/admin/tables/${regenConfirmId}`, {
        method: "PATCH",
        json: { regenerateToken: true },
      });
      toast.success("Token QR baru berhasil dibuat. Cetak ulang QR meja ini.");
      setRegenConfirmId(null);
      await Promise.all([refresh(), detailRes.refresh()]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui token QR.");
    } finally {
      setRegenerating(false);
    }
  };

  const printQrCards = (items: TableCardItem[]) => {
    if (items.length === 0) {
      toast.error("Tidak ada meja untuk dicetak.");
      return;
    }
    const win = window.open("", "_blank", "width=840,height=720");
    if (!win) {
      toast.error("Pop-up diblokir browser. Izinkan pop-up untuk mencetak QR Code.");
      return;
    }
    const cardsHtml = items
      .map(
        (t) => `
        <div class="card">
          <div class="brand">KEDAI PENUH NIKMAT</div>
          <div class="galaxy">GALAXY</div>
          <div class="divider"></div>
          <div class="table-name">${t.name}</div>
          <img src="${t.qrDataUrl}" alt="QR ${t.name}" class="qr" />
          <div class="cta">SCAN UNTUK MEMESAN</div>
          <div class="sub">Pesan & bayar langsung dari smartphone Anda tanpa perlu antre.</div>
        </div>`,
      )
      .join("");

    win.document.write(`<!doctype html>
      <html><head><title>Cetak QR Meja — Kedai Penuh Nikmat Galaxy</title>
      <style>
        * { box-sizing: border-box; }
        body { font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif; margin: 20px; background: #FFF6F6; color: #1F1414; }
        .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 20px; }
        .card { border: 2.5px solid #DB1A1A; background: #FFFFFF; border-radius: 20px; padding: 24px 20px; text-align: center; page-break-inside: avoid; }
        .brand { font-size: 11px; font-weight: 700; letter-spacing: 1.8px; color: #5C4B4B; }
        .galaxy { font-size: 22px; font-weight: 800; color: #DB1A1A; margin-top: 2px; }
        .divider { width: 48px; height: 3px; background: #DB1A1A; margin: 12px auto; border-radius: 99px; }
        .table-name { font-size: 24px; font-weight: 800; margin-bottom: 10px; }
        .qr { width: 200px; height: 200px; display: block; margin: 0 auto 12px; }
        .cta { display: inline-block; background: #DB1A1A; color: #FFF6F6; font-weight: 700; font-size: 12px; letter-spacing: 1px; padding: 6px 16px; border-radius: 99px; }
        .sub { font-size: 11px; color: #5C4B4B; margin-top: 10px; line-height: 1.5; }
      </style></head><body>
        <div class="grid">${cardsHtml}</div>
        <script>window.onload = () => { window.print(); }</script>
      </body></html>`);
    win.document.close();
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Tautan QR meja disalin ke clipboard.");
    } catch {
      toast.error("Gagal menyalin tautan.");
    }
  };

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const detail = detailRes.data?.data;

  return (
    <div>
      <PageHeader
        title="Manajemen Meja & QR Code"
        description="Setiap meja memiliki token QR unik acak yang otomatis mengenali nomor meja saat dipindai pelanggan."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => printQrCards(tables.filter((t) => t.isActive))}
              disabled={tables.length === 0}
              className="rounded-full border-[#EFE0DA] bg-white px-4 font-bold text-[#252525] shadow-[0_4px_14px_rgba(120,25,25,0.14)] hover:border-[#C91F28] hover:bg-[#FFF5F3] hover:text-[#C91F28]"
            >
              <Printer /> Cetak Semua QR Aktif
            </Button>
            <Button
              variant="outline"
              onClick={openCreate}
              className="rounded-full border-[#F3D8D4] bg-white px-5 font-bold text-[#C91F28] shadow-[0_6px_18px_rgba(120,20,25,0.16)] hover:border-[#C91F28] hover:bg-[#FFF5F3] hover:text-[#A8161E]"
            >
              <Plus /> Tambah Meja
            </Button>
          </>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      ) : tables.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={QrCode}
              title="Belum ada meja terdaftar"
              description="Tambahkan meja restoran untuk membuat QR Code pemesanan mandiri."
              action={
                <Button onClick={openCreate}>
                  <Plus /> Tambah Meja Pertama
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((t) => (
            <Card key={t.id} className={!t.isActive ? "opacity-75" : undefined}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-xs font-extrabold text-white">
                        {t.number}
                      </span>
                      <h3 className="text-lg font-extrabold">{t.name}</h3>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" /> {t.capacity} kursi
                      </span>
                      {t.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" /> {t.location}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Switch
                      checked={t.isActive}
                      onCheckedChange={(checked) => handleToggleActive(t, checked)}
                    />
                  </div>
                </div>

                {/* Preview QR */}
                <div className="my-4 flex items-center gap-4 rounded-xl border bg-background p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={t.qrDataUrl}
                    alt={`QR ${t.name}`}
                    className="size-24 shrink-0 rounded-lg border bg-white p-1"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={t.isActive ? "success" : "muted"}>
                        {t.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                      {t.activeOrdersCount > 0 && (
                        <Badge variant="brand">{t.activeOrdersCount} pesanan aktif</Badge>
                      )}
                    </div>
                    <p className="mt-2 truncate font-mono text-[11px] text-muted-foreground" title={t.orderUrl}>
                      /order/{t.token}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => copyLink(t.orderUrl)}
                      >
                        <Copy className="size-3" /> Salin
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        asChild
                      >
                        <a href={`/order/${t.token}`} target="_blank" rel="noreferrer">
                          <ExternalLink className="size-3" /> Buka
                        </a>
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Tombol Aksi */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <div className="flex items-center gap-1.5">
                    <Button variant="soft" size="sm" asChild>
                      <a href={`/api/admin/tables/${t.id}/qr`} download>
                        <Download /> Unduh QR
                      </a>
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => printQrCards([t])}>
                      <Printer /> Print
                    </Button>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      title="Detail meja"
                      onClick={() => setDetailId(t.id)}
                    >
                      <Eye className="size-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      title="Edit meja"
                      onClick={() => openEdit(t)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      className="text-destructive hover:bg-red-50"
                      title={
                        t.activeOrdersCount > 0
                          ? "Meja masih memiliki pesanan aktif"
                          : "Hapus meja"
                      }
                      onClick={() => setDeleteTarget(t)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Tambah / Edit Meja */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : "Tambah Meja Baru"}</DialogTitle>
            <DialogDescription>
              Sistem akan otomatis membuat token QR acak yang aman untuk setiap meja baru.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Kode / Nomor Meja"
                required
                error={form.formState.errors.number?.message}
                hint="Contoh: 01, 02, VIP-1"
              >
                <Input
                  placeholder="01"
                  {...form.register("number", {
                    onChange: (e) => {
                      if (!editing) {
                        form.setValue("name", `Meja ${e.target.value}`);
                      }
                    },
                  })}
                />
              </Field>

              <Field label="Nama Tampilan" required error={form.formState.errors.name?.message}>
                <Input placeholder="Meja 01" {...form.register("name")} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Kapasitas Kursi" required error={form.formState.errors.capacity?.message}>
                <Input type="number" min={1} max={50} {...form.register("capacity")} />
              </Field>

              <Field label="Area / Lokasi" error={form.formState.errors.location?.message}>
                <Input placeholder="Contoh: Area Depan" {...form.register("location")} />
              </Field>
            </div>

            <div className="flex items-center justify-between rounded-xl border bg-background p-3.5">
              <div>
                <p className="text-sm font-semibold">Meja Aktif</p>
                <p className="text-xs text-muted-foreground">
                  Meja nonaktif tidak dapat menerima pesanan baru saat QR dipindai.
                </p>
              </div>
              <Switch
                checked={form.watch("isActive")}
                onCheckedChange={(v) => form.setValue("isActive", v)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {editing ? "Simpan Perubahan" : "Buat Meja & QR"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Detail Meja */}
      <Dialog open={detailId !== null} onOpenChange={(open) => !open && setDetailId(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{detail ? `Detail ${detail.name}` : "Detail Meja"}</DialogTitle>
            <DialogDescription>
              Informasi QR Code, tautan pemesanan, dan riwayat transaksi meja ini.
            </DialogDescription>
          </DialogHeader>

          {detailRes.isLoading || !detail ? (
            <div className="grid gap-3 py-4">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : (
            <div className="grid gap-4">
              <div className="flex flex-col items-center gap-4 rounded-2xl border bg-background p-5 sm:flex-row">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={detail.qrDataUrl}
                  alt={`QR ${detail.name}`}
                  className="size-36 shrink-0 rounded-xl border bg-white p-2"
                />
                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                    <Badge variant={detail.isActive ? "success" : "muted"}>
                      {detail.isActive ? "Meja Aktif" : "Nonaktif"}
                    </Badge>
                    <Badge variant="secondary">{detail.capacity} kursi</Badge>
                    <Badge variant="outline">{detail.totalOrders} total pesanan</Badge>
                  </div>
                  <p className="mt-2 break-all font-mono text-xs text-muted-foreground">
                    {detail.orderUrl}
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                    <Button size="sm" asChild>
                      <a href={`/api/admin/tables/${detail.id}/qr`} download>
                        <Download /> Download PNG
                      </a>
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => printQrCards([detail])}>
                      <Printer /> Print QR
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRegenConfirmId(detail.id)}
                    >
                      <KeyRound /> Ganti Token QR
                    </Button>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  Riwayat Pesanan Terbaru di {detail.name}
                </h4>
                {detail.recentOrders.length === 0 ? (
                  <p className="rounded-xl border p-4 text-center text-xs text-muted-foreground">
                    Belum ada riwayat pesanan di meja ini.
                  </p>
                ) : (
                  <div className="max-h-56 divide-y overflow-y-auto rounded-xl border">
                    {detail.recentOrders.map((o) => (
                      <div key={o.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                        <div>
                          <span className="font-bold">{o.orderNumber}</span>
                          {o.customerName && (
                            <span className="text-muted-foreground"> · {o.customerName}</span>
                          )}
                          <div className="text-muted-foreground">{formatDateTime(o.createdAt)}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <OrderStatusBadge status={o.status} />
                          <span className="tabular font-bold">{formatRupiah(o.total)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        loading={deleting}
        title="Hapus Meja?"
        description={
          deleteTarget
            ? deleteTarget.activeOrdersCount > 0
              ? `Meja "${deleteTarget.name}" masih memiliki ${deleteTarget.activeOrdersCount} pesanan aktif. Selesaikan pesanan aktif terlebih dahulu sebelum menghapus meja.`
              : `Anda yakin ingin menghapus "${deleteTarget.name}"? QR Code meja ini tidak akan berlaku lagi.`
            : undefined
        }
        confirmLabel="Hapus Meja"
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={regenConfirmId !== null}
        onOpenChange={(open) => !open && setRegenConfirmId(null)}
        destructive={false}
        loading={regenerating}
        title="Buat Token QR Baru?"
        description="QR Code lama yang sudah dicetak di meja akan berhenti berfungsi dan harus diganti dengan cetakan QR yang baru."
        confirmLabel="Ya, Ganti Token QR"
        onConfirm={handleRegenerateToken}
      />
    </div>
  );
}
