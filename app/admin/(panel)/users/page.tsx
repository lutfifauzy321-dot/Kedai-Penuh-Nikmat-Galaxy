"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Pencil, Plus, Shield, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/hooks/use-api";
import { apiFetch } from "@/lib/fetcher";
import { formatDateTime, getInitials } from "@/lib/utils";
import type { Role } from "@/types";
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
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/common";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

const formSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(100),
  email: z.string().trim().toLowerCase().email("Format email tidak valid").max(191),
  role: z.enum(["ADMIN", "CASHIER"]),
  password: z.string().max(100).optional(),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

export default function AdminUsersPage() {
  const { data, isLoading, error, refresh, reload } = useApi<{ data: UserRow[] }>("/api/admin/users");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      role: "CASHIER",
      password: "",
      isActive: true,
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: "",
      email: "",
      role: "CASHIER",
      password: "",
      isActive: true,
    });
    setDialogOpen(true);
  };

  const openEdit = (user: UserRow) => {
    setEditing(user);
    form.reset({
      name: user.name,
      email: user.email,
      role: user.role,
      password: "",
      isActive: user.isActive,
    });
    setDialogOpen(true);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    if (!editing && (!values.password || values.password.length < 8)) {
      form.setError("password", { message: "Password baru minimal 8 karakter" });
      return;
    }
    if (editing && values.password && values.password.length < 8) {
      form.setError("password", { message: "Password minimal 8 karakter" });
      return;
    }

    try {
      if (editing) {
        await apiFetch(`/api/admin/users/${editing.id}`, {
          method: "PUT",
          json: {
            ...values,
            password: values.password ? values.password : undefined,
          },
        });
        toast.success(`Akun "${values.name}" berhasil diperbarui.`);
      } else {
        await apiFetch("/api/admin/users", { method: "POST", json: values });
        toast.success(`Akun "${values.name}" berhasil dibuat.`);
      }
      setDialogOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan pengguna.");
    }
  });

  const handleToggleActive = async (user: UserRow, isActive: boolean) => {
    try {
      await apiFetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        json: { isActive },
      });
      toast.success(`Akun "${user.name}" ${isActive ? "diaktifkan" : "dinonaktifkan"}.`);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui status pengguna.");
    }
  };

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const users = data?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola akun kasir dan admin beserta hak akses (Role-Based Access Control)."
        actions={
          <Button
            variant="outline"
            onClick={openCreate}
            className="rounded-full border-[#F3D8D4] bg-white px-5 font-bold text-[#C91F28] shadow-[0_6px_18px_rgba(120,20,25,0.16)] hover:border-[#C91F28] hover:bg-[#FFF5F3] hover:text-[#A8161E]"
          >
            <Plus /> Tambah Akun
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="grid gap-3 p-5">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : users.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Belum ada akun terdaftar"
              description="Tambahkan akun kasir untuk mengelola pesanan masuk."
            />
          ) : (
            <>
              {/* Kartu Pengguna Ramah Sentuh di Mobile */}
              <div className="grid gap-3 p-3.5 md:hidden">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-col gap-3 rounded-2xl border border-[#F3E4DE] bg-[#FFFDFC] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-tint text-xs font-extrabold text-brand">
                          {getInitials(u.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#252525]">{u.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                        </div>
                      </div>
                      {u.role === "ADMIN" ? (
                        <Badge variant="brand" className="shrink-0">
                          <Shield className="size-3" /> Admin
                        </Badge>
                      ) : (
                        <Badge variant="info" className="shrink-0">
                          <UserCheck className="size-3" /> Kasir
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Login terakhir:{" "}
                      {u.lastLoginAt ? `${formatDateTime(u.lastLoginAt)} WIB` : "Belum pernah login"}
                    </p>
                    <div className="flex items-center justify-between gap-2 border-t border-[#F3E4DE] pt-2.5">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={u.isActive}
                          onCheckedChange={(checked) => handleToggleActive(u, checked)}
                        />
                        <Badge variant={u.isActive ? "success" : "muted"}>
                          {u.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => openEdit(u)}>
                        <Pencil className="size-3.5" /> Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tabel Pengguna di iPad & Desktop */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama Pengguna</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Login Terakhir</TableHead>
                      <TableHead>Status Akun</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-xs font-extrabold text-brand">
                              {getInitials(u.name)}
                            </div>
                            <div>
                              <div className="font-bold">{u.name}</div>
                              <div className="text-xs text-muted-foreground">{u.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {u.role === "ADMIN" ? (
                            <Badge variant="brand">
                              <Shield className="size-3" /> Admin
                            </Badge>
                          ) : (
                            <Badge variant="info">
                              <UserCheck className="size-3" /> Kasir
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {u.lastLoginAt ? `${formatDateTime(u.lastLoginAt)} WIB` : "Belum pernah login"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={u.isActive}
                              onCheckedChange={(checked) => handleToggleActive(u, checked)}
                            />
                            <Badge variant={u.isActive ? "success" : "muted"}>
                              {u.isActive ? "Aktif" : "Nonaktif"}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="outline" size="sm" onClick={() => openEdit(u)}>
                            <Pencil /> Edit
                          </Button>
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

      {/* Dialog Tambah / Edit Pengguna */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit Akun: ${editing.name}` : "Tambah Akun Pengguna"}</DialogTitle>
            <DialogDescription>
              Akun Kasir hanya memiliki akses ke Dashboard Kasir, sedangkan Admin dapat mengelola seluruh sistem.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="grid gap-4">
            <Field label="Nama Lengkap" required error={form.formState.errors.name?.message}>
              <Input placeholder="Contoh: Rina (Kasir Sore)" {...form.register("name")} />
            </Field>

            <Field label="Email Login" required error={form.formState.errors.email?.message}>
              <Input type="email" placeholder="kasir2@kedaigalaxy.id" {...form.register("email")} />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Role Akses" required error={form.formState.errors.role?.message}>
                <Controller
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CASHIER">Kasir (CASHIER)</SelectItem>
                        <SelectItem value="ADMIN">Admin (ADMIN)</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <div className="flex items-center justify-between rounded-xl border bg-background px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-semibold">Akun Aktif</p>
                  <p className="text-xs text-muted-foreground">Izinkan login</p>
                </div>
                <Switch
                  checked={form.watch("isActive")}
                  onCheckedChange={(v) => form.setValue("isActive", v)}
                />
              </div>
            </div>

            <Field
              label={editing ? "Password Baru (Kosongkan bila tidak diganti)" : "Password"}
              required={!editing}
              error={form.formState.errors.password?.message}
              hint="Minimal 8 karakter; otomatis di-hash menggunakan bcrypt."
            >
              <Input
                type="password"
                autoComplete="new-password"
                placeholder={editing ? "Biarkan kosong jika tetap" : "Minimal 8 karakter"}
                {...form.register("password")}
              />
            </Field>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {editing ? "Simpan Perubahan" : "Buat Akun"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
