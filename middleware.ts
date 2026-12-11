import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Proteksi route berbasis Supabase Auth + Role-Based Access Control (lapis pertama).
 * - Menyegarkan sesi Supabase Auth via cookie menggunakan getClaims() (verifikasi JWKS).
 * - Role dibaca HANYA dari app_metadata (bukan user_metadata yang bisa diedit klien).
 * - Lapis kedua: setiap layout/route handler memverifikasi ulang status aktif user di public.users.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();

  // --- CSRF: tolak request mutasi lintas origin ke API internal ---
  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(method)) {
    const isWebhook = pathname.startsWith("/api/payments/midtrans/notification");
    if (!isWebhook) {
      const origin = req.headers.get("origin");
      if (origin) {
        const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
        try {
          if (new URL(origin).host !== host) {
            return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
          }
        } catch {
          return NextResponse.json({ error: "Origin tidak valid." }, { status: 403 });
        }
      }
    }
  }

  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  const isCashierArea = pathname === "/cashier" || pathname.startsWith("/cashier/");
  const isAdminApi = pathname.startsWith("/api/admin/");
  const isCashierApi = pathname.startsWith("/api/cashier/");
  const isAuthApi = pathname.startsWith("/api/auth/") || pathname.startsWith("/auth/");

  // Endpoint auth (/api/auth/login, /api/auth/logout, /auth/callback) mengelola sesinya sendiri:
  // lewati updateSession() di middleware agar tidak menambah 1 roundtrip jaringan ekstra saat login.
  if (isAuthApi) {
    return NextResponse.next();
  }

  if (!isAdminArea && !isCashierArea && !isAdminApi && !isCashierApi) {
    return NextResponse.next();
  }

  const { supabaseResponse, claims } = await updateSession(req);

  const role = claims?.app_metadata?.role === "ADMIN"
    ? "ADMIN"
    : claims?.app_metadata?.role === "CASHIER"
      ? "CASHIER"
      : null;

  const isLoginPage = pathname === "/admin/login" || pathname === "/cashier/login";

  if (isLoginPage) {
    if (claims && role) {
      return NextResponse.redirect(new URL(role === "ADMIN" ? "/admin" : "/cashier", req.url));
    }
    return supabaseResponse;
  }

  if (!claims || !role) {
    if (isAdminApi || isCashierApi) {
      return NextResponse.json({ error: "Sesi berakhir. Silakan login kembali." }, { status: 401 });
    }
    const login = new URL(isCashierArea ? "/cashier/login" : "/admin/login", req.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  // Kasir tidak boleh mengakses area admin.
  if ((isAdminArea || isAdminApi) && role !== "ADMIN") {
    if (isAdminApi) return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    return NextResponse.redirect(new URL("/cashier", req.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/cashier/:path*",
    "/api/:path*",
    "/auth/:path*",
  ],
};
