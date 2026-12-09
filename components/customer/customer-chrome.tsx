"use client";

import { cn } from "@/lib/utils";

/**
 * Marka brand 3 garis pancaran merah + nama "Kedai Penuh Nikmat Galaxy"
 * mengikuti header Screen 1 pada referensi desain.
 */
export function CustomerBrandMark({
  logoUrl,
  className,
}: {
  logoUrl?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt="Logo Kedai Penuh Nikmat Galaxy"
          className="size-8 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <svg
          width="28"
          height="28"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="size-7 shrink-0"
        >
          <path
            d="M4.5 6.2C4.9 4.9 6.3 4.3 7.5 4.9L19.8 10.6C20.9 11.1 20.6 12.7 19.4 12.8L6.6 10.1C5 9.7 4 7.8 4.5 6.2Z"
            fill="#C91F28"
          />
          <path
            d="M5.2 15.8C5.2 14.5 6.3 13.6 7.6 13.8L19.4 15.1C20.5 15.2 20.5 16.8 19.4 17L7.6 18.2C6.3 18.4 5.2 17.3 5.2 15.8Z"
            fill="#DC262E"
          />
          <path
            d="M8.8 25.3C7.6 24.4 7.6 22.7 8.9 21.9L19.5 18.7C20.6 18.4 21.2 19.7 20.3 20.5L11.8 26.2C10.8 26.9 9.5 26.4 8.8 25.3Z"
            fill="#C91F28"
          />
        </svg>
      )}
      <div className="min-w-0 leading-[1.15]">
        <p className="truncate font-sans text-[13.5px] font-extrabold tracking-tight text-[#C91F28] sm:text-[15px]">
          Kedai Penuh Nikmat
        </p>
        <p className="truncate font-sans text-[13px] font-extrabold tracking-tight text-[#C91F28] sm:text-[14px]">
          Galaxy
        </p>
      </div>
    </div>
  );
}

/** Ikon meja makan merah gelap untuk pill nomor meja di header Screen 1 */
export function DiningTableIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={cn("size-4 shrink-0 text-[#B81C24]", className)}
    >
      <path d="M4.2 5.2H15.8L17.4 9H2.6L4.2 5.2Z" fill="currentColor" />
      <path
        d="M4.8 9V15.5M15.2 9V15.5M7.5 11.8H12.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Motif ombak Seigaiha merah penuh tepi-ke-tepi (responsif Mobile, iPad, dan Desktop
 * tanpa terpotong di tengah dan tanpa lingkaran gepeng/melar).
 */
