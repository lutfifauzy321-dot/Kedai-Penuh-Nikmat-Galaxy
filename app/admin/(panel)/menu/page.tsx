"use client";

import { useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Flame, PackagePlus, Pencil, Plus, Search, Trash2, UtensilsCrossed, X } from "lucide-react";
import { toast } from "sonner";
import { useApi, useDebounced } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { formatRupiah } from "@/lib/utils";
import { menuSchema, type MenuInput, type MenuParsed } from "@/lib/validations";
import type { Paginated } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox, Switch } from "@/components/ui/controls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, PageHeader, Pagination } from "@/components/shared/common";
import { MenuImage } from "@/components/shared/menu-image";
import { ImageUploader } from "@/components/shared/image-uploader";

interface AdminMenuRow {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  stock: number | null;
  imageUrl: string | null;
  categoryId: number;
  categoryName: string;
  categoryActive: boolean;
  isAvailable: boolean;
  isRecommended: boolean;
  isActive: boolean;
  sortOrder: number;
  orderCount: number;
  variants: Array<{
    id: number;
    name: string;
    priceAdjustment: number;
    isAvailable: boolean;
    isDefault: boolean;
  }>;
  addons: Array<{
    id: number;
    name: string;
    price: number;
    isAvailable: boolean;
  }>;
}

interface CategoryOption {
  id: number;
  name: string;
  isActive: boolean;
}

