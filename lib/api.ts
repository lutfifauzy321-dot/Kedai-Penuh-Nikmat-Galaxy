import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { Prisma } from "@prisma/client";
import { getCurrentUser, type AuthUser } from "@/lib/auth/session";
import type { SessionRole } from "@/lib/auth/jwt";

/** Error yang aman ditampilkan ke pengguna. */
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status });
}

export async function requireApiUser(roles: SessionRole[]): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("Sesi berakhir. Silakan login kembali.", 401);
  if (!roles.includes(user.role)) throw new AppError("Anda tidak memiliki akses ke fitur ini.", 403);
  return user;
}

export async function parseJson<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("Format data tidak valid.", 400);
  }
  return schema.parse(body);
}

export function parseQuery<S extends ZodTypeAny>(req: Request, schema: S): z.infer<S> {
  const url = new URL(req.url);
  return schema.parse(Object.fromEntries(url.searchParams.entries()));
}

/** Membungkus route handler agar error terformat konsisten. */
export function handle<Ctx = unknown>(fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      return toErrorResponse(err);
    }
  };
}

export function toErrorResponse(err: unknown): Response {
  if (err instanceof AppError) return fail(err.message, err.status, err.details);
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return fail(first?.message ?? "Data tidak valid.", 422, err.flatten().fieldErrors);
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return fail("Data dengan nilai yang sama sudah ada.", 409);
    if (err.code === "P2025") return fail("Data tidak ditemukan.", 404);
    if (err.code === "P2003") return fail("Data masih digunakan oleh data lain.", 409);
  }
  console.error("[API ERROR]", err);
  return fail("Terjadi kesalahan pada server. Silakan coba lagi.", 500);
}

export function parseIntParam(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new AppError("ID tidak valid.", 400);
  return n;
}
