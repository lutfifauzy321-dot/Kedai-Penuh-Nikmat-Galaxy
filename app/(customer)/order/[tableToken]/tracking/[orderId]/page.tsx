import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { OrderTrackingView } from "@/components/customer/order-tracking-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Status Pesanan",
};

export default async function CustomerOrderTrackingPage({
  params,
}: {
  params: Promise<{ tableToken: string; orderId: string }>;
}) {
  const [{ tableToken, orderId }, settings] = await Promise.all([params, getSettings()]);

  return (
    <OrderTrackingView
      tableToken={tableToken}
      orderId={orderId}
      logoUrl={settings.logoUrl}
    />
  );
}