export default function AdminMenuPage() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 300);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMenuRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminMenuRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [stockTarget, setStockTarget] = useState<AdminMenuRow | null>(null);
  const [addStockQty, setAddStockQty] = useState("10");
  const [updatingStock, setUpdatingStock] = useState(false);

  const categoriesRes = useApi<{ data: CategoryOption[] }>("/api/admin/categories");
  const categories = categoriesRes.data?.data ?? [];

  const menuUrl = `/api/admin/menus?q=${encodeURIComponent(debouncedSearch)}&categoryId=${categoryFilter}&status=${statusFilter}&page=${page}&pageSize=10`;
  const { data, isLoading, error, refresh, reload } = useApi<Paginated<AdminMenuRow>>(menuUrl);

  const form = useForm<MenuInput, unknown, MenuParsed>({
    resolver: zodResolver(menuSchema),
    defaultValues: {
      name: "",
      description: "",
      price: 15000,
      stock: 25,
      categoryId: categories[0]?.id ?? 0,
      imageUrl: null,
      isAvailable: true,
      isRecommended: false,
      isActive: true,
      sortOrder: 0,
      variants: [],
      addons: [],
    },
  });

  const variantsArray = useFieldArray({ control: form.control, name: "variants" });
  const addonsArray = useFieldArray({ control: form.control, name: "addons" });

  const openCreate = () => {
    if (categories.length === 0) {
      toast.error("Tambahkan minimal satu kategori terlebih dahulu.");
      return;
    }
    setEditing(null);
    form.reset({
      name: "",
      description: "",
      price: 15000,
      stock: 25,
      categoryId: categories[0]!.id,
      imageUrl: null,
      isAvailable: true,
      isRecommended: false,
      isActive: true,
      sortOrder: 0,
      variants: [],
      addons: [],
    });
    setDialogOpen(true);
  };

  const openEdit = (menu: AdminMenuRow) => {
    setEditing(menu);
    form.reset({
      name: menu.name,
      description: menu.description ?? "",
      price: menu.price,
      stock: menu.stock,
      categoryId: menu.categoryId,
      imageUrl: menu.imageUrl,
      isAvailable: menu.isAvailable,
      isRecommended: menu.isRecommended,
      isActive: menu.isActive,
      sortOrder: menu.sortOrder,
      variants: menu.variants.map((v) => ({
        id: v.id,
        name: v.name,
        priceAdjustment: v.priceAdjustment,
        isAvailable: v.isAvailable,
        isDefault: v.isDefault,
      })),
      addons: menu.addons.map((a) => ({
        id: a.id,
        name: a.name,
        price: a.price,
        isAvailable: a.isAvailable,
      })),
    });
    setDialogOpen(true);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      if (editing) {
        await apiFetch(`/api/admin/menus/${editing.id}`, { method: "PUT", json: values });
        toast.success(`Menu "${values.name}" diperbarui.`);
      } else {
        await apiFetch("/api/admin/menus", { method: "POST", json: values });
        toast.success(`Menu "${values.name}" ditambahkan.`);
      }
      setDialogOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan menu.");
    }
  });

  const handleQuickToggle = async (
    menu: AdminMenuRow,
    patch: { isAvailable?: boolean; isRecommended?: boolean },
  ) => {
    try {
      await apiFetch(`/api/admin/menus/${menu.id}`, { method: "PATCH", json: patch });
      toast.success(
        patch.isAvailable !== undefined
          ? `${menu.name} ditandai ${patch.isAvailable ? "Tersedia" : "Habis"}.`
          : `Status rekomendasi ${menu.name} diperbarui.`,
      );
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui menu.");
    }
  };

  const handleAddStock = async (amount: number) => {
    if (!stockTarget) return;
    if (!Number.isInteger(amount) || amount <= 0) {
      toast.error("Masukkan jumlah penambahan stok yang valid (minimal 1).");
      return;
    }
    setUpdatingStock(true);
    try {
      await apiFetch(`/api/admin/menus/${stockTarget.id}`, {
        method: "PATCH",
        json: { addStock: amount },
      });
      toast.success(`Stok "${stockTarget.name}" berhasil ditambah +${amount} porsi.`);
      setStockTarget(null);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menambah stok.");
    } finally {
      setUpdatingStock(false);
    }
  };

  const handleSetUnlimitedStock = async () => {
    if (!stockTarget) return;
    setUpdatingStock(true);
    try {
      await apiFetch(`/api/admin/menus/${stockTarget.id}`, {
        method: "PATCH",
        json: { stock: null, isAvailable: true },
      });
      toast.success(`Stok "${stockTarget.name}" diatur ke Tanpa Batas.`);
      setStockTarget(null);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui stok.");
    } finally {
      setUpdatingStock(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch<{ softDeleted: boolean }>(`/api/admin/menus/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success(
        res.softDeleted
          ? `Menu "${deleteTarget.name}" diarsipkan agar riwayat transaksi tetap tersimpan.`
          : `Menu "${deleteTarget.name}" berhasil dihapus.`,
      );
      setDeleteTarget(null);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus menu.");
    } finally {
      setDeleting(false);
    }
  };

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Menu"
        description="Kelola daftar makanan, minuman, foto produk, varian level/porsi, add-on, dan ketersediaan stok."
        actions={
          <Button
            variant="outline"
            onClick={openCreate}
            className="rounded-full border-[#F3D8D4] bg-white px-5 font-bold text-[#C91F28] shadow-[0_6px_18px_rgba(120,20,25,0.16)] hover:border-[#C91F28] hover:bg-[#FFF5F3] hover:text-[#A8161E]"
          >
            <Plus /> Tambah Menu
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card className="mb-4">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 md:grid-cols-[1fr_190px_170px]">
          <div className="relative sm:col-span-2 md:col-span-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau deskripsi menu..."
              className="pl-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Select
            value={categoryFilter}
            onValueChange={(v) => {
              setCategoryFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kategori</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="available">Tersedia</SelectItem>
              <SelectItem value="unavailable">Stok Habis</SelectItem>
              <SelectItem value="inactive">Nonaktif / Disembunyikan</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Tabel Menu */}
      <Card>
        <CardContent className="p-0">
          {isLoading || !data ? (
            <div className="grid gap-3 p-5">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : data.data.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title="Tidak ada menu yang cocok"
              description="Ubah kata kunci pencarian atau tambahkan menu baru untuk pelanggan."
              action={
                <Button onClick={openCreate}>
                  <Plus /> Tambah Menu
                </Button>
              }
            />
          ) : (
            <>
              {/* Kartu Menu Ramah Sentuh untuk Mobile & iPad (tanpa kolom terpotong) */}
              <div className="grid gap-3 p-3.5 sm:p-4 md:grid-cols-2 lg:hidden">
                {data.data.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#F3E4DE] bg-[#FFFDFC] p-3.5 shadow-[0_2px_10px_rgba(120,40,30,0.04)]"
                  >
                    <div className="flex items-start gap-3">
                      <MenuImage
                        src={m.imageUrl}
                        alt={m.name}
                        className="size-16 shrink-0 rounded-xl border border-[#F3E4DE]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-sans text-sm font-bold text-[#252525]">{m.name}</h3>
                          {m.isRecommended && (
                            <Badge variant="brand" className="text-[10px]">
                              <Flame className="size-3" /> Andalan
                            </Badge>
                          )}
                          {!m.isActive && (
                            <Badge variant="muted" className="text-[10px]">
                              Disembunyikan
                            </Badge>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="text-[11px]">
                            {m.categoryName}
                          </Badge>
                          <span className="tabular-nums text-sm font-extrabold text-[#C91F28]">
                            {formatRupiah(m.price)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11.5px] text-[#7D6A66]">
                          {m.variants.length} varian · {m.addons.length} add-on
                        </p>
                      </div>
                    </div>

                    {/* Baris Stok + Tombol +Stok */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FFF6F3] px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-[#5E4E4B]">Stok:</span>
                        {m.stock === null ? (
                          <Badge variant="secondary">Tak Terbatas</Badge>
                        ) : m.stock <= 0 ? (
                          <Badge variant="danger">0 porsi</Badge>
                        ) : m.stock <= 5 ? (
                          <Badge variant="warning">{m.stock} porsi</Badge>
                        ) : (
                          <Badge variant="success">{m.stock} porsi</Badge>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 rounded-full bg-white px-2.5 text-xs"
                        onClick={() => {
                          setStockTarget(m);
                          setAddStockQty("10");
                        }}
                      >
                        <PackagePlus className="size-3.5" /> + Stok
                      </Button>
                    </div>

                    {/* Baris Ketersediaan + Edit / Hapus */}
                    <div className="flex items-center justify-between gap-2 border-t border-[#F3E4DE] pt-2.5">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={m.isAvailable}
                          onCheckedChange={(checked) =>
                            handleQuickToggle(m, { isAvailable: checked })
                          }
                        />
                        <Badge variant={m.isAvailable ? "success" : "danger"}>
                          {m.isAvailable ? "Tersedia" : "Habis"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-full px-3 text-xs"
                          onClick={() => openEdit(m)}
                        >
                          <Pencil className="size-3.5" /> Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          className="size-8 rounded-full text-destructive hover:bg-red-50"
                          onClick={() => setDeleteTarget(m)}
                          title="Hapus menu"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tabel Lengkap Khusus Desktop (lg+) */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Menu</TableHead>
                      <TableHead>Kategori</TableHead>
                      <TableHead>Harga Dasar</TableHead>
                      <TableHead>Stok</TableHead>
                      <TableHead>Varian & Add-on</TableHead>
                      <TableHead>Ketersediaan</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.data.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <MenuImage
                              src={m.imageUrl}
                              alt={m.name}
                              className="size-12 shrink-0 rounded-xl border"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 font-bold">
                                <span>{m.name}</span>
                                {m.isRecommended && (
                                  <Badge variant="brand" className="text-[10px]">
                                    <Flame className="size-3" /> Andalan
                                  </Badge>
                                )}
                                {!m.isActive && (
                                  <Badge variant="muted" className="text-[10px]">
                                    Disembunyikan
                                  </Badge>
                                )}
                              </div>
                              {m.description && (
                                <p className="line-clamp-1 max-w-xs text-xs text-muted-foreground">
                                  {m.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{m.categoryName}</Badge>
                        </TableCell>
                        <TableCell className="tabular font-bold">{formatRupiah(m.price)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {m.stock === null ? (
                              <Badge variant="secondary">Tak Terbatas</Badge>
                            ) : m.stock <= 0 ? (
                              <Badge variant="danger">0 porsi</Badge>
                            ) : m.stock <= 5 ? (
                              <Badge variant="warning">{m.stock} porsi</Badge>
                            ) : (
                              <Badge variant="success">{m.stock} porsi</Badge>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => {
                                setStockTarget(m);
                                setAddStockQty("10");
                              }}
                              title="Tambah stok menu"
                            >
                              <PackagePlus className="size-3.5" /> + Stok
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
                            <span>{m.variants.length} varian</span>
                            <span>·</span>
                            <span>{m.addons.length} add-on</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={m.isAvailable}
                              onCheckedChange={(checked) =>
                                handleQuickToggle(m, { isAvailable: checked })
                              }
                            />
                            <Badge variant={m.isAvailable ? "success" : "danger"}>
                              {m.isAvailable ? "Tersedia" : "Habis"}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button variant="outline" size="sm" onClick={() => openEdit(m)}>
                              <Pencil /> Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="icon-sm"
                              className="text-destructive hover:bg-red-50"
                              onClick={() => setDeleteTarget(m)}
                              title="Hapus menu"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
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

      {/* Modal Tambah / Edit Menu */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit Menu: ${editing.name}` : "Tambah Menu Baru"}</DialogTitle>
            <DialogDescription>
              Lengkapi informasi menu, foto, varian (misal level pedas/ukuran), serta pilihan topping tambahan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="grid gap-5">
            <Field label="Foto Menu" error={form.formState.errors.imageUrl?.message}>
              <Controller
                control={form.control}
                name="imageUrl"
                render={({ field }) => (
                  <ImageUploader value={field.value} onChange={field.onChange} />
                )}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama Menu" required error={form.formState.errors.name?.message}>
                <Input placeholder="Contoh: Mie Pedas Nikmat" {...form.register("name")} />
              </Field>

              <Field label="Kategori" required error={form.formState.errors.categoryId?.message}>
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <Select
                      value={field.value ? String(field.value) : ""}
                      onValueChange={(v) => field.onChange(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                label="Harga Dasar (Rp)"
                required
                error={form.formState.errors.price?.message}
                hint="Contoh: 16000"
              >
                <Input type="number" min={0} step={500} {...form.register("price")} />
              </Field>

              <Field
                label="Jumlah Stok (Porsi)"
                error={form.formState.errors.stock?.message}
                hint="Kosongkan jika tanpa batas"
              >
                <Input
                  type="number"
                  min={0}
                  placeholder="Tak terbatas"
                  {...form.register("stock")}
                />
              </Field>

              <Field label="Urutan Tampil" error={form.formState.errors.sortOrder?.message}>
                <Input type="number" min={0} {...form.register("sortOrder")} />
              </Field>
            </div>

            <Field label="Deskripsi Menu" error={form.formState.errors.description?.message}>
              <Textarea
                rows={2}
                placeholder="Jelaskan komposisi atau cita rasa hidangan..."
                {...form.register("description")}
              />
            </Field>

            {/* Status Switches */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-xl border bg-background p-3">
                <div>
                  <p className="text-xs font-bold">Tersedia</p>
                  <p className="text-[11px] text-muted-foreground">Bisa dipesan</p>
                </div>
                <Switch
                  checked={form.watch("isAvailable")}
                  onCheckedChange={(v) => form.setValue("isAvailable", v)}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border bg-background p-3">
                <div>
                  <p className="text-xs font-bold">Rekomendasi</p>
                  <p className="text-[11px] text-muted-foreground">Tampil unggulan</p>
                </div>
                <Switch
                  checked={form.watch("isRecommended")}
                  onCheckedChange={(v) => form.setValue("isRecommended", v)}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border bg-background p-3">
                <div>
                  <p className="text-xs font-bold">Menu Aktif</p>
                  <p className="text-[11px] text-muted-foreground">Tampil di katalog</p>
                </div>
                <Switch
                  checked={form.watch("isActive")}
                  onCheckedChange={(v) => form.setValue("isActive", v)}
                />
              </div>
            </div>

            {/* Varian Menu */}
            <div className="rounded-xl border p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold">Varian Menu (Opsional)</h4>
                  <p className="text-xs text-muted-foreground">
                    Contoh: Level Pedas 1/2/3, Porsi Reguler/Jumbo, atau Dingin/Hangat.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={() =>
                    variantsArray.append({
                      name: "",
                      priceAdjustment: 0,
                      isAvailable: true,
                      isDefault: variantsArray.fields.length === 0,
                    })
                  }
                >
                  <Plus /> Tambah Varian
                </Button>
              </div>

              {variantsArray.fields.length > 0 && (
                <div className="mt-3 grid gap-2.5">
                  {variantsArray.fields.map((field, index) => (
                    <div
                      key={field.id}
                      className="grid items-center gap-2 rounded-lg border bg-background p-2.5 sm:grid-cols-[1fr_130px_auto_auto_auto]"
                    >
                      <Input
                        placeholder="Nama varian (mis. Level 2)"
                        className="h-9 text-xs"
                        {...form.register(`variants.${index}.name`)}
                      />
                      <Input
                        type="number"
                        step={500}
                        placeholder="+/- Harga"
                        className="h-9 text-xs"
                        title="Selisih harga dari harga dasar (Rp)"
                        {...form.register(`variants.${index}.priceAdjustment`)}
                      />
                      <label className="flex items-center gap-1.5 text-xs font-medium">
                        <Checkbox
                          checked={form.watch(`variants.${index}.isDefault`)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              variantsArray.fields.forEach((_, idx) =>
                                form.setValue(`variants.${idx}.isDefault`, idx === index),
                              );
                            }
                          }}
                        />
                        Default
                      </label>
                      <label className="flex items-center gap-1.5 text-xs font-medium">
                        <Checkbox
                          checked={form.watch(`variants.${index}.isAvailable`)}
                          onCheckedChange={(checked) =>
                            form.setValue(`variants.${index}.isAvailable`, Boolean(checked))
                          }
                        />
                        Ada
                      </label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive"
                        onClick={() => variantsArray.remove(index)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add-ons / Topping */}
            <div className="rounded-xl border p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold">Add-ons / Topping (Opsional)</h4>
                  <p className="text-xs text-muted-foreground">
                    Pelanggan dapat memilih satu atau beberapa tambahan menu sekaligus.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={() =>
                    addonsArray.append({
                      name: "",
                      price: 3000,
                      isAvailable: true,
                    })
                  }
                >
                  <Plus /> Tambah Add-on
                </Button>
              </div>

              {addonsArray.fields.length > 0 && (
                <div className="mt-3 grid gap-2.5">
                  {addonsArray.fields.map((field, index) => (
                    <div
                      key={field.id}
                      className="grid items-center gap-2 rounded-lg border bg-background p-2.5 sm:grid-cols-[1fr_130px_auto_auto]"
                    >
                      <Input
                        placeholder="Nama topping (mis. Telur Ceplok)"
                        className="h-9 text-xs"
                        {...form.register(`addons.${index}.name`)}
                      />
                      <Input
                        type="number"
                        min={0}
                        step={500}
                        placeholder="Harga (Rp)"
                        className="h-9 text-xs"
                        {...form.register(`addons.${index}.price`)}
                      />
                      <label className="flex items-center gap-1.5 text-xs font-medium">
                        <Checkbox
                          checked={form.watch(`addons.${index}.isAvailable`)}
                          onCheckedChange={(checked) =>
                            form.setValue(`addons.${index}.isAvailable`, Boolean(checked))
                          }
                        />
                        Ada
                      </label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive"
                        onClick={() => addonsArray.remove(index)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {editing ? "Simpan Perubahan" : "Simpan Menu"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah Stok Cepat */}
      <Dialog open={!!stockTarget} onOpenChange={(open) => !open && setStockTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Stok: {stockTarget?.name}</DialogTitle>
            <DialogDescription>
              Stok saat ini:{" "}
              <strong>
                {stockTarget?.stock === null
                  ? "Tak Terbatas"
                  : `${stockTarget?.stock ?? 0} porsi`}
              </strong>
              . Menambah stok otomatis mengaktifkan ketersediaan menu.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="flex flex-wrap gap-2">
              {[5, 10, 20, 50].map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  variant="soft"
                  size="sm"
                  disabled={updatingStock}
                  onClick={() => handleAddStock(preset)}
                >
                  +{preset} porsi
                </Button>
              ))}
            </div>

            <Field label="Atau masukkan jumlah tambahan (porsi)">
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={1}
                  max={10000}
                  value={addStockQty}
                  onChange={(e) => setAddStockQty(e.target.value)}
                />
                <Button
                  type="button"
                  loading={updatingStock}
                  onClick={() => handleAddStock(Number(addStockQty))}
                >
                  Tambah
                </Button>
              </div>
            </Field>

            <div className="flex items-center justify-between border-t pt-3">
              <button
                type="button"
                disabled={updatingStock}
                onClick={handleSetUnlimitedStock}
                className="text-xs font-semibold text-muted-foreground hover:text-brand hover:underline"
              >
                Atur ke Stok Tanpa Batas
              </button>
              <Button variant="outline" size="sm" onClick={() => setStockTarget(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        loading={deleting}
        title="Hapus Menu?"
        description={
          deleteTarget
            ? deleteTarget.orderCount > 0
              ? `Menu "${deleteTarget.name}" sudah memiliki ${deleteTarget.orderCount} riwayat pesanan. Sistem akan melakukan soft-delete (arsip) agar data transaksi historis tetap terjaga.`
              : `Anda yakin ingin menghapus menu "${deleteTarget.name}" secara permanen?`
            : undefined
        }
        confirmLabel="Ya, Hapus Menu"
        onConfirm={handleDelete}
      />
    </div>
  );
}