export function WaveCornerDecoration({ className }: { className?: string }) {
  // Pola ombak dasar yang mengulang mulus secara horizontal di sepanjang tepi bawah layar
  const repeatWaveSvg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="56" viewBox="0 0 96 56" fill="none">
      <g stroke="#E6433A" stroke-linecap="round">
        <circle cx="0" cy="44" r="24" fill="#FFF8F5" stroke-width="2.1"/>
        <circle cx="0" cy="44" r="17.8" stroke-width="1.9"/>
        <circle cx="0" cy="44" r="11.8" stroke-width="1.8"/>
        <circle cx="0" cy="44" r="6" stroke-width="1.7"/>

        <circle cx="48" cy="44" r="24" fill="#FFF8F5" stroke-width="2.1"/>
        <circle cx="48" cy="44" r="17.8" stroke-width="1.9"/>
        <circle cx="48" cy="44" r="11.8" stroke-width="1.8"/>
        <circle cx="48" cy="44" r="6" stroke-width="1.7"/>

        <circle cx="96" cy="44" r="24" fill="#FFF8F5" stroke-width="2.1"/>
        <circle cx="96" cy="44" r="17.8" stroke-width="1.9"/>
        <circle cx="96" cy="44" r="11.8" stroke-width="1.8"/>
        <circle cx="96" cy="44" r="6" stroke-width="1.7"/>

        <circle cx="24" cy="56" r="23" fill="#FFF8F5" stroke-width="2.1"/>
        <circle cx="24" cy="56" r="17" stroke-width="1.9"/>
        <circle cx="24" cy="56" r="11" stroke-width="1.8"/>

        <circle cx="72" cy="56" r="23" fill="#FFF8F5" stroke-width="2.1"/>
        <circle cx="72" cy="56" r="17" stroke-width="1.9"/>
        <circle cx="72" cy="56" r="11" stroke-width="1.8"/>
      </g>
    </svg>`,
  );

  // Puncak ombak sudut kiri (dicerminkan untuk sudut kanan), tersusun berlapis belakang -> depan
  const cornerWaves: Array<{ cx: number; cy: number; r: number; tint?: boolean }> = [
    { cx: 2, cy: 36, r: 28 },
    { cx: 48, cy: 52, r: 29 },
    { cx: 14, cy: 60, r: 28, tint: true },
    { cx: 88, cy: 68, r: 27 },
    { cx: 46, cy: 76, r: 28, tint: true },
    { cx: 132, cy: 82, r: 26 },
    { cx: 2, cy: 80, r: 27 },
    { cx: 88, cy: 86, r: 27 },
    { cx: 174, cy: 92, r: 24 },
    { cx: 28, cy: 96, r: 26 },
    { cx: 118, cy: 98, r: 25 },
  ];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[96px] w-full overflow-hidden sm:h-[108px]",
        className,
      )}
    >
      {/* Baris ombak dasar menyambung penuh tepi-ke-tepi di semua ukuran layar */}
      <div
        className="absolute inset-x-0 bottom-0 h-[56px] w-full"
        style={{
          backgroundImage: `url("data:image/svg+xml,${repeatWaveSvg}")`,
          backgroundRepeat: "repeat-x",
          backgroundPosition: "bottom center",
          backgroundSize: "96px 56px",
        }}
      />

      {/* Puncak ombak sudut kiri */}
      <svg
        viewBox="0 0 210 100"
        fill="none"
        className="absolute bottom-0 left-0 h-[86px] w-[180px] sm:h-[100px] sm:w-[210px] lg:h-[108px] lg:w-[228px]"
      >
        <defs>
          <linearGradient id="seigaihaWarmTintLeft" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF5F1" />
            <stop offset="100%" stopColor="#FCD8CE" />
          </linearGradient>
        </defs>
        {cornerWaves.map((w, idx) => (
          <g key={idx} stroke="#E8493F" strokeLinecap="round">
            <circle
              cx={w.cx}
              cy={w.cy}
              r={w.r}
              fill={w.tint ? "url(#seigaihaWarmTintLeft)" : "#FFF8F5"}
              strokeWidth="2.1"
            />
            <circle cx={w.cx} cy={w.cy} r={w.r * 0.74} strokeWidth="1.9" />
            <circle cx={w.cx} cy={w.cy} r={w.r * 0.49} strokeWidth="1.8" />
            <circle cx={w.cx} cy={w.cy} r={w.r * 0.25} strokeWidth="1.7" />
          </g>
        ))}
      </svg>

      {/* Puncak ombak sudut kanan (cermin rapi) */}
      <svg
        viewBox="0 0 210 100"
        fill="none"
        className="absolute right-0 bottom-0 h-[86px] w-[180px] -scale-x-100 sm:h-[100px] sm:w-[210px] lg:h-[108px] lg:w-[228px]"
      >
        <defs>
          <linearGradient id="seigaihaWarmTintRight" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF5F1" />
            <stop offset="100%" stopColor="#FCD8CE" />
          </linearGradient>
        </defs>
        {cornerWaves.map((w, idx) => (
          <g key={idx} stroke="#E8493F" strokeLinecap="round">
            <circle
              cx={w.cx}
              cy={w.cy}
              r={w.r}
              fill={w.tint ? "url(#seigaihaWarmTintRight)" : "#FFF8F5"}
              strokeWidth="2.1"
            />
            <circle cx={w.cx} cy={w.cy} r={w.r * 0.74} strokeWidth="1.9" />
            <circle cx={w.cx} cy={w.cy} r={w.r * 0.49} strokeWidth="1.8" />
            <circle cx={w.cx} cy={w.cy} r={w.r * 0.25} strokeWidth="1.7" />
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * Ilustrasi tudung saji + lencana centang hijau untuk halaman Lacak Pesanan (Screen 6).
 */
export function OrderClocheIllustration({
  variant = "success",
}: {
  variant?: "success" | "pending" | "cancelled";
}) {
  const badgeColor =
    variant === "cancelled" ? "#C91F28" : variant === "pending" ? "#D97706" : "#22A055";

  return (
    <div className="relative mx-auto flex h-24 w-36 items-center justify-center">
      <svg width="136" height="92" viewBox="0 0 136 92" fill="none" aria-hidden="true">
        {/* Soft warm glow halo */}
        <ellipse cx="68" cy="76" rx="54" ry="8" fill="#F2DDD6" />
        {/* Spark accent lines */}
        <circle cx="22" cy="40" r="3" fill="#F4C77A" />
        <circle cx="114" cy="36" r="2.5" fill="#F4C77A" />
        <circle cx="30" cy="24" r="2" fill="#E89A94" />
        {/* Cloche handle */}
        <circle cx="68" cy="20" r="6" fill="#9DA3AE" />
        <rect x="65" y="24" width="6" height="5" fill="#8A909B" />
        {/* Cloche dome */}
        <path
          d="M24 68C24 43.7 43.7 26 68 26C92.3 26 112 43.7 112 68H24Z"
          fill="#B6BDC8"
        />
        <path
          d="M32 66C33 46 48 31 68 31C76 31 83 33 89 37C75 34 50 42 40 66H32Z"
          fill="#D4DAE2"
          opacity="0.7"
        />
        {/* Tray base */}
        <rect x="16" y="66" width="104" height="8" rx="4" fill="#8C939E" />
        {/* Friendly eyes & smile */}
        <circle cx="58" cy="51" r="2.6" fill="#3B3F47" />
        <circle cx="78" cy="51" r="2.6" fill="#3B3F47" />
        <path
          d="M64 55C65.5 57.5 70.5 57.5 72 55"
          stroke="#3B3F47"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Status badge */}
        <circle cx="104" cy="52" r="14" fill={badgeColor} stroke="#FFF9F7" strokeWidth="3" />
        {variant === "cancelled" ? (
          <path
            d="M99 47L109 57M109 47L99 57"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        ) : variant === "pending" ? (
          <path
            d="M104 46V52L108 55"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M98.5 52.5L102.2 56.2L109.8 48.2"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}

export type CategoryIconKind = "all" | "noodle" | "food" | "drink" | "snack" | "dessert";

export function resolveCategoryIconKind(name: string): CategoryIconKind {
  const lower = name.toLowerCase();
  if (lower.includes("mie") || lower.includes("bakso") || lower.includes("kuah")) return "noodle";
  if (
    lower.includes("minum") ||
    lower.includes("kopi") ||
    lower.includes("teh") ||
    lower.includes("jus")
  )
    return "drink";
  if (
    lower.includes("camilan") ||
    lower.includes("snack") ||
    lower.includes("dimsum") ||
    lower.includes("gorengan")
  )
    return "snack";
  if (lower.includes("dessert") || lower.includes("kue") || lower.includes("manis"))
    return "dessert";
  return "food";
}

/**
 * Ikon kategori makanan bergaya ilustrasi hangat (outline espresso + isi oranye hangat saat non-aktif,
 * putih bersih saat aktif) mengikuti strip kategori pada referensi desain.
 */
export function CategoryFoodIcon({
  kind,
  active,
}: {
  kind: CategoryIconKind;
  active: boolean;
}) {
  const stroke = active ? "#FFFFFF" : "#441E15";
  const fillMain = active ? "#FFFFFF" : "#EA6A1F";
  const fillSoft = active ? "#FFE4DC" : "#FFF3EB";

  switch (kind) {
    case "all":
      return (
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="size-7 sm:size-8">
          {/* Uap hangat di atas mangkuk */}
          <path
            d="M16 6.5C16.8 8 15.2 9.2 16 10.6"
            stroke={active ? "#FFE4DC" : "#EA6A1F"}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Isi hidangan di atas mangkuk */}
          <path
            d="M8.2 15.5C9.5 11.8 12.6 10.2 16 10.2C19.4 10.2 22.5 11.8 23.8 15.5H8.2Z"
            fill={active ? "#F8B4A8" : "#EA6A1F"}
            stroke={active ? "#FFFFFF" : "#441E15"}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Mangkuk keramik */}
          <path
            d="M6.5 15.5H25.5C25.2 21.3 21.4 25 16 25C10.6 25 6.8 21.3 6.5 15.5Z"
            fill={active ? "#FFFFFF" : "#FFF3EB"}
            stroke={active ? "#FFFFFF" : "#441E15"}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Kaki mangkuk */}
          <path
            d="M12.5 25.3H19.5"
            stroke={active ? "#FFE4DC" : "#441E15"}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "noodle":
      return (
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="size-7 sm:size-8">
          {/* Sumpit miring */}
          <path d="M12 7.5L25 5.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M13 10.2L25.5 8.8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          {/* Helai mie */}
          <path
            d="M10.5 15.5C11.5 12.6 14 11.5 16 11.5C18 11.5 20.5 12.6 21.5 15.5"
            fill={fillSoft}
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path d="M14 10.4V14.8M17.2 10.2V14.8" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          {/* Mangkuk mie */}
          <path
            d="M6.5 15.5H25.5C25 21.2 21.2 24.8 16 24.8C10.8 24.8 7 21.2 6.5 15.5Z"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M12.5 25.2H19.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case "drink":
      return (
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="size-7 sm:size-8">
          {/* Sedotan */}
          <path
            d="M18.2 10.5L19.8 6.5H23"
            stroke={stroke}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Tutup gelas */}
          <rect
            x="9.5"
            y="10.2"
            width="13"
            height="3.3"
            rx="1.6"
            fill={fillSoft}
            stroke={stroke}
            strokeWidth="1.8"
          />
          {/* Gelas minuman */}
          <path
            d="M10.8 13.5H21.2L19.8 25.2C19.7 25.9 19.1 26.4 18.4 26.4H13.6C12.9 26.4 12.3 25.9 12.2 25.2L10.8 13.5Z"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Label kecil tengah gelas */}
          <rect
            x="14.3"
            y="17.5"
            width="3.4"
            height="4"
            rx="1"
            fill={active ? "#C91F28" : "#FFF3EB"}
          />
        </svg>
      );

    case "snack":
      return (
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="size-7 sm:size-8">
          {/* Stik camilan/kentang */}
          <path
            d="M11 14V8.5M14.3 14V7M17.7 14V7.5M21 14V9"
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M11 14V8.5M14.3 14V7M17.7 14V7.5M21 14V9"
            stroke={fillSoft}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* Wadah kotak snack */}
          <path
            d="M8.5 13.8H23.5L21.5 25.5C21.4 26.1 20.9 26.5 20.3 26.5H11.7C11.1 26.5 10.6 26.1 10.5 25.5L8.5 13.8Z"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Aksen putih tengah */}
          <path
            d="M12 16.5C13.8 18.4 18.2 18.4 20 16.5"
            stroke={active ? "#C91F28" : "#FFF3EB"}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "dessert":
      return (
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="size-7 sm:size-8">
          {/* Topping ceri/krim atas */}
          <circle cx="16" cy="8.5" r="2.1" fill={fillMain} stroke={stroke} strokeWidth="1.6" />
          {/* Bagian atas kue */}
          <path
            d="M9 15.5L16 10.5L23 15.5H9Z"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Lapisan kue */}
          <rect
            x="8.5"
            y="15.5"
            width="15"
            height="10.2"
            rx="2"
            fill={fillSoft}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <path
            d="M8.8 20.4C10.5 21.8 12.2 19 14 20.4C15.8 21.8 17.5 19 19.3 20.4C20.8 21.6 22 20.4 23.2 20.4"
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case "food":
    default:
      return (
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="size-7 sm:size-8">
          {/* Garpu kiri */}
          <path
            d="M10.5 7.5V13.2M12.8 7.5V13.2M15.1 7.5V13.2"
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M10.5 12.8C10.5 15.2 11.7 16.4 12.8 16.4C13.9 16.4 15.1 15.2 15.1 12.8"
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <rect
            x="11.6"
            y="16.2"
            width="2.4"
            height="9.6"
            rx="1.2"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.6"
          />
          {/* Pisau / sendok kanan */}
          <path
            d="M19.2 11C19.2 8.6 20.8 7 22.3 7C22.7 7 23 7.3 23 7.7V16.8H20.6C19.8 16.8 19.2 16.2 19.2 15.4V11Z"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <rect
            x="20.4"
            y="16.8"
            width="2.5"
            height="9"
            rx="1.25"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.6"
          />
        </svg>
      );
  }
}
