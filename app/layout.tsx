import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: {
    default: "Kedai Penuh Nikmat Galaxy",
    template: "%s · Kedai Penuh Nikmat Galaxy",
  },
  description: "Pesan makanan & minuman langsung dari meja Anda di Kedai Penuh Nikmat Galaxy.",
};

export const viewport: Viewport = {
  themeColor: "#B82025",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        {children}
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{ style: { fontFamily: "var(--font-jakarta)" } }}
        />
      </body>
    </html>
  );
}
