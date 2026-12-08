import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseJson, requireApiUser } from "@/lib/api";
import { categorySchema, reorderSchema } from "@/lib/validations";
import { slugify } from "@/lib/utils";

async function uniqueCategorySlug(name: string, excludeId?: number) {
  const base = slugify(name) || "kategori";
  let slug = base;
  let i = 1;
  while (true) {
    const found = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
    if (!found || found.id === excludeId) return slug;
    i++;
    slug = `${base}-${i}`;
  }
}

export const GET = handle(async () => {
  await requireApiUser(["ADMIN"]);
  const categories = await prisma.category.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: {
      _count: {
        select: {
          menus: { where: { deletedAt: null } },
        },
      },
    },
  });

  return ok({
    data: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      sortOrder: c.sortOrder,
      isActive: c.isActive,
      menuCount: c._count.menus,
      createdAt: c.createdAt.toISOString(),
    })),
  });
});

export const POST = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const input = await parseJson(req, categorySchema);
  const slug = await uniqueCategorySlug(input.name);

  let sortOrder = input.sortOrder;
  if (sortOrder === 0) {
    const last = await prisma.category.findFirst({
      where: { deletedAt: null },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });
    sortOrder = (last?.sortOrder ?? 0) + 1;
  }

  const created = await prisma.category.create({
    data: {
      name: input.name,
      slug,
      description: input.description,
      sortOrder,
      isActive: input.isActive,
    },
  });
  return ok({ data: created }, { status: 201 });
});

/** Mengubah urutan kategori sekaligus. */
export const PATCH = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const { ids } = await parseJson(req, reorderSchema);
  const count = await prisma.category.count({ where: { id: { in: ids }, deletedAt: null } });
  if (count !== ids.length) throw new AppError("Daftar kategori tidak valid.", 400);

  await prisma.$transaction(
    ids.map((id, idx) =>
      prisma.category.update({
        where: { id },
        data: { sortOrder: idx + 1 },
      }),
    ),
  );
  return ok({ success: true });
});
