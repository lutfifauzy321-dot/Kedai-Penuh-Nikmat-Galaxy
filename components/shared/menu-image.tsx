"use client";

import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Menampilkan gambar menu dengan fallback elegan bila gambar belum diisi atau gagal dimuat.
 */
export function MenuImage({
  src,
  alt,
  className,
  imgClassName,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-brand-tint/60 text-brand/60",
          className,
        )}
        aria-label={alt}
      >
        <UtensilsCrossed className="size-7" />
      </div>
    );
  }

  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className={cn("h-full w-full object-cover transition-transform duration-300", imgClassName)}
      />
    </div>
  );
}
