import { prisma } from "@/lib/db/prisma";
import { fail, handle, ok, parseJson } from "@/lib/api";
import { loginSchema } from "@/lib/validations";
import { homePathForRole } from "@/lib/auth/session";
import { rateLimit, resetRateLimit } from "@/lib/auth/rate-limit";
import { createClient } from "@/lib/supabase/server";
import type { SessionRole } from "@/lib/auth/jwt";

export const POST = handle(async (req) => {
  const { email, password } = await parseJson(req, loginSchema);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `login:${ip}:${email}`;
  const limit = rateLimit(key, 5, 15 * 60 * 1000);
  if (!limit.ok) {
    return fail(`Terlalu banyak percobaan login. Coba lagi dalam ${Math.ceil(limit.retryAfterSec / 60)} menit.`, 429);
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (authError || !authData.user) {
    return fail("Email atau password salah.", 401);
  }

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id, name, email, role, is_active")
    .eq("auth_user_id", authData.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    return fail("Profil petugas tidak ditemukan. Hubungi admin.", 403);
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    return fail("Akun Anda dinonaktifkan. Hubungi admin.", 403);
  }

  const role = profile.role as SessionRole;
  resetRateLimit(key);

  // Perbarui lastLoginAt secara non-blocking agar respon login langsung kembali tanpa jeda DB tambahan
  void prisma.user
    .update({ where: { id: profile.id }, data: { lastLoginAt: new Date() } })
    .catch(() => {});

  return ok({
    user: { id: profile.id, name: profile.name, role },
    redirectTo: homePathForRole(role),
  });
});
