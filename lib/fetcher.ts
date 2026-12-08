"use client";

/** Helper fetch JSON untuk komponen client dengan pesan error yang konsisten. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
  }
}

export async function apiFetch<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, headers, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: {
        Accept: "application/json",
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth")) {
      const area = window.location.pathname.startsWith("/cashier") ? "/cashier/login" : "/admin/login";
      if (window.location.pathname.startsWith("/admin") || window.location.pathname.startsWith("/cashier")) {
        window.location.href = `${area}?next=${encodeURIComponent(window.location.pathname)}`;
      }
    }
    throw new ApiError((data && (data as { error?: string }).error) || `Permintaan gagal (${res.status})`, res.status, (data as { details?: unknown })?.details);
  }
  return data as T;
}
