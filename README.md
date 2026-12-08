# Kedai Penuh Nikmat Galaxy — QR Ordering System

Sistem pemesanan makanan dan minuman mandiri berbasis **QR Code per meja** yang dibangun khusus untuk **Kedai Penuh Nikmat Galaxy** (Ruko Galaxy RSN 02 No. 55, Grand Galaxy City, Bekasi).

Pelanggan cukup memindai QR Code di meja menggunakan kamera smartphone tanpa perlu mengunduh aplikasi atau membuat akun, memilih menu beserta varian & topping, lalu membayar menggunakan **QRIS (Midtrans)** atau **Tunai di Kasir**. Pesanan yang pembayarannya telah terverifikasi otomatis masuk ke **Dashboard Kasir** secara real-time.

---

## Daftar Isi

1. [Teknologi yang Digunakan](#1-teknologi-yang-digunakan)
2. [Prasyarat & Instalasi Lokal](#2-prasyarat--instalasi-lokal)
3. [Menjalankan Project](#3-menjalankan-project)
4. [Akun Demo & Catatan Data Seed](#4-akun-demo--catatan-data-seed)
5. [Konfigurasi Midtrans Sandbox & Webhook](#5-konfigurasi-midtrans-sandbox--webhook)
6. [Dokumentasi Fitur Setiap Role](#6-dokumentasi-fitur-setiap-role)
7. [Arsitektur Database & Keamanan Transaksi](#7-arsitektur-database--keamanan-transaksi)
8. [Struktur Direktori](#8-struktur-direktori)

---

## 1. Teknologi yang Digunakan

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, komponen berbasis Radix UI (`shadcn/ui` style), Lucide React, Plus Jakarta Sans, React Hook Form + Zod, Recharts.
- **Backend**: Next.js Route Handlers, Prisma ORM, MySQL 8+, HttpOnly JWT Session (`jose`) + verifikasi user aktif di database, Role-Based Access Control (`ADMIN` & `CASHIER`), bcrypt password hashing.
- **Payment Gateway**: Midtrans Snap API (QRIS) dengan verifikasi SHA-512 HTTP Notification Webhook + pengecekan status server-to-server, serta **Mode Simulasi Development** saat kredensial Midtrans belum diisi.
- **QR Generator**: `qrcode` (PNG resolusi tinggi untuk unduhan & kartu cetak QR meja dengan token kriptografis acak).

---

## 2. Prasyarat & Instalasi Lokal

Pastikan perangkat Anda telah terpasang:
- **Node.js** v20+ (direkomendasikan LTS / v22+)
- **MySQL** v8.0+ (dapat menggunakan MySQL bawaan Laragon, XAMPP, Docker, atau instalasi MySQL mandiri)

### Langkah Instalasi

1. **Salin konfigurasi environment**:
   ```bash
   cp .env.example .env
   ```
   *(Pada Windows PowerShell: `Copy-Item .env.example .env`)*

2. **Sesuaikan koneksi MySQL dan secret di `.env`**:
   ```env
   DATABASE_URL="mysql://root:@127.0.0.1:3306/kedai_galaxy"
   APP_URL="http://localhost:3000"
   AUTH_SECRET="ganti-dengan-string-acak-minimal-32-karakter"
   ```
   > **Tips Scan dari Smartphone**: Jika ingin memindai QR Code langsung dari HP di jaringan Wi-Fi yang sama, ubah `APP_URL` menjadi IP LAN komputer Anda, misalnya `http://192.168.1.10:3000`.

3. **Instal dependency, generate Prisma Client, jalankan migrasi, dan isi data awal (seed)**:
   ```bash
   npm install
   npx prisma generate
   npx prisma migrate dev
   npx prisma db seed
   ```

---

## 3. Menjalankan Project

### Mode Development
```bash
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) di browser.
Pada mode development, halaman beranda menampilkan **Pintasan Simulasi Scan QR Meja (Meja 01 – Meja 05)** agar Anda dapat langsung menguji pemesanan pelanggan tanpa harus mencetak QR terlebih dahulu.

### Mode Production
```bash
npm run build
npm run start
```

### Perintah Utilitas Lainnya
| Perintah | Fungsi |
| --- | --- |
| `npm run typecheck` | Memeriksa tipe TypeScript di seluruh codebase |
| `npm run db:migrate` | Menjalankan migrasi database Prisma (`prisma migrate dev`) |
| `npm run db:seed` | Menjalankan ulang pengisian seed data awal (`prisma db seed`) |
| `npm run db:studio` | Membuka antarmuka visual Prisma Studio |

---

## 4. Akun Demo & Catatan Data Seed

Setelah menjalankan `npx prisma db seed`, gunakan akun berikut untuk pengujian lokal:

| Role | Halaman Login | Email | Password |
| --- | --- | --- | --- |
| **ADMIN** | `/admin/login` | `admin@kedaigalaxy.demo` | `AdminGalaxy123!` |
| **CASHIER** | `/cashier/login` | `kasir@kedaigalaxy.demo` | `KasirGalaxy123!` |

> **PERINGATAN KEAMANAN SEBELUM DEPLOYMENT**:
> 1. Segera ganti password akun demo (atau nonaktifkan akun demo dan buat akun operasional baru di `/admin/users`) serta ganti nilai `AUTH_SECRET` dengan string kriptografis acak minimal 32 karakter sebelum aplikasi di-deploy ke server produksi.
> 2. **Data Menu Contoh**: Nama menu, foto ilustrasi berlabel `FOTO DEMO`, dan harga yang dimuat oleh `prisma/seed.ts` adalah **DATA DEMO / PLACEHOLDER** untuk keperluan pengujian sistem — bukan klaim daftar menu resmi restoran. Pemilik/admin restoran dapat mengganti nama, harga, kategori, varian, topping, dan mengunggah foto menu asli kapan saja melalui menu **`/admin/menu`**.

---

## 5. Konfigurasi Midtrans Sandbox & Webhook

Secara default, bila `MIDTRANS_SERVER_KEY` di `.env` dikosongkan pada lingkungan development, aplikasi berjalan dalam **Mode Simulasi Pembayaran Development** (ditandai secara eksplisit dengan label `SIMULASI` dan tidak pernah dianggap sebagai pembayaran uang sungguhan).

Untuk menghubungkan ke **Midtrans Sandbox** yang sesungguhnya:

1. Daftar / masuk ke [Midtrans Sandbox Dashboard](https://dashboard.sandbox.midtrans.com/).
2. Buka menu **Settings → Access Keys**, lalu salin **Server Key** dan **Client Key** Sandbox Anda.
3. Masukkan ke dalam file `.env`:
   ```env
   MIDTRANS_IS_PRODUCTION="false"
   MIDTRANS_SERVER_KEY="SB-Mid-server-xxxxxxxxxxxxxxxxxxxx"
   MIDTRANS_CLIENT_KEY="SB-Mid-client-xxxxxxxxxxxxxxxxxxxx"
   PAYMENT_SIMULATION_ENABLED="false"
   ```
4. **Konfigurasi Webhook (HTTP Notification URL)**:
   - Agar server lokal menerima webhook dari Midtrans, ekspos port `3000` menggunakan tunnel seperti `ngrok` (`ngrok http 3000`), atau gunakan domain server staging/production Anda.
   - Di Dashboard Midtrans Sandbox, buka **Settings → Configuration → Payment Notification URL**, lalu isi dengan:
     ```text
     https://<domain-atau-ngrok-anda>/api/payments/midtrans/notification
     ```
   - Sesuaikan juga `APP_URL` di `.env` dengan URL tersebut agar callback `finish` mengarah kembali ke halaman tracking pesanan.
5. **Cara Menguji Pembayaran QRIS Sandbox**:
   - Buat pesanan dari halaman meja (`/order/[tableToken]`), pilih metode **QRIS**, lalu klik **Buat Pesanan & Bayar**.
   - Halaman pembayaran Midtrans Snap akan terbuka dan menampilkan kode QRIS Sandbox.
   - Salin URL gambar QRIS tersebut dan tempelkan ke [Midtrans QRIS Simulator](https://simulator.sandbox.midtrans.com/v2/qris/index) untuk menyimulasikan pembayaran sukses.
   - Midtrans akan mengirim webhook ke `/api/payments/midtrans/notification`; sistem memverifikasi `signature_key` (SHA-512) serta kecocokan `gross_amount`, mengubah status pembayaran menjadi `PAID`, dan pesanan otomatis muncul di **Dashboard Kasir (`/cashier`)**.

---

## 6. Dokumentasi Fitur Setiap Role

### A. Customer Website (Tanpa Login, Mobile-First)
- **Scan QR Meja (`/order/[tableToken]`)**: Mengenali nomor meja otomatis dari token unik meja, menampilkan status operasional restoran, pencarian menu instan, filter tab kategori dinamis, carousel rekomendasi favorit, dan status stok (`Tersedia` / `Habis`).
- **Detail Menu (Sheet & `/order/[tableToken]/menu/[slug]`)**: Menampilkan foto menu, deskripsi, harga, pilihan varian wajib (mis. level pedas / porsi), pilihan tambahan/topping multi-pilih, catatan khusus item, dan pengatur kuantitas.
- **Shopping Cart & Checkout (`/order/[tableToken]/checkout`)**: Mengubah jumlah item, menghapus item, validasi ketersediaan & perhitungan ulang subtotal + service charge + pajak 100% di sisi server, pemilihan metode pembayaran (`QRIS` atau `Tunai di Kasir`).
- **Order Tracking (`/order/[tableToken]/tracking/[orderId]`)**: Pemantauan status pesanan secara live (`Menunggu Pembayaran` → `Pembayaran Berhasil` → `Menunggu Diproses` → `Sedang Diproses` → `Siap Disajikan` → `Selesai` / `Dibatalkan`).

### B. Cashier Dashboard (`/cashier`)
- **Antrean Pesanan Masuk Real-Time (`/cashier`)**: Polling otomatis setiap 4 detik tanpa reload manual, dilengkapi pengingat suara (chime) saat pesanan baru berstatus `Pembayaran Berhasil` masuk.
- **Tab Konfirmasi Tunai**: Tab khusus untuk memverifikasi dan menerima pembayaran pelanggan yang memilih metode `Tunai di Kasir`.
- **Pengelolaan Status Dapur**: Tombol cepat 1-klik (`Terima Pesanan` → `Mulai Proses` → `Siap Disajikan` → `Selesaikan`), modal detail pesanan, pembatalan dengan alasan audit, serta cetak struk kasir.
- **Riwayat Transaksi (`/cashier/history`)**: Pencarian transaksi berdasarkan nomor pesanan (`GX-...`), meja, nama pelanggan, status, dan tanggal.

### C. Admin Dashboard (`/admin`)
- **Overview (`/admin`)**: Kartu KPI harian (pendapatan hari ini, pesanan hari ini, pesanan diproses, menu aktif, meja aktif), grafik pendapatan & grafik jumlah pesanan dengan filter rentang tanggal, transaksi terbaru, dan peringkat menu terlaris.
- **Manajemen Menu (`/admin/menu`)**: CRUD menu lengkap dengan upload foto produk (JPG/PNG/WebP), pengaturan varian & harga varian, pengaturan add-ons/topping, toggle cepat stok `Tersedia`/`Habis`, pencarian, filter kategori/status, pagination, serta mekanisme **soft delete** untuk menu yang sudah memiliki riwayat transaksi.
- **Manajemen Kategori (`/admin/categories`)**: CRUD kategori, pengaturan urutan tampil naik/turun, serta aktivasi/nonaktivasi kategori.
- **Manajemen Meja & QR (`/admin/tables`)**: CRUD meja & kapasitas kursi, pembuatan token QR kriptografis otomatis, unduh PNG QR resolusi tinggi, cetak kartu QR meja siap tempel, regenerasi token QR, detail riwayat pesanan meja, serta proteksi penghapusan meja yang masih memiliki pesanan aktif.
- **Manajemen Pesanan (`/admin/orders`)**: Pemantauan seluruh pesanan dengan filter tanggal, meja, status, pencarian, detail pembayaran, dan log audit perubahan status (`order_status_logs`).
- **Manajemen Pengguna (`/admin/users`)**: Tambah/edit akun kasir & admin, ubah role, reset password, aktifkan/nonaktifkan akun (dilengkapi proteksi agar tidak menonaktifkan akun sendiri atau admin aktif terakhir).
- **Pengaturan Restoran (`/admin/settings`)**: Nama restoran, tagline, upload logo, alamat, telepon, persentase pajak & service charge, jam operasional buka/tutup, batas waktu bayar, dan aktivasi metode pembayaran.
- **Laporan & Export (`/admin/reports`)**: Laporan pendapatan harian, mingguan, dan bulanan, rekap metode pembayaran, menu terlaris, tabel rincian transaksi lunas, serta export **CSV UTF-8 (siap dibuka di Microsoft Excel)**.

---

## 7. Arsitektur Database & Keamanan Transaksi

- **13 Tabel Relasional MySQL (Prisma)**: `users`, `categories`, `menus`, `menu_variants`, `menu_addons`, `restaurant_tables`, `orders`, `order_items`, `order_item_addons`, `payments`, `payment_methods`, `order_status_logs`, `restaurant_settings`.
- **Presisi Uang & Snapshot Historis**: Seluruh nilai nominal menggunakan tipe `Decimal(12, 2)`. Tabel `order_items` dan `order_item_addons` menyimpan snapshot nama menu, varian, add-on, dan harga pada saat transaksi dibuat sehingga perubahan harga/nama menu oleh admin di masa depan tidak mengubah catatan akuntansi historis.
- **Anti Manipulasi Harga**: Endpoint checkout hanya menerima `menuId`, `variantId`, `addonIds`, dan `quantity` dari browser; seluruh harga dan pajak dihitung ulang dari database di dalam transaksi Prisma (`prisma.$transaction`).
- **Verifikasi Pembayaran & Idempotency**: Redirect dari browser pelanggan tidak pernah dianggap sebagai bukti lunas. Status `PAID` hanya diterapkan melalui verifikasi server-to-server / signature SHA-512 webhook Midtrans dengan operasi database atomik bersyarat (`updateMany WHERE status NOT IN ('PAID', 'REFUNDED')`) sehingga webhook duplikat tidak pernah diproses dua kali.

---

## 8. Struktur Direktori

```text
app/
  (customer)/order/[tableToken]/   # Katalog QR meja, detail menu, checkout, & live tracking
  admin/
    login/                         # Halaman login admin
    (panel)/                       # Dashboard overview, menu, categories, tables, orders, users, reports, settings
  cashier/
    login/                         # Halaman login kasir
    (panel)/                       # Pesanan masuk real-time & riwayat transaksi kasir
  api/
    auth/                          # Login & logout session
    admin/                         # Endpoint terproteksi RBAC ADMIN (+ detail/status order bersama kasir)
    cashier/                       # Endpoint antrean & riwayat kasir
    customer/                      # Kalkulasi quote server, pembuatan order, & status tracking
    media/[filename]/              # Penyajian file gambar upload dengan header aman
    payments/midtrans/notification/# Webhook resmi Midtrans HTTP Notification
components/
  admin/                           # Layout & navigasi sidebar admin
  cashier/                         # Layout & navigasi kasir
  customer/                        # Katalog menu, sheet detail varian/topping, keranjang, checkout, tracking
  shared/                          # Wordmark, badge status, modal detail order, uploader gambar, login form
  ui/                              # Komponen primitif UI (Button, Card, Dialog, Select, Switch, Table, dll.)
hooks/                             # useApi (data fetching + polling) & useCart (keranjang per token meja)
lib/
  auth/                            # JWT HS256, session cookie, bcrypt password, rate limiter
  customer/                        # Query storefront pelanggan
  db/                              # Singleton PrismaClient
  orders/                          # Kalkulasi harga server, transaksi order, idempotency pembayaran
  payment/                         # Klien Midtrans Snap API & verifikasi signature SHA-512
  qr/                              # Generator token meja kriptografis & PNG/DataURL QR Code
  validations/                     # Skema Zod bersama untuk validasi form & API
prisma/
  schema.prisma                    # Skema database MySQL (13 tabel)
  migrations/                      # File migrasi SQL database
  seed.ts                          # Data awal demo (admin, kasir, 5 meja QR, kategori, menu contoh)
public/
  images/menu/                     # Ilustrasi placeholder menu demo
  uploads/                         # Direktori penyimpanan foto yang diunggah admin
```
