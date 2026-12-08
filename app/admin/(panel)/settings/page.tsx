"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreditCard, Save, ShieldAlert, Store } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { settingsSchema, type SettingsInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/controls";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, PageHeader } from "@/components/shared/common";
import { ImageUploader } from "@/components/shared/image-uploader";

interface SettingsResponse {
  settings: {
    restaurantName: string;
    tagline: string | null;
    logoUrl: string | null;
    address: string | null;
    phone: string | null;
    taxPercent: number;
    serviceChargePercent: number;
    isOpen: boolean;
    openTime: string;
    closeTime: string;
    enforceOperatingHours: boolean;
    paymentExpiryMinutes: number;
    closedMessage: string | null;
  };
  paymentMethods: Array<{
    code: string;
    name: string;
    description: string | null;
    provider: string;
    isActive: boolean;
  }>;
  gatewayInfo: {
    midtransConfigured: boolean;
    midtransEnvironment: "sandbox" | "production" | null;
    simulationMode: boolean;
  };
}

export default function AdminSettingsPage() {
  const { data, isLoading, error, refresh, reload } = useApi<SettingsResponse>("/api/admin/settings");

  const form = useForm<SettingsInput>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      restaurantName: "Kedai Penuh Nikmat Galaxy",
      tagline: "",
      logoUrl: null,
      address: "",
      phone: "",
      taxPercent: 10,
      serviceChargePercent: 0,
      isOpen: true,
      openTime: "10:00",
      closeTime: "22:00",
      enforceOperatingHours: false,
      paymentExpiryMinutes: 15,
      closedMessage: "",
      paymentMethods: [],
    },
  });

  useEffect(() => {
    if (!data) return;
    form.reset({
      restaurantName: data.settings.restaurantName,
      tagline: data.settings.tagline ?? "",
      logoUrl: data.settings.logoUrl,
      address: data.settings.address ?? "",
      phone: data.settings.phone ?? "",
      taxPercent: data.settings.taxPercent,
      serviceChargePercent: data.settings.serviceChargePercent,
      isOpen: data.settings.isOpen,
      openTime: data.settings.openTime,
      closeTime: data.settings.closeTime,
      enforceOperatingHours: data.settings.enforceOperatingHours,
      paymentExpiryMinutes: data.settings.paymentExpiryMinutes,
      closedMessage: data.settings.closedMessage ?? "",
      paymentMethods: data.paymentMethods.map((m) => ({
        code: m.code,
        isActive: m.isActive,
      })),
    });
  }, [data, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await apiFetch("/api/admin/settings", { method: "PUT", json: values });
      toast.success("Pengaturan restoran berhasil disimpan.");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan pengaturan.");
    }
  });

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  if (isLoading || !data) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  const watchedMethods = form.watch("paymentMethods");

  return (
    <form onSubmit={onSubmit}>
      <PageHeader
        title="Pengaturan Restoran"
        description="Konfigurasi identitas Kedai Penuh Nikmat Galaxy, pajak, metode pembayaran, dan jam operasional."
        actions={
          <Button type="submit" loading={form.formState.isSubmitting}>
            <Save /> Simpan Pengaturan
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Identitas Restoran */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="size-4 text-brand" /> Profil & Identitas Restoran
            </CardTitle>
            <CardDescription>
              Ditampilkan pada halaman pemesanan pelanggan dan struk pembayaran.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Field
              label="Logo Restoran (Opsional)"
              hint="Kosongkan untuk tetap memakai wordmark tipografi bawaan."
              error={form.formState.errors.logoUrl?.message}
            >
              <Controller
                control={form.control}
                name="logoUrl"
                render={({ field }) => (
                  <ImageUploader
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Upload logo resmi jika sudah tersedia"
                  />
                )}
              />
            </Field>

            <Field label="Nama Restoran" required error={form.formState.errors.restaurantName?.message}>
              <Input {...form.register("restaurantName")} />
            </Field>

            <Field label="Tagline Singkat" error={form.formState.errors.tagline?.message}>
              <Input
                placeholder="Pesan langsung dari meja, tanpa antre."
                {...form.register("tagline")}
              />
            </Field>

            <Field label="Alamat Restoran" error={form.formState.errors.address?.message}>
              <Textarea rows={2} {...form.register("address")} />
            </Field>

            <Field label="Nomor Telepon / WhatsApp" error={form.formState.errors.phone?.message}>
              <Input placeholder="0812-xxxx-xxxx" {...form.register("phone")} />
            </Field>
          </CardContent>
        </Card>

        <div className="grid content-start gap-6">
          {/* Pajak, Biaya, & Operasional */}
          <Card>
            <CardHeader>
              <CardTitle>Pajak, Service Charge & Operasional</CardTitle>
              <CardDescription>
                Dihitung otomatis di sisi server pada setiap checkout pelanggan.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Pajak / PB1 (%)" error={form.formState.errors.taxPercent?.message}>
                  <Input type="number" step="0.5" min={0} max={100} {...form.register("taxPercent")} />
                </Field>
                <Field
                  label="Service Charge (%)"
                  error={form.formState.errors.serviceChargePercent?.message}
                >
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    {...form.register("serviceChargePercent")}
                  />
                </Field>
              </div>

              <div className="flex items-center justify-between rounded-xl border bg-background p-3.5">
                <div>
                  <p className="text-sm font-bold">Terima Pesanan Sekarang</p>
                  <p className="text-xs text-muted-foreground">
                    Matikan sementara bila restoran tutup atau dapur penuh.
                  </p>
                </div>
                <Switch
                  checked={form.watch("isOpen")}
                  onCheckedChange={(v) => form.setValue("isOpen", v)}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <Field label="Jam Buka (WIB)" error={form.formState.errors.openTime?.message}>
                  <Input type="time" {...form.register("openTime")} />
                </Field>
                <Field label="Jam Tutup (WIB)" error={form.formState.errors.closeTime?.message}>
                  <Input type="time" {...form.register("closeTime")} />
                </Field>
                <Field
                  label="Batas Bayar (Menit)"
                  error={form.formState.errors.paymentExpiryMinutes?.message}
                >
                  <Input type="number" min={5} max={120} {...form.register("paymentExpiryMinutes")} />
                </Field>
              </div>

              <div className="flex items-center justify-between rounded-xl border bg-background p-3.5">
                <div>
                  <p className="text-sm font-semibold">Batasi Otomatis Sesuai Jam Buka</p>
                  <p className="text-xs text-muted-foreground">
                    Jika aktif, pesanan baru hanya diterima pada rentang jam operasional.
                  </p>
                </div>
                <Switch
                  checked={form.watch("enforceOperatingHours")}
                  onCheckedChange={(v) => form.setValue("enforceOperatingHours", v)}
                />
              </div>

              <Field label="Pesan Saat Restoran Tutup" error={form.formState.errors.closedMessage?.message}>
                <Input
                  placeholder="Maaf, restoran sedang tutup."
                  {...form.register("closedMessage")}
                />
              </Field>
            </CardContent>
          </Card>

          {/* Metode Pembayaran */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="size-4 text-brand" /> Metode Pembayaran Aktif
              </CardTitle>
              <CardDescription>
                Pilih metode pembayaran yang ditampilkan saat pelanggan checkout.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {/* Status Midtrans */}
              <div className="flex items-start gap-2.5 rounded-xl border bg-background p-3 text-xs">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-brand" />
                <div>
                  {data.gatewayInfo.midtransConfigured ? (
                    <p>
                      <strong>Midtrans Aktif</strong> (Mode{" "}
                      <Badge variant="info" className="uppercase">
                        {data.gatewayInfo.midtransEnvironment}
                      </Badge>
                      ). Pembayaran QRIS diverifikasi via webhook server-to-server.
                    </p>
                  ) : data.gatewayInfo.simulationMode ? (
                    <p>
                      Kredensial Midtrans belum diisi di <code>.env</code>. Saat ini berjalan dalam{" "}
                      <Badge variant="warning">MODE SIMULASI DEVELOPMENT</Badge> untuk pengujian lokal.
                    </p>
                  ) : (
                    <p className="text-destructive">
                      Kredensial Midtrans belum dikonfigurasi dan mode simulasi nonaktif.
                    </p>
                  )}
                </div>
              </div>

              {data.paymentMethods.map((pm, idx) => {
                const checked = watchedMethods[idx]?.isActive ?? pm.isActive;
                return (
                  <div
                    key={pm.code}
                    className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-bold">
                        <span>{pm.name}</span>
                        <Badge variant="secondary">{pm.code}</Badge>
                      </div>
                      {pm.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{pm.description}</p>
                      )}
                    </div>
                    <Switch
                      checked={checked}
                      onCheckedChange={(val) =>
                        form.setValue(`paymentMethods.${idx}`, { code: pm.code, isActive: val })
                      }
                    />
                  </div>
                );
              })}
              {form.formState.errors.paymentMethods?.root?.message && (
                <p className="text-xs font-medium text-destructive">
                  {form.formState.errors.paymentMethods.root.message}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}
