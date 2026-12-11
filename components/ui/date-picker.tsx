"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const MONTHS_FULL = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function getTodayWibKey(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function parseDateKey(key: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return null;
  return { year: y, month: m - 1, day: d };
}

function toDateKey(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function formatDisplayDate(key: string): string {
  const parsed = parseDateKey(key);
  if (!parsed) return "";
  return `${parsed.day} ${MONTHS_SHORT[parsed.month]} ${parsed.year}`;
}

export interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  clearable?: boolean;
  /** Label singkat opsional di dalam tombol, mis. "Dari" / "Sampai" */
  prefixLabel?: string;
  className?: string;
  align?: "left" | "right";
  "aria-label"?: string;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal",
  min,
  max,
  clearable = false,
  prefixLabel,
  className,
  align = "left",
  "aria-label": ariaLabel,
}: DatePickerProps) {
  const todayKey = useMemo(() => getTodayWibKey(), []);
  const initial = parseDateKey(value) ?? parseDateKey(todayKey)!;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [pickingMonth, setPickingMonth] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sinkronkan tampilan bulan saat kalender dibuka
  useEffect(() => {
    if (!open) {
      setPickingMonth(false);
      return;
    }
    const target = parseDateKey(value) ?? parseDateKey(todayKey)!;
    setViewYear(target.year);
    setViewMonth(target.month);
  }, [open, value, todayKey]);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popWidth = 304;
    const popHeight = 360;
    const gap = 8;
    const margin = 12;

    let left = align === "right" ? rect.right - popWidth : rect.left;
    if (left + popWidth > window.innerWidth - margin) {
      left = window.innerWidth - popWidth - margin;
    }
    if (left < margin) {
      left = margin;
    }

    let top = rect.bottom + gap;
    if (top + popHeight > window.innerHeight - margin && rect.top - popHeight - gap > margin) {
      top = rect.top - popHeight - gap;
    }

    setCoords({ top, left });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const onResizeOrScroll = () => updatePosition();
    window.addEventListener("resize", onResizeOrScroll);
    window.addEventListener("scroll", onResizeOrScroll, true);
    return () => {
      window.removeEventListener("resize", onResizeOrScroll);
      window.removeEventListener("scroll", onResizeOrScroll, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Susun 42 sel kalender (6 baris x 7 hari)
  const cells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const prevMonthDate = new Date(Date.UTC(viewYear, viewMonth, 0));
    const prevYear = prevMonthDate.getUTCFullYear();
    const prevMonth = prevMonthDate.getUTCMonth();
    const daysInPrevMonth = prevMonthDate.getUTCDate();

    const nextMonthDate = new Date(Date.UTC(viewYear, viewMonth + 1, 1));
    const nextYear = nextMonthDate.getUTCFullYear();
    const nextMonth = nextMonthDate.getUTCMonth();

    const list: Array<{ key: string; day: number; inCurrentMonth: boolean }> = [];

    for (let i = firstWeekday - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      list.push({ key: toDateKey(prevYear, prevMonth, day), day, inCurrentMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      list.push({ key: toDateKey(viewYear, viewMonth, day), day, inCurrentMonth: true });
    }
    let nextDay = 1;
    while (list.length < 42) {
      list.push({ key: toDateKey(nextYear, nextMonth, nextDay), day: nextDay, inCurrentMonth: false });
      nextDay++;
    }
    return list;
  }, [viewYear, viewMonth]);

  const isDisabled = (key: string) => {
    if (min && key < min) return true;
    if (max && key > max) return true;
    return false;
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDate = (key: string) => {
    if (isDisabled(key)) return;
    onChange(key);
    setOpen(false);
  };

  const displayText = formatDisplayDate(value);

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel ?? placeholder}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "group flex h-10 w-full items-center justify-between gap-2 rounded-full border bg-white px-3.5 text-left text-xs font-medium transition-all outline-none",
          open
            ? "border-[#C91F28] ring-3 ring-[#C91F28]/15"
            : "border-[#EFE0DA] hover:border-[#DFB8B0]",
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          <Calendar
            className={cn(
              "size-3.5 shrink-0 transition-colors",
              value || open ? "text-[#C91F28]" : "text-[#8A7671] group-hover:text-[#C91F28]",
            )}
          />
          {prefixLabel && (
            <span className="shrink-0 text-[11px] font-semibold text-[#8A7671]">
              {prefixLabel}:
            </span>
          )}
          {displayText ? (
            <span className="tabular-nums truncate font-semibold text-[#252525]">
              {displayText}
            </span>
          ) : (
            <span className="truncate text-[#9B8A86]">{placeholder}</span>
          )}
        </span>

        {clearable && value ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Hapus tanggal"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onChange("");
              }
            }}
            className="flex size-5 shrink-0 items-center justify-center rounded-full text-[#9B8A86] transition hover:bg-[#FFF0EC] hover:text-[#C91F28]"
          >
            <X className="size-3" />
          </span>
        ) : (
          <ChevronDown
            className={cn(
              "size-3.5 shrink-0 text-[#9B8A86] transition-transform duration-200",
              open && "rotate-180 text-[#C91F28]",
            )}
          />
        )}
      </button>

      {open &&
        mounted &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Pilih tanggal"
            style={{ top: coords.top, left: coords.left }}
            className="fixed z-50 w-[304px] overflow-hidden rounded-[22px] border border-[#F3E2DC] bg-white shadow-[0_20px_50px_-10px_rgba(120,30,25,0.24)] animate-in fade-in-0 zoom-in-95 duration-150"
          >
            {/* Header Bulan & Tahun */}
            <div className="flex items-center justify-between border-b border-[#F7EBE7] bg-gradient-to-r from-[#FFF8F6] via-[#FFFFFF] to-[#FFF8F6] px-3.5 py-3">
              <button
                type="button"
                onClick={pickingMonth ? () => setViewYear((y) => y - 1) : prevMonth}
                aria-label={pickingMonth ? "Tahun sebelumnya" : "Bulan sebelumnya"}
                className="flex size-8 items-center justify-center rounded-full text-[#5E4E4B] transition hover:bg-[#FCECE8] hover:text-[#C91F28]"
              >
                <ChevronLeft className="size-4" />
              </button>

              <button
                type="button"
                onClick={() => setPickingMonth((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-sans text-[13.5px] font-extrabold text-[#252525] transition hover:bg-[#FCECE8] hover:text-[#C91F28]"
              >
                <span>
                  {pickingMonth ? viewYear : `${MONTHS_FULL[viewMonth]} ${viewYear}`}
                </span>
                <ChevronDown
                  className={cn(
                    "size-3.5 text-[#C91F28] transition-transform",
                    pickingMonth && "rotate-180",
                  )}
                />
              </button>

              <button
                type="button"
                onClick={pickingMonth ? () => setViewYear((y) => y + 1) : nextMonth}
                aria-label={pickingMonth ? "Tahun berikutnya" : "Bulan berikutnya"}
                className="flex size-8 items-center justify-center rounded-full text-[#5E4E4B] transition hover:bg-[#FCECE8] hover:text-[#C91F28]"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>

            {pickingMonth ? (
              /* Grid Pilihan Bulan */
              <div className="grid grid-cols-3 gap-1.5 p-3.5">
                {MONTHS_SHORT.map((label, idx) => {
                  const active = idx === viewMonth;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setViewMonth(idx);
                        setPickingMonth(false);
                      }}
                      className={cn(
                        "rounded-xl py-2.5 text-xs font-bold transition",
                        active
                          ? "bg-gradient-to-r from-[#E4242C] to-[#C2141C] text-white shadow-[0_4px_12px_rgba(201,31,40,0.3)]"
                          : "text-[#3B2E2D] hover:bg-[#FFF0EC] hover:text-[#C91F28]",
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Grid Kalender Harian */
              <div className="p-3">
                <div className="mb-1.5 grid grid-cols-7 text-center">
                  {WEEKDAYS.map((day, idx) => (
                    <span
                      key={day}
                      className={cn(
                        "py-1 text-[11px] font-bold tracking-wide",
                        idx === 0 ? "text-[#C91F28]/85" : "text-[#8A7671]",
                      )}
                    >
                      {day}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {cells.map((cell) => {
                    const selected = value === cell.key;
                    const isToday = todayKey === cell.key;
                    const disabled = isDisabled(cell.key);

                    return (
                      <div key={cell.key} className="flex items-center justify-center">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => selectDate(cell.key)}
                          className={cn(
                            "tabular-nums flex size-9 items-center justify-center rounded-full text-[12.5px] font-semibold transition-all",
                            disabled && "cursor-not-allowed opacity-25",
                            !disabled && !selected && cell.inCurrentMonth &&
                              "text-[#252525] hover:bg-[#FFF0EC] hover:text-[#C91F28]",
                            !disabled && !selected && !cell.inCurrentMonth &&
                              "text-[#C9B9B5] hover:bg-[#FAF4F2] hover:text-[#7D6A66]",
                            isToday &&
                              !selected &&
                              "bg-[#FFF0EC] font-extrabold text-[#C91F28] ring-1 ring-[#F3C5BE]",
                            selected &&
                              "bg-gradient-to-br from-[#E4242C] to-[#C2141C] font-extrabold text-white shadow-[0_4px_12px_rgba(201,31,40,0.35)]",
                          )}
                        >
                          {cell.day}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer Aksi Cepat */}
            <div className="flex items-center justify-between border-t border-[#F7EBE7] bg-[#FFFCFB] px-3.5 py-2.5">
              {clearable ? (
                <button
                  type="button"
                  disabled={!value}
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="rounded-full px-2.5 py-1 text-xs font-bold text-[#8A7671] transition hover:bg-[#FFF0EC] hover:text-[#C91F28] disabled:pointer-events-none disabled:opacity-40"
                >
                  Hapus
                </button>
              ) : (
                <span className="text-[11px] font-medium text-[#9B8A86]">Zona WIB</span>
              )}

              <button
                type="button"
                disabled={isDisabled(todayKey)}
                onClick={() => selectDate(todayKey)}
                className="rounded-full bg-[#FFF0EC] px-3 py-1 text-xs font-bold text-[#C91F28] transition hover:bg-[#C91F28] hover:text-white disabled:pointer-events-none disabled:opacity-40"
              >
                Hari Ini
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
