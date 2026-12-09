"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ReceiptText } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { useCart } from "@/hooks/use-cart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, OrderStatusBadge } from "@/components/shared/common";
import { WaveCornerDecoration } from "./customer-chrome";

export function ActiveOrdersView({ tableName }: { tableName: string }) {
  const router = useRouter();
  const { tableToken, hydrated, activeOrders, syncActiveOrders } = useCart();

  useEffect(() => {
    if (!hydrated) return;
    void syncActiveOrders();
  }, [hydrated, syncActiveOrders]);

  // Jika hanya ada 1 pesanan aktif, langsung masuk ke halaman pembayaran / lacak pesanan
  useEffect(() => {
    if (!hydrated || activeOrders.length !== 1) return;
    const only = activeOrders[0]!;
    const target =
      only.status === "PENDING_PAYMENT"
        ? `/order/${tableToken}/payment/${only.orderId}`
        : `/order/${tableToken}/tracking/${only.orderId}`;
    router.replace(target);
  }, [hydrated, activeOrders, router, tableToken]);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#FFF9F7]">
      <header className="sticky top-0 z-20 bg-[#FFF9F7]">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4 sm:px-6 md:max-w-2xl">
          <Link
            href={`/order/${tableToken}`}
            aria-label="Kembali ke beranda menu"
            className="flex size-10 items-center justify-center rounded-full text-[#252525] transition hover:bg-[#FDECE7]"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <h1 className="font-sans text-[17px] font-extrabold tracking-tight text-[#252525]">
            Pesanan
          </h1>
          <span className="size-10" aria-hidden />
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-xl flex-1 px-4 pt-3 pb-32 sm:px-6 md:max-w-2xl">
        {!hydrated || activeOrders.length === 1 ? (
          <div className="grid gap-3">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        ) : activeOrders.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-[#F3E4DE] bg-white shadow-[0_2px_10px_rgba(120,40,30,0.05)]">
            <EmptyState
              icon={ReceiptText}
              title="Belum ada pesanan yang sedang diproses"
              description={`Pesanan yang kamu buat untuk ${tableName} akan muncul di sini selama masih diproses dan otomatis hilang setelah selesai.`}
              action={
                <Button asChild className="rounded-full bg-[#C91F28] px-6 hover:bg-[#B01921]">
                  <Link href={`/order/${tableToken}`}>Lihat Daftar Menu</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid gap-3">
            <p className="text-xs font-medium text-[#777777]">
              Pesanan yang sedang berlangsung untuk <strong className="text-[#252525]">{tableName}</strong>
            </p>
            {activeOrders.map((o) => {
              const targetHref =
                o.status === "PENDING_PAYMENT"
                  ? `/order/${tableToken}/payment/${o.orderId}`
                  : `/order/${tableToken}/tracking/${o.orderId}`;
              return (
                <Link
                  key={o.orderId}
                  href={targetHref}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#F3E4DE] bg-white p-4 shadow-[0_2px_10px_rgba(120,40,30,0.06)] transition hover:border-[#C91F28]"
                >
                  <div className="min-w-0">
                    <p className="font-sans text-[15px] font-extrabold text-[#252525]">
                      #{o.orderNumber}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {o.status && <OrderStatusBadge status={o.status} />}
                      {typeof o.total === "number" && (
                        <span className="tabular-nums text-xs font-bold text-[#C91F28]">
                          {formatRupiah(o.total)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#C91F28]">
                    <span>{o.status === "PENDING_PAYMENT" ? "Bayar" : "Lacak"}</span>
                    <ChevronRight className="size-4" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <WaveCornerDecoration />
    </div>
  );
}
