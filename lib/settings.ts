import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { nowTimeWIB } from "@/lib/time";

export type TaxType = "PERCENT" | "FIXED";

export interface OperatingShift {
  name: string;
  openTime: string;
  closeTime: string;
  isActive: boolean;
}

export const DEFAULT_SHIFTS: OperatingShift[] = [
  { name: "Shift Pagi", openTime: "10:00", closeTime: "16:00", isActive: true },
  { name: "Shift Sore", openTime: "16:00", closeTime: "22:00", isActive: true },
];

export const DEFAULT_SETTINGS = {
  id: 1,
  restaurantName: "Kedai Penuh Nikmat Galaxy",
  tagline: "Pesan langsung dari meja, tanpa antre.",
  address: "Ruko Galaxy RSN 02 No. 55, Grand Galaxy City, Bekasi",
  phone: null as string | null,
  taxPercent: 10,
  serviceChargePercent: 0,
};

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseOperatingShifts(
  raw: unknown,
  fallbackOpen = "10:00",
  fallbackClose = "22:00",
): OperatingShift[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const valid: OperatingShift[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const name = typeof obj.name === "string" && obj.name.trim() ? obj.name.trim().slice(0, 50) : `Shift ${valid.length + 1}`;
      const openTime = typeof obj.openTime === "string" && HHMM_RE.test(obj.openTime) ? obj.openTime : fallbackOpen;
      const closeTime = typeof obj.closeTime === "string" && HHMM_RE.test(obj.closeTime) ? obj.closeTime : fallbackClose;
      const isActive = typeof obj.isActive === "boolean" ? obj.isActive : true;
      valid.push({ name, openTime, closeTime, isActive });
    }
    if (valid.length > 0) return valid;
  }
  return [{ name: "Shift Utama", openTime: fallbackOpen, closeTime: fallbackClose, isActive: true }];
}

export function formatOperatingHoursSummary(
  shifts: OperatingShift[],
  fallbackOpen = "10:00",
  fallbackClose = "22:00",
): string {
  const active = shifts.filter((s) => s.isActive);
  if (active.length === 0) return `${fallbackOpen} - ${fallbackClose} WIB`;
  if (active.length === 1) return `${active[0]!.openTime} - ${active[0]!.closeTime} WIB`;

  // Gabungkan shift yang berurutan tanpa jeda (mis. 10:00-16:00 & 16:00-22:00 -> 10:00 - 22:00 WIB)
  const merged: Array<{ open: string; close: string }> = [];
  for (const s of active) {
    const prev = merged[merged.length - 1];
    if (prev && prev.close === s.openTime) {
      prev.close = s.closeTime;
    } else {
      merged.push({ open: s.openTime, close: s.closeTime });
    }
  }
  return `${merged.map((m) => `${m.open} - ${m.close}`).join(", ")} WIB`;
}

function isTimeInWindow(now: string, openTime: string, closeTime: string): boolean {
  if (openTime === closeTime) return true;
  return openTime < closeTime ? now >= openTime && now < closeTime : now >= openTime || now < closeTime;
}

const SETTINGS_CACHE_TTL_MS = 15_000;
type ResolvedSettings = Awaited<ReturnType<typeof fetchSettingsFromDb>>;
let cachedSettings: { value: ResolvedSettings; expiresAt: number } | null = null;

export function invalidateSettingsCache() {
  cachedSettings = null;
}

async function fetchSettingsFromDb() {
  const [foundBase, extraRows] = await Promise.all([
    prisma.restaurantSetting.findUnique({ where: { id: 1 } }),
    prisma
      .$queryRaw<
        Array<{
          tax_type: string | null;
          tax_fixed_amount: string | number | null;
          service_charge_type: string | null;
          service_charge_fixed_amount: string | number | null;
          operating_shifts: unknown;
        }>
      >`SELECT tax_type, tax_fixed_amount, service_charge_type, service_charge_fixed_amount, operating_shifts FROM public.restaurant_settings WHERE id = 1 LIMIT 1`
      .catch(() => []),
  ]);

  const base =
    foundBase ??
    (await prisma.restaurantSetting.upsert({
      where: { id: 1 },
      update: {},
      create: DEFAULT_SETTINGS,
    }));

  // Baca kolom tambahan (tax_type, tax_fixed_amount, service_charge_type, service_charge_fixed_amount, operating_shifts) secara aman
  let taxType: TaxType = "PERCENT";
  let taxFixedAmount = new Prisma.Decimal(0);
  let serviceChargeType: TaxType = "PERCENT";
  let serviceChargeFixedAmount = new Prisma.Decimal(0);
  let operatingShifts = parseOperatingShifts(DEFAULT_SHIFTS, base.openTime, base.closeTime);

  const extra = extraRows[0];
  if (extra) {
    taxType = extra.tax_type === "FIXED" ? "FIXED" : "PERCENT";
    taxFixedAmount = new Prisma.Decimal(extra.tax_fixed_amount ?? 0);
    serviceChargeType = extra.service_charge_type === "FIXED" ? "FIXED" : "PERCENT";
    serviceChargeFixedAmount = new Prisma.Decimal(extra.service_charge_fixed_amount ?? 0);
    operatingShifts = parseOperatingShifts(extra.operating_shifts, base.openTime, base.closeTime);
  }

  return {
    ...base,
    taxType,
    taxFixedAmount,
    serviceChargeType,
    serviceChargeFixedAmount,
    operatingShifts,
  };
}

export async function getSettings() {
  const now = Date.now();
  if (cachedSettings && cachedSettings.expiresAt > now) {
    return cachedSettings.value;
  }

  const value = await fetchSettingsFromDb();
  cachedSettings = { value, expiresAt: now + SETTINGS_CACHE_TTL_MS };
  return value;
}

export type Settings = Awaited<ReturnType<typeof getSettings>>;

/** Menentukan apakah restoran sedang menerima pesanan berdasarkan status manual & jadwal shift WIB. */
export function getOpenState(
  s: Pick<
    Settings,
    "isOpen" | "enforceOperatingHours" | "openTime" | "closeTime" | "operatingShifts" | "closedMessage"
  >,
) {
  if (!s.isOpen) {
    return {
      open: false,
      activeShiftName: null as string | null,
      message: s.closedMessage || "Maaf, restoran sedang tutup dan belum menerima pesanan.",
    };
  }

  const activeShifts = (s.operatingShifts ?? []).filter((sh) => sh.isActive);
  const now = nowTimeWIB();
  const runningShift = activeShifts.find((sh) => isTimeInWindow(now, sh.openTime, sh.closeTime)) ?? null;

  if (s.enforceOperatingHours) {
    if (activeShifts.length > 0) {
      if (!runningShift) {
        const schedule = formatOperatingHoursSummary(activeShifts, s.openTime, s.closeTime);
        return {
          open: false,
          activeShiftName: null as string | null,
          message: s.closedMessage || `Jam operasional ${schedule}. Silakan kembali saat jam buka.`,
        };
      }
    } else if (!isTimeInWindow(now, s.openTime, s.closeTime)) {
      return {
        open: false,
        activeShiftName: null as string | null,
        message: s.closedMessage || `Jam operasional ${s.openTime} - ${s.closeTime} WIB. Silakan kembali di jam buka.`,
      };
    }
  }

  return {
    open: true,
    activeShiftName: runningShift?.name ?? null,
    message: null as string | null,
  };
}
