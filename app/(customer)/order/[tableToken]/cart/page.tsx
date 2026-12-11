import type { Metadata } from "next";
import { getCustomerStorefront } from "@/lib/customer/storefront";
import { NotFoundCard } from "@/components/shared/common";
import { CartView } from "@/components/customer/cart-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Keranjang Pesanan",
};

export default async function CustomerCartPage({
  params,
}: {
  params: Promise<{ tableToken: string }>;
}) {
  const { tableToken } = await params;
  const storefront = await getCustomerStorefront(tableToken);

  if (!storefront) {
    return (
      <NotFoundCard
        title="QR Meja Tidak Valid"
        description="Silakan pindai ulang kode QR resmi di meja Anda."
        href="/"
        cta="Ke Halaman Utama"
      />
    );
  }

  return (
    <CartView
      tableName={storefront.table.name}
      taxType={storefront.restaurant.taxType}
      taxPercent={storefront.restaurant.taxPercent}
      taxFixedAmount={storefront.restaurant.taxFixedAmount}
      serviceChargeType={storefront.restaurant.serviceChargeType}
      serviceChargePercent={storefront.restaurant.serviceChargePercent}
      serviceChargeFixedAmount={storefront.restaurant.serviceChargeFixedAmount}
      restaurantOpen={storefront.restaurant.isOpen}
    />
  );
}
