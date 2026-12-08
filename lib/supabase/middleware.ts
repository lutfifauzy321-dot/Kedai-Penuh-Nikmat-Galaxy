import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export interface SupabaseClaims {
  sub: string;
  email?: string;
  app_metadata?: {
    role?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/**
 * Menyegarkan sesi Supabase Auth via cookie dan memverifikasi JWT menggunakan getClaims().
 * PENTING: Jangan menjalankan logika lain di antara createServerClient() dan getClaims().
 */
export async function updateSession(request: NextRequest): Promise<{
  supabaseResponse: NextResponse;
  claims: SupabaseClaims | null;
}> {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return { supabaseResponse, claims: null };
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        if (headers) {
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const claims = (data?.claims as SupabaseClaims | undefined) ?? null;

  return { supabaseResponse, claims };
}
