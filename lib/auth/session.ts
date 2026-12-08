import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SessionRole } from "./jwt";

export interface AuthUser {
  id: string;
  authUserId: string;
  name: string;
  email: string;
  role: SessionRole;
}

/**
 * Mengambil user yang sedang login dari Supabase Auth (getClaims)
 * lalu memverifikasi status aktif & role di tabel public.users (dilindungi RLS users_select_own).
 * Tidak pernah mempercayai user_metadata untuk keputusan otorisasi.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (claimsError || !claims?.sub) return null;

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id, auth_user_id, name, email, role, is_active")
    .eq("auth_user_id", claims.sub)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) return null;
  if (profile.role !== "ADMIN" && profile.role !== "CASHIER") return null;

  return {
    id: profile.id,
    authUserId: profile.auth_user_id ?? claims.sub,
    name: profile.name,
    email: profile.email,
    role: profile.role,
  };
});

/** Untuk Server Component / layout: redirect bila tidak berhak. */
export async function requireRole(roles: SessionRole[], loginPath = "/admin/login"): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginPath);
  if (!roles.includes(user.role)) {
    redirect(user.role === "CASHIER" ? "/cashier" : "/admin");
  }
  return user;
}

export function homePathForRole(role: SessionRole) {
  return role === "ADMIN" ? "/admin" : "/cashier";
}
