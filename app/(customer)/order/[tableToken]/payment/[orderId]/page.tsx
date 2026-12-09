import type { Metadata } from "next";
import { PaymentView } from "@/components/customer/payment-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pembayaran Pesanan",
};

export default async function CustomerPaymentPage({
  params,
}: {
  params: Promise<{ tableToken: string; orderId: string }>;
}) {
  const { tableToken, orderId } = await params;

  return <PaymentView tableToken={tableToken} orderId={orderId} />;
}
