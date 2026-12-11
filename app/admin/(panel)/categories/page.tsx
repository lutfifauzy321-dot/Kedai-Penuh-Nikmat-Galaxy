"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, FolderKanban, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { z } from "zod";
import { categorySchema, type CategoryInput } from "@/lib/validations";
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
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/common";

interface CategoryItem {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  menuCount: number;
}

export default function AdminCategoriesPage() {
  const { data, isLoading, error, refresh, reload } = useApi<{ data: CategoryItem[] }>("/api/admin/categories");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);

  const form = useForm<z.input<typeof categorySchema>, unknown, CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", description: "", sortOrder: 0, isActive: true },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: "",
      description: "",
      sortOrder: (data?.data.length ?? 0) + 1,
      isActive: true,
    });
    setDialogOpen(true);
  };

  const openEdit = (cat: CategoryItem) => {
    setEditing(cat);
    form.reset({
      name: cat.name,
      description: cat.description ?? "",
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    setDialogOpen(true);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      if (editing) {
        await apiFetch(`/api/admin/categories/${editing.id}`, { method: "PUT", json: values });
        toast.success("Kategori berhasil diperbarui.");
      } else {
        await apiFetch("/api/admin/categories", { method: "POST", json: values });
        toast.success("Kategori baru berhasil ditambahkan.");
      }
      setDialogOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan kategori.");
    }
  });

  const handleToggleActive = async (cat: CategoryItem, isActive: boolean) => {
    try {
      await apiFetch(`/api/admin/categories/${cat.id}`, {
        method: "PUT",
        json: {
          name: cat.name,
          description: cat.description,
          sortOrder: cat.sortOrder,
          isActive,
        },
      });
      toast.success(`Kategori "${cat.name}" ${isActive ? "diaktifkan" : "dinonaktifkan"}.`);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui status kategori.");
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (!data) return;
    const list = [...data.data];
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    const tmp = list[index]!;
    list[index] = list[swapIdx]!;
    list[swapIdx] = tmp;

    setReordering(true);
    try {
      await apiFetch("/api/admin/categories", {
        method: "PATCH",
        json: { ids: list.map((c) => c.id) },
      });
      toast.success("Urutan kategori diperbarui.");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengubah urutan.");
    } finally {
      setReordering(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/admin/categories/${deleteTarget.id}`, { method: "DELETE" });
      toast.success(`Kategori "${deleteTarget.name}" dihapus.`);
      setDeleteTarget(null);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus kategori.");
    } finally {
      setDeleting(false);
    }
  };

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const categories = data?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Manajemen Kategori"
        description="Atur pengelompokan dan urutan tab kategori menu pada halaman pemesanan pelanggan."
        actions={
          <Button
            variant="outline"
            onClick={openCreate}
            className="rounded-full border-[#F3D8D4] bg-white px-5 font-bold text-[#C91F28] shadow-[0_6px_18px_rgba(120,20,25,0.16)] hover:border-[#C91F28] hover:bg-[#FFF5F3] hover:text-[#A8161E]"
          >
            <Plus /> Tambah Kategori
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="grid gap-3 p-5">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : categories.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title="Belum ada kategori menu"
              description="Tambahkan kategori seperti Makanan Utama, Camilan, atau Minuman terlebih dahulu."
              action={
                <Button onClick={openCreate}>
                  <Plus /> Tambah Kategori Pertama
                </Button>
              }
            />
          ) : (
            <>
              {/* Kartu Kategori Ramah Sentuh di Mobile */}
              <div className="grid gap-3 p-3.5 md:hidden">
                {categories.map((cat, index) => (
                  <div
                    key={cat.id}
                    className="flex flex-col gap-3 rounded-2xl border border-[#F3E4DE] bg-[#FFFDFC] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-[#252525]">{cat.name}</p>
                        {cat.description && (
                          <p className="mt-0.5 text-xs text-muted-foreground">{cat.description}</p>
                        )}
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {cat.menuCount} menu
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E4DE] pt-2.5">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={cat.isActive}
                          onCheckedChange={(checked) => handleToggleActive(cat, checked)}
                        />
                        <span className="text-xs font-medium text-muted-foreground">
                          {cat.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon-sm"
                          disabled={index === 0 || reordering}
                          onClick={() => handleMove(index, -1)}
                          title="Geser naik"
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          disabled={index === categories.length - 1 || reordering}
                          onClick={() => handleMove(index, 1)}
                          title="Geser turun"
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => openEdit(cat)}>
                          <Pencil className="size-3.5" /> Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          className="text-destructive hover:bg-red-50"
                          onClick={() => setDeleteTarget(cat)}
                          title="Hapus kategori"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tabel Kategori di iPad & Desktop */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">Urutan</TableHead>
                      <TableHead>Nama Kategori</TableHead>
                      <TableHead>Jumlah Menu</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categories.map((cat, index) => (
                      <TableRow key={cat.id}>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="icon-sm"
                              disabled={index === 0 || reordering}
                              onClick={() => handleMove(index, -1)}
                              title="Geser naik"
                            >
                              <ArrowUp className="size-3.5" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon-sm"
                              disabled={index === categories.length - 1 || reordering}
                              onClick={() => handleMove(index, 1)}
                              title="Geser turun"
                            >
                              <ArrowDown className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-bold">{cat.name}</div>
                          {cat.description && (
                            <div className="text-xs text-muted-foreground">{cat.description}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{cat.menuCount} menu</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={cat.isActive}
                              onCheckedChange={(checked) => handleToggleActive(cat, checked)}
                            />
                            <span className="text-xs font-medium text-muted-foreground">
                              {cat.isActive ? "Aktif" : "Nonaktif"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button variant="outline" size="sm" onClick={() => openEdit(cat)}>
                              <Pencil /> Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="icon-sm"
                              className="text-destructive hover:bg-red-50"
                              onClick={() => setDeleteTarget(cat)}
                              title="Hapus kategori"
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
            </>
          )}
        </CardContent>
      </Card>

      {/* Dialog Tambah / Edit Kategori */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Kategori" : "Tambah Kategori Baru"}</DialogTitle>
            <DialogDescription>
              Kategori yang aktif akan otomatis muncul sebagai filter menu di halaman pelanggan.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="grid gap-4">
            <Field label="Nama Kategori" required error={form.formState.errors.name?.message}>
              <Input placeholder="Contoh: Aneka Mie" {...form.register("name")} />
            </Field>

            <Field label="Deskripsi Singkat" error={form.formState.errors.description?.message}>
              <Textarea
                rows={2}
                placeholder="Keterangan opsional tentang kategori ini"
                {...form.register("description")}
              />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Nomor Urut" error={form.formState.errors.sortOrder?.message}>
                <Input type="number" min={0} {...form.register("sortOrder")} />
              </Field>
              <div className="flex items-center justify-between rounded-xl border bg-background px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-semibold">Status Aktif</p>
                  <p className="text-xs text-muted-foreground">Tampilkan di menu</p>
                </div>
                <Switch
                  checked={form.watch("isActive")}
                  onCheckedChange={(v) => form.setValue("isActive", v)}
                />
              </div>
            </div>

            <DialogFooter className="mt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {editing ? "Simpan Perubahan" : "Tambah Kategori"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        loading={deleting}
        title="Hapus Kategori?"
        description={
          deleteTarget
            ? `Anda yakin ingin menghapus kategori "${deleteTarget.name}"? Kategori yang masih memiliki menu aktif tidak dapat dihapus.`
            : undefined
        }
        confirmLabel="Hapus Kategori"
        onConfirm={handleDelete}
      />
    </div>
  );
}
