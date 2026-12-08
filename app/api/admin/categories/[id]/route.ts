import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseIntParam, parseJson, requireApiUser } from "@/lib/api";
import { categorySchema } from "@/lib/validations";
import { slugify } from "@/lib/utils";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle<Ctx>(async (req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);
  const input = await parseJson(req, categorySchema);

  const existing = await prisma.category.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new AppError("Kategori tidak ditemukan.", 404);

  let slug = existing.slug;
  if (input.name !== existing.name) {
    const base = slugify(input.name) || "kategori";
    slug = base;
    let n = 1;
    while (true) {
      const conflict = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
      if (!conflict || conflict.id === id) break;
      n++;
      slug = `${base}-${n}`;
    }
  }

  const updated = await prisma.category.update({
    where: { id },
    data: {
      name: input.name,
      slug,
      description: input.description,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    },
  });
  return ok({ data: updated });
});

export const DELETE = handle<Ctx>(async (_req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);

  const category = await prisma.category.findFirst({
    where: { id, deletedAt: null },
    include: {
      _count: {
        select: {
          menus: { where: { deletedAt: null } },
        },
      },
    },
  });
  if (!category) throw new AppError("Kategori tidak ditemukan.", 404);

  if (category._count.menus > 0) {
    throw new AppError(
      `Kategori "${category.name}" masih memiliki ${category._count.menus} menu aktif. Pindahkan atau hapus menu terlebih dahulu.`,
      409,
    );
  }

  const anyMenusEver = await prisma.menu.count({ where: { categoryId: id } });
  if (anyMenusEver > 0) {
    await prisma.category.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false, slug: `${category.slug}-del-${Date.now()}` },
    });
  } else {
    await prisma.category.delete({ where: { id } });
  }

  return ok({ success: true });
});
