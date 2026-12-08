"use client";

import { ErrorState } from "@/components/shared/common";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <ErrorState
        title="Terjadi Kendala Saat Memuat Halaman"
        message={error.message || "Silakan muat ulang halaman ini."}
        onRetry={reset}
      />
    </div>
  );
}
