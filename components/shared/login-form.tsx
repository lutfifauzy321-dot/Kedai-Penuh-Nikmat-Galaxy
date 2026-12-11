"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { toast } from "sonner";
import { loginSchema, type LoginInput } from "@/lib/validations";
import { apiFetch } from "@/lib/fetcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Wordmark } from "@/components/shared/common";

export function LoginForm({ area }: { area: "admin" | "cashier" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ redirectTo: string; user: { name: string; role: string } }>("/api/auth/login", {
        method: "POST",
        json: values,
      });
      setRedirecting(true);
      toast.success(`Selamat datang, ${res.user.name}!`);
      const next = params.get("next");
      const target =
        next && next.startsWith("/") && !next.startsWith("//") && next.startsWith(res.redirectTo) ? next : res.redirectTo;
      // Navigasi langsung 1 kali tanpa router.refresh() ganda yang menggandakan waktu tunggu server
      router.replace(target);
    } catch (e) {
      setRedirecting(false);
      setServerError(e instanceof Error ? e.message : "Login gagal");
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand p-10 text-[#FFF6F6] lg:flex">
        <Wordmark inverted />
        <div className="relative">
          <p className="text-sm font-semibold text-[#FFF6F6]/85">
            {area === "admin" ? "Admin Panel" : "Dashboard Kasir"}
          </p>
          <h1 className="mt-3 max-w-md font-display text-4xl leading-tight font-extrabold tracking-[-0.02em]">
            {area === "admin"
              ? "Kelola menu, meja, dan laporan restoran dalam satu tempat."
              : "Terima dan proses pesanan dari setiap meja secara real-time."}
          </h1>
        </div>
        <p className="relative text-sm text-[#FFF6F6]/80">© {new Date().getFullYear()} Kedai Penuh Nikmat Galaxy</p>
      </div>

      <div className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <Wordmark className="mb-10 lg:hidden" />
          <h2 className="text-2xl font-extrabold">Masuk {area === "admin" ? "sebagai Admin" : "sebagai Kasir"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">Gunakan akun yang diberikan oleh pengelola restoran.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 grid gap-4" noValidate>
            {serverError && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-destructive">
                {serverError}
              </div>
            )}
            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="email" type="email" autoComplete="email" className="h-11 pl-9" placeholder="nama@kedaigalaxy.co.id" aria-invalid={!!errors.email} {...register("email")} />
              </div>
            </Field>
            <Field label="Password" htmlFor="password" error={errors.password?.message}>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="h-11 pr-10 pl-9"
                  placeholder="••••••••"
                  aria-invalid={!!errors.password}
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            <Button type="submit" size="lg" className="mt-2 w-full" loading={isSubmitting || redirecting}>
              {redirecting ? "Membuka halaman..." : "Masuk"}
            </Button>
          </form>
          <p className="mt-6 text-center text-xs text-muted-foreground">
            {area === "admin" ? (
              <>Kasir? <a href="/cashier/login" className="font-semibold text-primary hover:underline">Masuk ke dashboard kasir</a></>
            ) : (
              <>Admin? <a href="/admin/login" className="font-semibold text-primary hover:underline">Masuk ke admin panel</a></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
