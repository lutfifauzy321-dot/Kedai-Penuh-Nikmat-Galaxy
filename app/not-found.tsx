import { NotFoundCard } from "@/components/shared/common";

export default function GlobalNotFound() {
  return (
    <NotFoundCard
      title="Halaman Tidak Ditemukan (404)"
      description="Halaman yang Anda tuju tidak tersedia atau sudah dipindahkan."
      href="/"
      cta="Kembali ke Beranda"
    />
  );
}
