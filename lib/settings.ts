import "server-only";
import { prisma } from "@/lib/db/prisma";
import { nowTimeWIB } from "@/lib/time";

export const DEFAULT_SETTINGS = {
  id: 1,
  restaurantName: "Kedai Penuh Nikmat Galaxy",
  tagline: "Pesan langsung dari meja, tanpa antre.",
  address: "Ruko Galaxy RSN 02 No. 55, Grand Galaxy City, Bekasi",
  phone: null as string | null,
  taxPercent: 10,
  serviceChargePercent: 0,
};

export async function getSettings() {
  const existing = await prisma.restaurantSetting.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return prisma.restaurantSetting.upsert({
    where: { id: 1 },
    update: {},
    create: DEFAULT_SETTINGS,
  });
}

export type Settings = Awaited<ReturnType<typeof getSettings>>;

/** Menentukan apakah restoran sedang menerima pesanan. */
export function getOpenState(s: Pick<Settings, "isOpen" | "enforceOperatingHours" | "openTime" | "closeTime" | "closedMessage">) {
  if (!s.isOpen) {
    return { open: false, message: s.closedMessage || "Maaf, restoran sedang tutup dan belum menerima pesanan." };
  }
  if (s.enforceOperatingHours) {
    const now = nowTimeWIB();
    const inRange =
      s.openTime <= s.closeTime ? now >= s.openTime && now < s.closeTime : now >= s.openTime || now < s.closeTime;
    if (!inRange) {
      return {
        open: false,
        message: s.closedMessage || `Jam operasional ${s.openTime} – ${s.closeTime} WIB. Silakan kembali di jam buka.`,
      };
    }
  }
  return { open: true, message: null as string | null };
}
