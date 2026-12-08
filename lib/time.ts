/**
 * Helper waktu berbasis WIB (Asia/Jakarta, UTC+7, tanpa DST).
 * Database menyimpan UTC; batas hari laporan dihitung dalam WIB.
 */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Tanggal hari ini dalam format YYYY-MM-DD (WIB). */
export function todayWIB(now = new Date()): string {
  return toDateKeyWIB(now);
}

/** Konversi Date menjadi key YYYY-MM-DD menurut WIB. */
export function toDateKeyWIB(date: Date): string {
  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Awal hari (00:00 WIB) dari key YYYY-MM-DD, dikembalikan sebagai Date UTC. */
export function startOfDayWIB(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1) - WIB_OFFSET_MS);
}

/** Awal hari berikutnya (eksklusif) dari key YYYY-MM-DD. */
export function endOfDayWIB(dateKey: string): Date {
  return new Date(startOfDayWIB(dateKey).getTime() + 24 * 60 * 60 * 1000);
}

export function addDaysKey(dateKey: string, days: number): string {
  const d = startOfDayWIB(dateKey);
  return toDateKeyWIB(new Date(d.getTime() + days * 24 * 60 * 60 * 1000));
}

export function isValidDateKey(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

/** Daftar key tanggal dari `from` hingga `to` (inklusif). */
export function eachDateKey(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 400) {
    out.push(cur);
    cur = addDaysKey(cur, 1);
    guard++;
  }
  return out;
}

/** Jam & menit saat ini dalam WIB, format HH:MM. */
export function nowTimeWIB(now = new Date()): string {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(11, 16);
}

/** Key minggu ISO (Senin sebagai awal minggu) dalam WIB. */
export function weekStartKey(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  const day = d.getUTCDay(); // 0 = Minggu
  const diff = day === 0 ? -6 : 1 - day;
  return addDaysKey(dateKey, diff);
}

export function monthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}
