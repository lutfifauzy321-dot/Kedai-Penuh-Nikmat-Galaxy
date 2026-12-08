import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AppError, handle, ok, requireApiUser } from "@/lib/api";

const MAX_BYTES = 2.5 * 1024 * 1024; // 2.5 MB

function detectImageExt(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  )
    return "png";
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  )
    return "webp";
  return null;
}

export const POST = handle(async (req) => {
  await requireApiUser(["ADMIN"]);

  const formData = await req.formData().catch(() => {
    throw new AppError("Form upload tidak valid.", 400);
  });
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new AppError("Pilih file gambar terlebih dahulu.", 400);
  }
  if (file.size <= 0) {
    throw new AppError("File gambar kosong.", 400);
  }
  if (file.size > MAX_BYTES) {
    throw new AppError("Ukuran gambar maksimal 2,5 MB.", 413);
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const ext = detectImageExt(buf);
  if (!ext) {
    throw new AppError("Format gambar harus JPG, PNG, atau WebP.", 415);
  }

  const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${ext}`;
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, filename), buf);

  return ok({ url: `/api/media/${filename}`, filename });
});
