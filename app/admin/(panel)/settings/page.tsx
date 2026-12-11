"use client";

import { useEffect } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, CreditCard, Plus, Save, ShieldAlert, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { cn, formatRupiah } from "@/lib/utils";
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

interface OperatingShiftDTO {
  name: string;
  openTime: string;
  closeTime: string;
  isActive: boolean;
}

interface SettingsResponse {
  settings: {
    restaurantName: string;
    tagline: string | null;
    logoUrl: string | null;
    address: string | null;
    phone: string | null;
    taxType: "PERCENT" | "FIXED";
    taxPercent: number;
    taxFixedAmount: number;
    serviceChargeType: "PERCENT" | "FIXED";
    serviceChargePercent: number;
    serviceChargeFixedAmount: number;
    isOpen: boolean;
    openTime: string;
    closeTime: string;
    operatingShifts: OperatingShiftDTO[];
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

function formatThousandsId(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  const digits = String(value).replace(/\D/g, "");
  if (!digits) return "";
  const num = Number(digits);
  if (!Number.isFinite(num) || num === 0) return "";
  return String(Math.floor(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function parseThousandsId(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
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
      taxType: "PERCENT",
      taxPercent: 10,
      taxFixedAmount: 0,
      serviceChargeType: "PERCENT",
      serviceChargePercent: 0,
      serviceChargeFixedAmount: 0,
      isOpen: true,
      openTime: "10:00",
      closeTime: "22:00",
      operatingShifts: [
        { name: "Shift Pagi", openTime: "10:00", closeTime: "16:00", isActive: true },
        { name: "Shift Sore", openTime: "16:00", closeTime: "22:00", isActive: true },
      ],
      enforceOperatingHours: false,
      paymentExpiryMinutes: 15,
      closedMessage: "",
      paymentMethods: [],
    },
  });

  const shiftsArray = useFieldArray({
    control: form.control,
    name: "operatingShifts",
  });

  useEffect(() => {
    if (!data) return;
    const shifts =
      data.settings.operatingShifts && data.settings.operatingShifts.length > 0
        ? data.settings.operatingShifts
        : [
            {
              name: "Shift Utama",
              openTime: data.settings.openTime || "10:00",
              closeTime: data.settings.closeTime || "22:00",
              isActive: true,
            },
          ];

    form.reset({
      restaurantName: data.settings.restaurantName,
      tagline: data.settings.tagline ?? "",
      logoUrl: data.settings.logoUrl,
      address: data.settings.address ?? "",
      phone: data.settings.phone ?? "",
      taxType: data.settings.taxType === "FIXED" ? "FIXED" : "PERCENT",
      taxPercent: data.settings.taxPercent,
      taxFixedAmount: data.settings.taxFixedAmount ?? 0,
      serviceChargeType:
        data.settings.serviceChargeType === "FIXED"
          ? "FIXED"
          : data.settings.taxType === "FIXED"
            ? "FIXED"
            : "PERCENT",
      serviceChargePercent: data.settings.serviceChargePercent,
      serviceChargeFixedAmount: data.settings.serviceChargeFixedAmount ?? 0,
      isOpen: data.settings.isOpen,
      openTime: data.settings.openTime,
      closeTime: data.settings.closeTime,
      operatingShifts: shifts,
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
  const watchedChargeType = form.watch("taxType") ?? "PERCENT";
  const watchedTaxFixed = Number(form.watch("taxFixedAmount") ?? 0);
  const watchedServiceFixed = Number(form.watch("serviceChargeFixedAmount") ?? 0);

  const setChargeMode = (mode: "PERCENT" | "FIXED") => {
    form.setValue("taxType", mode, { shouldDirty: true });
    form.setValue("serviceChargeType", mode, { shouldDirty: true });
  };

  return (
    <form onSubmit={onSubmit}>
      <PageHeader
        title="Pengaturan Restoran"
        description="Konfigurasi identitas Kedai Penuh Nikmat Galaxy, pajak, metode pembayaran, dan jam operasional per shift."
        actions={
          <Button
            type="submit"
            variant="outline"
            loading={form.formState.isSubmitting}
            className="rounded-full border-[#F3D8D4] bg-white px-5 font-bold text-[#C91F28] shadow-[0_6px_18px_rgba(120,20,25,0.16)] hover:border-[#C91F28] hover:bg-[#FFF5F3] hover:text-[#A8161E]"
          >
            <Save /> Simpan Pengaturan
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Identitas Restoran */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="size-4 text-brand" /> Profil &amp; Identitas Restoran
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
          {/* Pajak, Biaya, & Operasional per Shift */}
          <Card>
            <CardHeader>
              <CardTitle>Pajak, Service Charge &amp; Operasional</CardTitle>
              <CardDescription>
                Dihitung otomatis di sisi server pada setiap checkout pelanggan.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {/* Pilihan Tipe Pajak & Service Charge (Persen atau Nominal Rupiah) */}
              <div className="grid gap-3.5 rounded-xl border bg-background p-3.5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">Tipe Pajak &amp; Service Charge</p>
                    <p className="text-xs text-muted-foreground">
                      Pilih perhitungan pajak dan service charge dalam persen (%) atau nominal tetap (Rp).
                    </p>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Pilih tipe perhitungan pajak dan service charge"
                    className="inline-flex shrink-0 self-start rounded-full border border-border bg-card p-0.5 sm:self-center"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={watchedChargeType === "PERCENT"}
                      onClick={() => setChargeMode("PERCENT")}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-bold transition",
                        watchedChargeType === "PERCENT"
                          ? "bg-brand text-white shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Persen (%)
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={watchedChargeType === "FIXED"}
                      onClick={() => setChargeMode("FIXED")}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-bold transition",
                        watchedChargeType === "FIXED"
                          ? "bg-brand text-white shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Nominal (Rp)
                    </button>
                  </div>
                </div>

                <div className="grid items-start gap-3 sm:grid-cols-2">
                  {watchedChargeType === "PERCENT" ? (
                    <>
                      <Field
                        label="Pajak / PB1 (%)"
                        hint="Isi 0 jika tidak mengenakan pajak."
                        error={form.formState.errors.taxPercent?.message}
                      >
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          max={100}
                          placeholder="0"
                          {...form.register("taxPercent")}
                        />
                      </Field>

                      <Field
                        label="Service Charge (%)"
                        hint="Isi 0 jika tanpa service charge."
                        error={form.formState.errors.serviceChargePercent?.message}
                      >
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          max={100}
                          placeholder="0"
                          {...form.register("serviceChargePercent")}
                        />
                      </Field>
                    </>
                  ) : (
                    <>
                      <Field
                        label="Pajak / PB1 (Rupiah)"
                        hint={
                          watchedTaxFixed > 0
                            ? `Dikenakan tetap ${formatRupiah(watchedTaxFixed)} per pesanan.`
                            : "Isi 0 jika tidak mengenakan pajak."
                        }
                        error={form.formState.errors.taxFixedAmount?.message}
                      >
                        <Controller
                          control={form.control}
                          name="taxFixedAmount"
                          render={({ field }) => (
                            <div className="relative">
                              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                                Rp
                              </span>
                              <Input
                                type="text"
                                inputMode="numeric"
                                placeholder="0"
                                className="tabular-nums pl-10 font-semibold"
                                value={formatThousandsId(field.value)}
                                onChange={(e) => field.onChange(parseThousandsId(e.target.value))}
                                onBlur={field.onBlur}
                              />
                            </div>
                          )}
                        />
                      </Field>

                      <Field
                        label="Service Charge (Rupiah)"
                        hint={
                          watchedServiceFixed > 0
                            ? `Dikenakan tetap ${formatRupiah(watchedServiceFixed)} per pesanan.`
                            : "Isi 0 jika tanpa service charge."
                        }
                        error={form.formState.errors.serviceChargeFixedAmount?.message}
                      >
                        <Controller
                          control={form.control}
                          name="serviceChargeFixedAmount"
                          render={({ field }) => (
                            <div className="relative">
                              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                                Rp
                              </span>
                              <Input
                                type="text"
                                inputMode="numeric"
                                placeholder="0"
                                className="tabular-nums pl-10 font-semibold"
                                value={formatThousandsId(field.value)}
                                onChange={(e) => field.onChange(parseThousandsId(e.target.value))}
                                onBlur={field.onBlur}
                              />
                            </div>
                          )}
                        />
                      </Field>
                    </>
                  )}
                </div>
              </div>

              {/* Status Buka / Tutup Manual */}
              <div className="flex items-center justify-between gap-3 rounded-xl border bg-background p-3.5">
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

              {/* Jadwal Jam Buka & Tutup per Shift */}
              <div className="grid gap-3 rounded-xl border bg-background p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                      <Clock className="size-4 text-brand" />
                      <span>Jam Operasional per Shift (WIB)</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Atur satu atau beberapa shift (contoh: Shift Pagi &amp; Shift Sore/Malam).
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={shiftsArray.fields.length >= 6}
                    onClick={() =>
                      shiftsArray.append({
                        name: `Shift ${shiftsArray.fields.length + 1}`,
                        openTime: "16:00",
                        closeTime: "22:00",
                        isActive: true,
                      })
                    }
                    className="h-8 rounded-full px-3 text-xs"
                  >
                    <Plus className="size-3.5" /> Tambah Shift
                  </Button>
                </div>

                <div className="grid gap-2.5">
                  {shiftsArray.fields.map((field, index) => {
                    const activeVal = form.watch(`operatingShifts.${index}.isActive`) ?? true;
                    return (
                      <div
                        key={field.id}
                        className={cn(
                          "grid gap-2.5 rounded-xl border bg-card p-3 transition",
                          !activeVal && "opacity-65",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Input
                            placeholder={`Shift ${index + 1}`}
                            className="h-9 flex-1 text-xs font-semibold"
                            {...form.register(`operatingShifts.${index}.name`)}
                          />
                          <div className="flex shrink-0 items-center gap-2">
                            <Switch
                              checked={activeVal}
                              onCheckedChange={(val) =>
                                form.setValue(`operatingShifts.${index}.isActive`, val, {
                                  shouldDirty: true,
                                })
                              }
                              aria-label={`Aktifkan shift ${index + 1}`}
                            />
                            {shiftsArray.fields.length > 1 && (
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                className="size-8 text-destructive hover:bg-red-50"
                                onClick={() => shiftsArray.remove(index)}
                                title="Hapus shift"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <Field
                            label="Jam Buka (WIB)"
                            error={form.formState.errors.operatingShifts?.[index]?.openTime?.message}
                          >
                            <Input
                              type="time"
                              className="h-9 text-xs"
                              {...form.register(`operatingShifts.${index}.openTime`)}
                            />
                          </Field>
                          <Field
                            label="Jam Tutup (WIB)"
                            error={form.formState.errors.operatingShifts?.[index]?.closeTime?.message}
                          >
                            <Input
                              type="time"
                              className="h-9 text-xs"
                              {...form.register(`operatingShifts.${index}.closeTime`)}
                            />
                          </Field>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {form.formState.errors.operatingShifts?.root?.message && (
                  <p className="text-xs font-medium text-destructive">
                    {form.formState.errors.operatingShifts.root.message}
                  </p>
                )}
              </div>

              {/* Batas Bayar & Pembatasan Otomatis */}
              <Field
                label="Batas Bayar Pesanan Online (Menit)"
                error={form.formState.errors.paymentExpiryMinutes?.message}
              >
                <Input
                  type="number"
                  min={5}
                  max={120}
                  {...form.register("paymentExpiryMinutes")}
                />
              </Field>

              <div className="flex items-center justify-between gap-3 rounded-xl border bg-background p-3.5">
                <div>
                  <p className="text-sm font-semibold">Batasi Otomatis Sesuai Jam Shift</p>
                  <p className="text-xs text-muted-foreground">
                    Jika aktif, pesanan baru hanya diterima selama salah satu shift aktif sedang berjalan.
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
