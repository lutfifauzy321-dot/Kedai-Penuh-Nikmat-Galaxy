/**
 * Skema validasi Zod — dipakai bersama oleh form (client) dan API (server).
 */
import { z } from "zod";

const trimmed = (max: number, label: string) =>
  z.string({ required_error: `${label} wajib diisi` }).trim().min(1, `${label} wajib diisi`).max(max, `${label} maksimal ${max} karakter`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const rupiah = (label: string) =>
  z.coerce
    .number({ invalid_type_error: `${label} harus berupa angka` })
    .int(`${label} harus bilangan bulat (Rupiah)`)
    .min(0, `${label} tidak boleh negatif`)
    .max(100_000_000, `${label} terlalu besar`);

const percent = z.coerce.number().min(0, "Minimal 0%").max(100, "Maksimal 100%");

// ============================================================
// AUTH
// ============================================================
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi").max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

// ============================================================
// CATEGORY
// ============================================================
export const categorySchema = z.object({
  name: trimmed(100, "Nama kategori"),
  description: optionalText(255),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categorySchema>;

export const reorderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(500),
});

// ============================================================
// MENU
// ============================================================
export const imageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "URL gambar tidak valid")
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const variantSchema = z.object({
  id: z.number().int().positive().optional(),
  name: trimmed(100, "Nama varian"),
  priceAdjustment: z.coerce
    .number({ invalid_type_error: "Harus angka" })
    .int("Harus bilangan bulat")
    .min(-10_000_000)
    .max(10_000_000)
    .default(0),
  isAvailable: z.boolean().default(true),
  isDefault: z.boolean().default(false),
});

export const addonSchema = z.object({
  id: z.number().int().positive().optional(),
  name: trimmed(100, "Nama add-on"),
  price: rupiah("Harga add-on"),
  isAvailable: z.boolean().default(true),
});

export const menuSchema = z.object({
  name: trimmed(150, "Nama menu"),
  description: optionalText(2000),
  price: rupiah("Harga").refine((v) => v > 0, "Harga harus lebih dari 0"),
  stock: z
    .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().int("Stok harus bilangan bulat").min(0, "Stok tidak boleh negatif").max(100000, "Stok terlalu besar")])
    .transform((v) => (v === "" || v === undefined || v === null ? null : v)),
  categoryId: z.coerce.number({ invalid_type_error: "Pilih kategori" }).int().positive("Pilih kategori"),
  imageUrl: imageUrlSchema,
  isAvailable: z.boolean().default(true),
  isRecommended: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  variants: z.array(variantSchema).max(20, "Maksimal 20 varian").default([]),
  addons: z.array(addonSchema).max(30, "Maksimal 30 add-on").default([]),
});
export type MenuInput = z.input<typeof menuSchema>;
export type MenuParsed = z.infer<typeof menuSchema>;

export const menuQuickUpdateSchema = z.object({
  isAvailable: z.boolean().optional(),
  isRecommended: z.boolean().optional(),
  isActive: z.boolean().optional(),
  stock: z.number().int().min(0).max(100000).nullable().optional(),
  addStock: z.number().int().min(1, "Jumlah tambah stok minimal 1").max(10000).optional(),
});

// ============================================================
// TABLE
// ============================================================
export const tableSchema = z.object({
  number: z
    .string()
    .trim()
    .min(1, "Nomor meja wajib diisi")
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, "Hanya huruf, angka, dan tanda minus"),
  name: trimmed(50, "Nama meja"),
  capacity: z.coerce.number().int().min(1, "Minimal 1 orang").max(50, "Maksimal 50 orang"),
  location: optionalText(100),
  isActive: z.boolean().default(true),
});
export type TableInput = z.infer<typeof tableSchema>;

// ============================================================
// USER
// ============================================================
export const userCreateSchema = z.object({
  name: trimmed(100, "Nama"),
  email: z.string().trim().toLowerCase().email("Format email tidak valid").max(191),
  role: z.enum(["ADMIN", "CASHIER"]),
  password: z.string().min(8, "Password minimal 8 karakter").max(100),
  isActive: z.boolean().default(true),
});

export const userUpdateSchema = z.object({
  name: trimmed(100, "Nama"),
  email: z.string().trim().toLowerCase().email("Format email tidak valid").max(191),
  role: z.enum(["ADMIN", "CASHIER"]),
  password: z
    .string()
    .max(100)
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || v.length >= 8, "Password minimal 8 karakter"),
  isActive: z.boolean().default(true),
});

// ============================================================
// SETTINGS
// ============================================================
const timeHHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam HH:MM");

export const operatingShiftSchema = z.object({
  name: trimmed(50, "Nama shift"),
  openTime: timeHHMM,
  closeTime: timeHHMM,
  isActive: z.boolean().default(true),
});
export type OperatingShiftInput = z.infer<typeof operatingShiftSchema>;

export const settingsSchema = z.object({
  restaurantName: trimmed(150, "Nama restoran"),
  tagline: optionalText(200),
  logoUrl: imageUrlSchema,
  address: optionalText(500),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9+\-\s()]*$/, "Nomor telepon tidak valid")
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  taxType: z.enum(["PERCENT", "FIXED"]).default("PERCENT"),
  taxPercent: percent,
  taxFixedAmount: rupiah("Nominal pajak").default(0),
  serviceChargeType: z.enum(["PERCENT", "FIXED"]).default("PERCENT"),
  serviceChargePercent: percent,
  serviceChargeFixedAmount: rupiah("Nominal service charge").default(0),
  isOpen: z.boolean(),
  openTime: timeHHMM,
  closeTime: timeHHMM,
  operatingShifts: z
    .array(operatingShiftSchema)
    .min(1, "Minimal 1 shift operasional")
    .max(6, "Maksimal 6 shift operasional")
    .default([
      { name: "Shift Pagi", openTime: "10:00", closeTime: "16:00", isActive: true },
      { name: "Shift Sore", openTime: "16:00", closeTime: "22:00", isActive: true },
    ]),
  enforceOperatingHours: z.boolean(),
  paymentExpiryMinutes: z.coerce.number().int().min(5, "Minimal 5 menit").max(120, "Maksimal 120 menit"),
  closedMessage: optionalText(255),
  paymentMethods: z
    .array(z.object({ code: z.string().max(30), isActive: z.boolean() }))
    .min(1)
    .refine((arr) => arr.some((m) => m.isActive), "Minimal satu metode pembayaran harus aktif"),
});
export type SettingsInput = z.input<typeof settingsSchema>;

// ============================================================
// ORDER (customer)
// ============================================================
export const cartItemSchema = z.object({
  menuId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable().optional(),
  addonIds: z.array(z.number().int().positive()).max(30).default([]),
  quantity: z.number().int().min(1, "Jumlah minimal 1").max(50, "Jumlah maksimal 50 per item"),
  notes: z.string().trim().max(200, "Catatan maksimal 200 karakter").optional().nullable(),
});
export type CartItemInput = z.infer<typeof cartItemSchema>;

export const quoteSchema = z.object({
  tableToken: z.string().min(10).max(64),
  items: z.array(cartItemSchema).min(1, "Keranjang masih kosong").max(40, "Terlalu banyak item"),
});

export const createOrderSchema = quoteSchema.extend({
  paymentMethodCode: z.string().min(1, "Pilih metode pembayaran").max(30),
  customerName: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const statusUpdateSchema = z.object({
  status: z.enum(["PENDING_PAYMENT", "PAID", "WAITING", "PROCESSING", "READY", "COMPLETED", "CANCELLED"]),
  note: z.string().trim().max(255).optional().nullable(),
});
