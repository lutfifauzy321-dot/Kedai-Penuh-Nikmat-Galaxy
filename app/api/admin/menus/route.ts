import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseJson, requireApiUser } from "@/lib/api";
import { menuSchema } from "@/lib/validations";
import { slugify } from "@/lib/utils";
import { normalizeVariants, serializeAdminMenu } from "@/lib/admin/menu-helpers";

const D = Prisma.Decimal;

async function uniqueMenuSlug(name: string, excludeId?: number) {
  const base = slugify(name) || "menu";
  let slug = base;
  let n = 1;
  while (true) {
    const existing = await prisma.menu.findUnique({ where: { slug }, select: { id: true } });
    if (!existing || existing.id === excludeId) return slug;
    n++;
    slug = `${base}-${n}`;
  }
}

export const GET = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const categoryIdRaw = url.searchParams.get("categoryId");
  const status = url.searchParams.get("status") ?? "all";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(50, Math.max(5, Number(url.searchParams.get("pageSize") ?? 10) || 10));

  const where: Prisma.MenuWhereInput = { deletedAt: null };
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ];
  }
  if (categoryIdRaw && categoryIdRaw !== "all") {
    const catId = Number(categoryIdRaw);
    if (Number.isInteger(catId) && catId > 0) where.categoryId = catId;
  }
  if (status === "available") {
    where.isActive = true;
    where.isAvailable = true;
  } else if (status === "unavailable") {
    where.isActive = true;
    where.isAvailable = false;
  } else if (status === "inactive") {
    where.isActive = false;
  }

  const [total, rows] = await Promise.all([
    prisma.menu.count({ where }),
    prisma.menu.findMany({
      where,
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: { select: { id: true, name: true, isActive: true } },
        variants: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
        addons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
        _count: { select: { orderItems: true } },
      },
    }),
  ]);

  return ok({
    data: rows.map(serializeAdminMenu),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});

export const POST = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const input = await parseJson(req, menuSchema);

  const category = await prisma.category.findFirst({
    where: { id: input.categoryId, deletedAt: null },
  });
  if (!category) throw new AppError("Kategori tidak ditemukan.", 404);

  const slug = await uniqueMenuSlug(input.name);
  const variants = normalizeVariants(input.variants);

  const created = await prisma.menu.create({
    data: {
      name: input.name,
      slug,
      description: input.description,
      price: new D(input.price),
      stock: input.stock,
      categoryId: input.categoryId,
      imageUrl: input.imageUrl,
      isAvailable: input.stock === 0 ? false : input.isAvailable,
      isRecommended: input.isRecommended,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
      variants: {
        create: variants.map((v, idx) => ({
          name: v.name,
          priceAdjustment: new D(v.priceAdjustment),
          isAvailable: v.isAvailable,
          isDefault: v.isDefault,
          sortOrder: idx + 1,
        })),
      },
      addons: {
        create: input.addons.map((a, idx) => ({
          name: a.name,
          price: new D(a.price),
          isAvailable: a.isAvailable,
          sortOrder: idx + 1,
        })),
      },
    },
    include: {
      category: { select: { id: true, name: true, isActive: true } },
      variants: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      addons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      _count: { select: { orderItems: true } },
    },
  });

  return ok({ data: serializeAdminMenu(created) }, { status: 201 });
});
