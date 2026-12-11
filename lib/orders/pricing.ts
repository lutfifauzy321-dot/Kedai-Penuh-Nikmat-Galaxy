import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import type { CartItemInput } from "@/lib/validations";

type Db = PrismaClient | Prisma.TransactionClient;
const D = Prisma.Decimal;

export interface QuoteLine {
  index: number;
  menuId: number;
  menuName: string;
  imageUrl: string | null;
  variantId: number | null;
  variantName: string | null;
  addons: { id: number; name: string; price: Prisma.Decimal }[];
  unitPrice: Prisma.Decimal;
  addonsTotal: Prisma.Decimal;
  quantity: number;
  lineTotal: Prisma.Decimal;
  notes: string | null;
}

export interface QuoteIssue {
  index: number;
  message: string;
}

export interface Quote {
  table: { id: number; name: string; number: string };
  lines: QuoteLine[];
  issues: QuoteIssue[];
  subtotal: Prisma.Decimal;
  taxType: "PERCENT" | "FIXED";
  taxPercent: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  serviceChargeType: "PERCENT" | "FIXED";
  serviceChargePercent: Prisma.Decimal;
  serviceChargeAmount: Prisma.Decimal;
  total: Prisma.Decimal;
}

export class TableNotFoundError extends Error {}

const roundRupiah = (v: Prisma.Decimal) => v.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);

/**
 * Menghitung ulang seluruh harga di server berdasarkan data database.
 * Harga dari browser TIDAK pernah dipakai — client hanya mengirim ID & jumlah.
 *
 * Rumus:
 *   subtotal       = Σ (harga menu + penyesuaian varian + Σ add-on) × qty
 *   service charge = mode PERCENT: subtotal × service%
 *                    mode FIXED  : nominal rupiah tetap (jika subtotal > 0)
 *   pajak          = mode PERCENT: (subtotal + service charge) × pajak%
 *                    mode FIXED  : nominal rupiah tetap (jika subtotal > 0)
 *   total          = subtotal + service charge + pajak
 */
