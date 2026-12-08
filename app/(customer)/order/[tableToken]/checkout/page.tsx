import type { Metadata } from "next";
import { getCustomerStorefront } from "@/lib/customer/storefront";
import { NotFoundCard } from "@/components/shared/common";
import { CheckoutView } from "@/components/customer/checkout-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout Pesanan",
};

export default async function CustomerCheckoutPage({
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
        description="Silakan pindai ulang kode QR resmi di meja Anda sebelum melanjutkan checkout."
        href="/"
        cta="Ke Halaman Utama"
      />
    );
  }

  return (
    <CheckoutView
      table={storefront.table}
      restaurant={storefront.restaurant}
      paymentMethods={storefront.paymentMethods}
      paymentMode={storefront.paymentMode}
    />
  );
}
