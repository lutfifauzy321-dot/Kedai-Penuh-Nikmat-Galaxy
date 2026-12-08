import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseJson, requireApiUser } from "@/lib/api";
import { tableSchema } from "@/lib/validations";
import { ACTIVE_ORDER_STATUSES } from "@/lib/orders/status";
import { buildTableOrderUrl, generateQrDataUrl, generateTableToken } from "@/lib/qr";

export const GET = handle(async (req) => {
  await requireApiUser(["ADMIN", "CASHIER"]);
  const tables = await prisma.restaurantTable.findMany({
    where: { deletedAt: null },
    orderBy: [{ number: "asc" }, { id: "asc" }],
    include: {
      _count: {
        select: {
          orders: true,
        },
      },
      orders: {
        where: { status: { in: ACTIVE_ORDER_STATUSES } },
        select: { id: true, orderNumber: true, status: true },
      },
    },
  });

  const data = await Promise.all(
    tables.map(async (t) => {
      const orderUrl = buildTableOrderUrl(t.token, req);
      const qrDataUrl = await generateQrDataUrl(orderUrl, 360);
      return {
        id: t.id,
        number: t.number,
        name: t.name,
        token: t.token,
        capacity: t.capacity,
        location: t.location,
        isActive: t.isActive,
        totalOrders: t._count.orders,
        activeOrdersCount: t.orders.length,
        activeOrders: t.orders,
        orderUrl,
        qrDataUrl,
        createdAt: t.createdAt.toISOString(),
      };
    }),
  );

  return ok({ data });
});

export const POST = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const input = await parseJson(req, tableSchema);

  const conflict = await prisma.restaurantTable.findFirst({
    where: { number: input.number, deletedAt: null },
  });
  if (conflict) {
    throw new AppError(`Meja dengan kode "${input.number}" sudah ada.`, 409);
  }

  let token = generateTableToken();
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.restaurantTable.findUnique({ where: { token }, select: { id: true } });
    if (!exists) break;
    token = generateTableToken();
  }

  const created = await prisma.restaurantTable.create({
    data: {
      number: input.number,
      name: input.name,
      capacity: input.capacity,
      location: input.location,
      isActive: input.isActive,
      token,
    },
  });

  const orderUrl = buildTableOrderUrl(created.token, req);
  const qrDataUrl = await generateQrDataUrl(orderUrl, 360);

  return ok(
    {
      data: {
        ...created,
        totalOrders: 0,
        activeOrdersCount: 0,
        activeOrders: [],
        orderUrl,
        qrDataUrl,
      },
    },
    { status: 201 },
  );
});
