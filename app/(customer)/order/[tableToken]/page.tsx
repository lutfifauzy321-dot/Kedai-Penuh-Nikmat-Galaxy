import type { Metadata } from "next";
import { getCustomerStorefront } from "@/lib/customer/storefront";
import { NotFoundCard } from "@/components/shared/common";
import { OrderCatalog } from "@/components/customer/order-catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tableToken: string }>;
}): Promise<Metadata> {
  const { tableToken } = await params;
  const data = await getCustomerStorefront(tableToken);
  return {
    title: data ? `${data.table.name} · Pesan Menu` : "Meja Tidak Ditemukan",
  };
}

export default async function CustomerTableOrderPage({
  params,
}: {
  params: Promise<{ tableToken: string }>;
}) {
  const { tableToken } = await params;
  const storefront = await getCustomerStorefront(tableToken);

  if (!storefront) {
    return (
      <NotFoundCard
        title="QR Meja Tidak Dikenali atau Sedang Nonaktif"
        description="Silakan pindai ulang kode QR resmi yang tertera di meja Anda, atau minta bantuan petugas Kedai Penuh Nikmat Galaxy."
        href="/"
        cta="Ke Halaman Utama"
      />
    );
  }

  return (
    <OrderCatalog
      table={storefront.table}
      restaurant={storefront.restaurant}
      categories={storefront.categories}
      menus={storefront.menus}
    />
  );
}
