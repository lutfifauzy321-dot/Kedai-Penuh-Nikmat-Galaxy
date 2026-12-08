import { AppError, handle, ok, parseJson } from "@/lib/api";
import { rateLimit } from "@/lib/auth/rate-limit";
import { createOrder } from "@/lib/orders/service";
import { getAppUrl } from "@/lib/qr";
import { createOrderSchema } from "@/lib/validations";

export const POST = handle(async (req) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = rateLimit(`checkout:${ip}`, 15, 60_000);
  if (!rl.ok) {
    throw new AppError("Terlalu banyak permintaan pemesanan. Tunggu sebentar lalu coba lagi.", 429);
  }

  const input = await parseJson(req, createOrderSchema);
  const appUrl = getAppUrl(req);
  const created = await createOrder(input, appUrl, input.tableToken);

  return ok(created, { status: 201 });
});
