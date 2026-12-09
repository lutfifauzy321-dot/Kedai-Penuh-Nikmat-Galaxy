import { getCustomerStorefront } from "@/lib/customer/storefront";
import { NotFoundCard } from "@/components/shared/common";
import { ActiveOrdersView } from "@/components/customer/active-orders-view";

export const dynamic = "force-dynamic";

export default async function CustomerOrdersPage({
  params,
}: {
  params: Promise<{ tableToken: string }>;
}) {
  const { tableToken } = await params;
  const storefront = await getCustomerStorefront(tableToken);

  if (!storefront) {
    return (
      <NotFoundCard
        title="QR Meja Tidak Dikenali"
        description="Silakan pindai ulang QR Code yang tersedia di meja Anda."
        href="/"
        cta="Ke Halaman Utama"
      />
    );
  }

  return <ActiveOrdersView tableName={storefront.table.name} />;
}
