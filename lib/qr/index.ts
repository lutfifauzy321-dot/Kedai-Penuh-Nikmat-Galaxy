import "server-only";
import crypto from "node:crypto";
import QRCode from "qrcode";

/** Base URL publik aplikasi (untuk QR & callback). */
export function getAppUrl(req?: Request): string {
  const env = process.env.APP_URL?.trim();
  if (env) return env.replace(/\/+$/, "");
  if (req) {
    const url = new URL(req.url);
    return `${url.protocol}//${url.host}`;
  }
  return "http://localhost:3000";
}

/** Token meja acak 24 karakter (base64url, ~144 bit entropi) — tidak dapat ditebak. */
export function generateTableToken(): string {
  return crypto.randomBytes(18).toString("base64url");
}

export function buildTableOrderUrl(token: string, req?: Request): string {
  return `${getAppUrl(req)}/order/${token}`;
}

export async function generateQrPng(text: string, width = 800): Promise<Buffer> {
  return QRCode.toBuffer(text, {
    type: "png",
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#252525", light: "#FFFFFF" },
  });
}

export async function generateQrDataUrl(text: string, width = 480): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#252525", light: "#FFFFFF" },
  });
}
