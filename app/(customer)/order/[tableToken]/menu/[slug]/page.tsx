import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getCustomerStorefront } from "@/lib/customer/storefront";
import { NotFoundCard } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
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
    <div className="min-h-dvh bg-background pb-10">
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href={`/order/${tableToken}`}>
              <ArrowLeft /> Kembali ke Menu
            </Link>
          </Button>
          <Badge variant="default">{storefront.table.name}</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 pt-5">
        <Card className="overflow-hidden">
          <MenuDetailConfigurator
            menu={menu}
            restaurantOpen={storefront.restaurant.isOpen}
          />
        </Card>
      </main>
    </div>
  );
}