export async function buildQuote(
  db: Db,
  input: { tableToken: string; items: CartItemInput[] },
  settings: {
    taxType?: "PERCENT" | "FIXED";
    taxPercent: Prisma.Decimal;
    taxFixedAmount?: Prisma.Decimal;
    serviceChargeType?: "PERCENT" | "FIXED";
    serviceChargePercent: Prisma.Decimal;
    serviceChargeFixedAmount?: Prisma.Decimal;
  },
): Promise<Quote> {
  const table = await db.restaurantTable.findFirst({
    where: { token: input.tableToken, isActive: true, deletedAt: null },
    select: { id: true, name: true, number: true },
  });
  if (!table) throw new TableNotFoundError("Meja tidak ditemukan atau sedang tidak aktif.");

  const menuIds = [...new Set(input.items.map((i) => i.menuId))];
  const menus = await db.menu.findMany({
    where: { id: { in: menuIds }, deletedAt: null },
    include: {
      category: { select: { isActive: true, deletedAt: true } },
      variants: { where: { deletedAt: null } },
      addons: { where: { deletedAt: null } },
    },
  });
  const menuMap = new Map(menus.map((m) => [m.id, m]));

  const lines: QuoteLine[] = [];
  const issues: QuoteIssue[] = [];
  const requestedByMenu = new Map<number, number>();

  input.items.forEach((item, index) => {
    const menu = menuMap.get(item.menuId);
    if (!menu || !menu.isActive || !menu.category.isActive || menu.category.deletedAt) {
      issues.push({ index, message: "Menu ini sudah tidak tersedia." });
      return;
    }
    if (!menu.isAvailable || (menu.stock !== null && menu.stock <= 0)) {
      issues.push({ index, message: `${menu.name} sedang habis.` });
      return;
    }
    if (menu.stock !== null) {
      const nextQty = (requestedByMenu.get(menu.id) ?? 0) + item.quantity;
      if (nextQty > menu.stock) {
        issues.push({
          index,
          message: `Stok ${menu.name} tersisa ${menu.stock} porsi.`,
        });
        return;
      }
      requestedByMenu.set(menu.id, nextQty);
    }

    let variant: (typeof menu.variants)[number] | null = null;
    if (menu.variants.length > 0) {
      variant = menu.variants.find((v) => v.id === item.variantId) ?? null;
      if (!variant) {
        issues.push({ index, message: `Pilih varian untuk ${menu.name}.` });
        return;
      }
      if (!variant.isAvailable) {
        issues.push({ index, message: `Varian ${variant.name} untuk ${menu.name} sedang habis.` });
        return;
      }
    } else if (item.variantId) {
      issues.push({ index, message: `Varian untuk ${menu.name} tidak valid.` });
      return;
    }

    const addonIds = [...new Set(item.addonIds ?? [])];
    const addons: QuoteLine["addons"] = [];
    for (const id of addonIds) {
      const addon = menu.addons.find((a) => a.id === id);
      if (!addon) {
        issues.push({ index, message: `Add-on untuk ${menu.name} tidak valid.` });
        return;
      }
      if (!addon.isAvailable) {
        issues.push({ index, message: `Add-on ${addon.name} sedang habis.` });
        return;
      }
      addons.push({ id: addon.id, name: addon.name, price: addon.price });
    }

    const unitPrice = new D(menu.price).plus(variant ? variant.priceAdjustment : 0);
    if (unitPrice.lessThan(0)) {
      issues.push({ index, message: `Harga ${menu.name} tidak valid.` });
      return;
    }
    const addonsTotal = addons.reduce((sum, a) => sum.plus(a.price), new D(0));
    const lineTotal = unitPrice.plus(addonsTotal).times(item.quantity);

    lines.push({
      index,
      menuId: menu.id,
      menuName: menu.name,
      imageUrl: menu.imageUrl,
      variantId: variant?.id ?? null,
      variantName: variant?.name ?? null,
      addons,
      unitPrice,
      addonsTotal,
      quantity: item.quantity,
      lineTotal,
      notes: item.notes?.trim() || null,
    });
  });

  const subtotal = lines.reduce((s, l) => s.plus(l.lineTotal), new D(0));
  const taxType: "PERCENT" | "FIXED" = settings.taxType === "FIXED" ? "FIXED" : "PERCENT";
  const serviceChargeType: "PERCENT" | "FIXED" =
    settings.serviceChargeType === "FIXED" ? "FIXED" : "PERCENT";

  let serviceChargePercent: Prisma.Decimal;
  let serviceChargeAmount: Prisma.Decimal;
  if (serviceChargeType === "FIXED") {
    serviceChargePercent = new D(0);
    const fixedService = new D(settings.serviceChargeFixedAmount ?? 0);
    serviceChargeAmount = subtotal.greaterThan(0) ? roundRupiah(fixedService) : new D(0);
  } else {
    serviceChargePercent = new D(settings.serviceChargePercent);
    serviceChargeAmount = roundRupiah(subtotal.times(serviceChargePercent).dividedBy(100));
  }

  let taxPercent: Prisma.Decimal;
  let taxAmount: Prisma.Decimal;
  if (taxType === "FIXED") {
    taxPercent = new D(0);
    const fixed = new D(settings.taxFixedAmount ?? 0);
    taxAmount = subtotal.greaterThan(0) ? roundRupiah(fixed) : new D(0);
  } else {
    taxPercent = new D(settings.taxPercent);
    taxAmount = roundRupiah(subtotal.plus(serviceChargeAmount).times(taxPercent).dividedBy(100));
  }

  const total = subtotal.plus(serviceChargeAmount).plus(taxAmount);

  return {
    table,
    lines,
    issues,
    subtotal,
    taxType,
    taxPercent,
    taxAmount,
    serviceChargeType,
    serviceChargePercent,
    serviceChargeAmount,
    total,
  };
}

/** Serialisasi quote agar aman dikirim sebagai JSON (Decimal → number). */
export function serializeQuote(q: Quote) {
  return {
    table: q.table,
    issues: q.issues,
    lines: q.lines.map((l) => ({
      ...l,
      addons: l.addons.map((a) => ({ ...a, price: a.price.toNumber() })),
      unitPrice: l.unitPrice.toNumber(),
      addonsTotal: l.addonsTotal.toNumber(),
      lineTotal: l.lineTotal.toNumber(),
    })),
    subtotal: q.subtotal.toNumber(),
    taxType: q.taxType,
    taxPercent: q.taxPercent.toNumber(),
    taxAmount: q.taxAmount.toNumber(),
    serviceChargeType: q.serviceChargeType,
    serviceChargePercent: q.serviceChargePercent.toNumber(),
    serviceChargeAmount: q.serviceChargeAmount.toNumber(),
    total: q.total.toNumber(),
  };
}
export type SerializedQuote = ReturnType<typeof serializeQuote>;
