/**
 * Penandatanganan & verifikasi token sesi (JWT HS256).
 * File ini aman dipakai di Edge runtime (middleware).
 */
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "kpg_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 jam

export type SessionRole = "ADMIN" | "CASHIER";

export interface SessionPayload {
  sub: string; // user id
  role: SessionRole;
  name: string;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET belum diatur atau kurang dari 32 karakter.");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role, name: payload.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .setIssuer("kpg")
    .sign(getSecretKey());
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { issuer: "kpg", algorithms: ["HS256"] });
    const role = payload.role;
    if (typeof payload.sub !== "string" || (role !== "ADMIN" && role !== "CASHIER")) return null;
    return { sub: payload.sub, role, name: String(payload.name ?? "") };
  } catch {
    return null;
  }
}
