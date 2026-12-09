import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseIntParam, parseJson, requireApiUser } from "@/lib/api";
import { menuQuickUpdateSchema, menuSchema } from "@/lib/validations";
import { slugify } from "@/lib/utils";
import { normalizeVariants, serializeAdminMenu } from "@/lib/admin/menu-helpers";

const D = Prisma.Decimal;
type Ctx = { params: Promise<{ id: string }> };

export const GET = handle<Ctx>(async (_req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);

  const menu = await prisma.menu.findFirst({
    where: { id, deletedAt: null },
    include: {
      category: { select: { id: true, name: true, isActive: true } },
      variants: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      addons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      _count: { select: { orderItems: true } },
    },
  });
  if (!menu) throw new AppError("Menu tidak ditemukan.", 404);
  return ok({ data: serializeAdminMenu(menu) });
});

export const PUT = handle<Ctx>(async (req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);
  const input = await parseJson(req, menuSchema);

  const existing = await prisma.menu.findFirst({
    where: { id, deletedAt: null },
    include: {
      variants: { where: { deletedAt: null } },
      addons: { where: { deletedAt: null } },
    },
  });
  if (!existing) throw new AppError("Menu tidak ditemukan.", 404);

  const category = await prisma.category.findFirst({
    where: { id: input.categoryId, deletedAt: null },
  });
  if (!category) throw new AppError("Kategori tidak ditemukan.", 404);

  let slug = existing.slug;
  if (input.name !== existing.name) {
    const base = slugify(input.name) || "menu";
    slug = base;
    let n = 1;
    while (true) {
      const conflict = await prisma.menu.findUnique({ where: { slug }, select: { id: true } });
      if (!conflict || conflict.id === id) break;
      n++;
      slug = `${base}-${n}`;
    }
  }

  const variants = normalizeVariants(input.variants);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.menu.update({
      where: { id },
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
      },
    });

    // Sinkronisasi varian tanpa merusak riwayat order
    const keepVariantIds = new Set(variants.map((v) => v.id).filter((x): x is number => typeof x === "number"));
    for (const oldVar of existing.variants) {
      if (!keepVariantIds.has(oldVar.id)) {
        const used = await tx.orderItem.count({ where: { variantId: oldVar.id } });
        if (used > 0) {
          await tx.menuVariant.update({
            where: { id: oldVar.id },
            data: { deletedAt: new Date(), isAvailable: false, isDefault: false },
          });
        } else {
          await tx.menuVariant.delete({ where: { id: oldVar.id } });
        }
      }
    }

    for (let i = 0; i < variants.length; i++) {
      const v = variants[i]!;
      const payload = {
        name: v.name,
        priceAdjustment: new D(v.priceAdjustment),
        isAvailable: v.isAvailable,
        isDefault: v.isDefault,
        sortOrder: i + 1,
      };
      if (v.id && existing.variants.some((ev) => ev.id === v.id)) {
        await tx.menuVariant.update({ where: { id: v.id }, data: payload });
      } else {
        await tx.menuVariant.create({ data: { menuId: id, ...payload } });
      }
    }

    // Sinkronisasi add-ons tanpa merusak riwayat order
    const keepAddonIds = new Set(input.addons.map((a) => a.id).filter((x): x is number => typeof x === "number"));
    for (const oldAddon of existing.addons) {
      if (!keepAddonIds.has(oldAddon.id)) {
        const used = await tx.orderItemAddon.count({ where: { addonId: oldAddon.id } });
        if (used > 0) {
          await tx.menuAddon.update({
            where: { id: oldAddon.id },
            data: { deletedAt: new Date(), isAvailable: false },
          });
        } else {
          await tx.menuAddon.delete({ where: { id: oldAddon.id } });
        }
      }
    }

    for (let i = 0; i < input.addons.length; i++) {
      const a = input.addons[i]!;
      const payload = {
        name: a.name,
        price: new D(a.price),
        isAvailable: a.isAvailable,
        sortOrder: i + 1,
      };
      if (a.id && existing.addons.some((ea) => ea.id === a.id)) {
        await tx.menuAddon.update({ where: { id: a.id }, data: payload });
      } else {
        await tx.menuAddon.create({ data: { menuId: id, ...payload } });
      }
    }

    return tx.menu.findUniqueOrThrow({
      where: { id },
      include: {
        category: { select: { id: true, name: true, isActive: true } },
        variants: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
        addons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
        _count: { select: { orderItems: true } },
      },
    });
  });

  return ok({ data: serializeAdminMenu(updated) });
});

export const PATCH = handle<Ctx>(async (req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);
  const input = await parseJson(req, menuQuickUpdateSchema);

  const existing = await prisma.menu.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new AppError("Menu tidak ditemukan.", 404);

  let nextStock = existing.stock;
  let nextAvailable = input.isAvailable ?? existing.isAvailable;

  if (typeof input.addStock === "number") {
    nextStock = (existing.stock ?? 0) + input.addStock;
    if (nextStock > 0) nextAvailable = true;
  } else if (input.stock !== undefined) {
    nextStock = input.stock;
    if (nextStock === 0) nextAvailable = false;
    else if (nextStock !== null && nextStock > 0 && input.isAvailable === undefined) {
      nextAvailable = true;
    }
  }

  const updated = await prisma.menu.update({
    where: { id },
    data: {
      stock: nextStock,
      isAvailable: nextAvailable,
      isRecommended: input.isRecommended ?? existing.isRecommended,
      isActive: input.isActive ?? existing.isActive,
    },
    include: {
      category: { select: { id: true, name: true, isActive: true } },
      variants: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      addons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      _count: { select: { orderItems: true } },
    },
  });

  return ok({ data: serializeAdminMenu(updated) });
});

export const DELETE = handle<Ctx>(async (_req, ctx) => {
  await requireApiUser(["ADMIN"]);
  const id = parseIntParam((await ctx.params).id);

  const existing = await prisma.menu.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new AppError("Menu tidak ditemukan.", 404);

  const usedCount = await prisma.orderItem.count({ where: { menuId: id } });
  if (usedCount > 0) {
    // Soft delete agar riwayat transaksi tetap utuh
    await prisma.menu.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
        isAvailable: false,
        slug: `${existing.slug}-del-${Date.now()}`,
      },
    });
    return ok({ success: true, softDeleted: true });
  }

  await prisma.menu.delete({ where: { id } });
  return ok({ success: true, softDeleted: false });
});
