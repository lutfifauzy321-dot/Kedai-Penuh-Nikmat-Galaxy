import { CartProvider } from "@/hooks/use-cart";

export default async function CustomerTableLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tableToken: string }>;
}) {
  const { tableToken } = await params;
  return <CartProvider tableToken={tableToken}>{children}</CartProvider>;
}
