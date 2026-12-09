import { Prisma } from "@prisma/client";
import { toNumber } from "@/lib/utils";

export function serializeAdminMenu(
  m: Prisma.MenuGetPayload<{
    include: {
      category: { select: { id: true; name: true; isActive: true } };
      variants: true;
      addons: true;
      _count: { select: { orderItems: true } };
    };
  }>,
) {
  return {
    id: m.id,
    name: m.name,
    slug: m.slug,
    description: m.description,
    price: toNumber(m.price),
    stock: m.stock,
    imageUrl: m.imageUrl,
    categoryId: m.categoryId,
    categoryName: m.category.name,
    categoryActive: m.category.isActive,
    isAvailable: m.isAvailable,
    isRecommended: m.isRecommended,
    isActive: m.isActive,
    sortOrder: m.sortOrder,
    orderCount: m._count.orderItems,
    variants: m.variants.map((v) => ({
      id: v.id,
      name: v.name,
      priceAdjustment: toNumber(v.priceAdjustment),
      isAvailable: v.isAvailable,
      isDefault: v.isDefault,
    })),
    addons: m.addons.map((a) => ({
      id: a.id,
      name: a.name,
      price: toNumber(a.price),
      isAvailable: a.isAvailable,
    })),
    updatedAt: m.updatedAt.toISOString(),
  };
}

export function normalizeVariants<
  T extends { id?: number; name: string; priceAdjustment: number; isAvailable: boolean; isDefault: boolean },
>(variants: T[]): T[] {
  if (variants.length === 0) return [];
  let foundDefault = false;
  const out = variants.map((v) => {
    if (v.isDefault && !foundDefault) {
      foundDefault = true;
      return v;
    }
    return { ...v, isDefault: false };
  });
  if (!foundDefault && out[0]) {
    out[0] = { ...out[0], isDefault: true };
  }
  return out;
}
