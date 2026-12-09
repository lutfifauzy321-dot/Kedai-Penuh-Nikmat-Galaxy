import { getCustomerStorefront } from "@/lib/customer/storefront";
import { NotFoundCard } from "@/components/shared/common";
import { MenuDetailConfigurator } from "@/components/customer/menu-detail-sheet";

export const dynamic = "force-dynamic";

export default async function CustomerMenuDetailPage({
  params,
}: {
  params: Promise<{ tableToken: string; slug: string }>;
}) {
  const { tableToken, slug } = await params;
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

  const menu = storefront.menus.find((m) => m.slug === slug);
  if (!menu) {
    return (
      <NotFoundCard
        title="Menu Tidak Ditemukan"
        description="Menu yang Anda cari mungkin sudah tidak tersedia."
        href={`/order/${tableToken}`}
        cta="Kembali ke Daftar Menu"
      />
    );
  }

  return (
    <div className="min-h-dvh bg-background sm:py-6">
      <main className="mx-auto max-w-lg overflow-hidden bg-card sm:rounded-3xl sm:border sm:border-border sm:shadow-sm">
        <MenuDetailConfigurator
          menu={menu}
          restaurantOpen={storefront.restaurant.isOpen}
          backHref={`/order/${tableToken}`}
        />
      </main>
    </div>
  );
}
