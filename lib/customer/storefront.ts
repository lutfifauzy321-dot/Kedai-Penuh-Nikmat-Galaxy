import "server-only";
import { prisma } from "@/lib/db/prisma";
import { formatOperatingHoursSummary, getOpenState, getSettings } from "@/lib/settings";
import { getMidtransConfig, isSimulationMode } from "@/lib/payment/midtrans";
import { toNumber } from "@/lib/utils";
import type { CustomerCategoryDTO, CustomerMenuDTO } from "@/types";

export async function getCustomerStorefront(tableToken: string) {
  const table = await prisma.restaurantTable.findFirst({
    where: { token: tableToken, isActive: true, deletedAt: null },
    select: { id: true, number: true, name: true, capacity: true, location: true, token: true },
  });
  if (!table) return null;

  const [settings, categoriesRaw, menusRaw, paymentMethodsRaw] = await Promise.all([
    getSettings(),
    prisma.category.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
    prisma.menu.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        category: { isActive: true, deletedAt: null },
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        variants: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
        addons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.paymentMethod.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { code: true, name: true, description: true, provider: true },
    }),
  ]);

  const activeCatIds = new Set(menusRaw.map((m) => m.categoryId));
  const categories: CustomerCategoryDTO[] = categoriesRaw.filter((c) => activeCatIds.has(c.id));

  const menus: CustomerMenuDTO[] = menusRaw.map((m) => ({
    id: m.id,
    slug: m.slug,
    name: m.name,
    description: m.description,
    price: toNumber(m.price),
    stock: m.stock,
    imageUrl: m.imageUrl,
    isAvailable: m.isAvailable && (m.stock === null || m.stock > 0),
    isRecommended: m.isRecommended,
    categoryId: m.categoryId,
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
  }));

  const openState = getOpenState(settings);
  const midtrans = getMidtransConfig();

  return {
    table,
    restaurant: {
      name: settings.restaurantName,
      tagline: settings.tagline,
      logoUrl: settings.logoUrl,
      address: settings.address,
      phone: settings.phone,
      taxType: settings.taxType,
      taxPercent: toNumber(settings.taxPercent),
      taxFixedAmount: toNumber(settings.taxFixedAmount),
      serviceChargeType: settings.serviceChargeType,
      serviceChargePercent: toNumber(settings.serviceChargePercent),
      serviceChargeFixedAmount: toNumber(settings.serviceChargeFixedAmount),
      openTime: settings.openTime,
      closeTime: settings.closeTime,
      operatingShifts: settings.operatingShifts,
      operatingHoursSummary: formatOperatingHoursSummary(
        settings.operatingShifts,
        settings.openTime,
        settings.closeTime,
      ),
      isOpen: openState.open,
      closedMessage: openState.message,
    },
    categories,
    menus,
    paymentMethods: paymentMethodsRaw,
    paymentMode: (midtrans ? "MIDTRANS" : isSimulationMode() ? "SIMULATION" : "UNCONFIGURED") as
      | "MIDTRANS"
      | "SIMULATION"
      | "UNCONFIGURED",
  };
}
