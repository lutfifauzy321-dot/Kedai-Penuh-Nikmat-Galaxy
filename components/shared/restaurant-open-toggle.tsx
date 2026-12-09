"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/fetcher";
import { Switch } from "@/components/ui/controls";
import { ConfirmDialog } from "@/components/ui/alert-dialog";

/**
 * Shortcut Buka / Tutup Restoran untuk header Admin & Kasir.
 */
export function RestaurantOpenToggle({
  initialIsOpen,
  endpoint = "/api/cashier/restaurant-status",
}: {
  initialIsOpen: boolean;
  endpoint?: string;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(initialIsOpen);
  const [busy, setBusy] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const applyOpenState = async (next: boolean) => {
    setBusy(true);
    try {
      const res = await apiFetch<{ isOpen: boolean }>(endpoint, {
        method: "PATCH",
        json: { isOpen: next },
      });
      setIsOpen(res.isOpen);
      setConfirmCloseOpen(false);
      toast.success(
        res.isOpen
          ? "Restoran dibuka. Pelanggan kini dapat membuat pesanan."
          : "Restoran ditutup sementara. Pesanan baru dihentikan.",
      );
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengubah status restoran.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = (next: boolean) => {
    if (!next) {
      setConfirmCloseOpen(true);
      return;
    }
    void applyOpenState(true);
  };

  return (
    <>
      <div
        className={cn(
          "flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold transition sm:px-3 sm:py-1.5",
          isOpen
            ? "border-emerald-200 bg-success-soft text-success"
            : "border-red-200 bg-red-50 text-destructive",
        )}
      >
        <span
          className={cn("size-2 shrink-0 rounded-full", isOpen ? "bg-success" : "bg-destructive")}
        />
        <span className="whitespace-nowrap">{isOpen ? "Resto Buka" : "Resto Tutup"}</span>
        <Switch
          checked={isOpen}
          disabled={busy}
          onCheckedChange={handleToggle}
          aria-label="Ubah status buka atau tutup restoran"
        />
      </div>

      <ConfirmDialog
        open={confirmCloseOpen}
        onOpenChange={setConfirmCloseOpen}
        loading={busy}
        title="Tutup Restoran Sementara?"
        description="Pelanggan yang memindai QR meja masih bisa melihat menu, tetapi tidak dapat membuat pesanan baru sampai restoran dibuka kembali."
        confirmLabel="Ya, Tutup Restoran"
        onConfirm={() => applyOpenState(false)}
      />
    </>
  );
}
