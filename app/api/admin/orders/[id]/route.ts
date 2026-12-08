import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseJson, requireApiUser } from "@/lib/api";
import { orderDetailInclude, serializeOrder } from "@/lib/orders/queries";
import { changeOrderStatus, confirmCashPayment } from "@/lib/orders/service";
import { statusUpdateSchema } from "@/lib/validations";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle<Ctx>(async (_req, ctx) => {
  await requireApiUser(["ADMIN", "CASHIER"]);
  const { id } = await ctx.params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: orderDetailInclude,
  });
  if (!order) throw new AppError("Pesanan tidak ditemukan.", 404);
  return ok({ data: serializeOrder(order, { includeLogs: true }) });
});

const actionSchema = z.union([
  z.object({ action: z.literal("confirm_cash") }),
  statusUpdateSchema.extend({ action: z.literal("update_status").optional() }),
]);

export const PATCH = handle<Ctx>(async (req, ctx) => {
  const user = await requireApiUser(["ADMIN", "CASHIER"]);
  const { id } = await ctx.params;
  const body = await parseJson(req, actionSchema);

  if ("action" in body && body.action === "confirm_cash") {
    await confirmCashPayment(id, user);
  } else if ("status" in body) {
    await changeOrderStatus(id, body.status, user, body.note);
  }

  const updated = await prisma.order.findUniqueOrThrow({
    where: { id },
    include: orderDetailInclude,
  });
  return ok({ data: serializeOrder(updated, { includeLogs: true }) });
});
