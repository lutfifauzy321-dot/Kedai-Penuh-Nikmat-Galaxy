import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const D = Prisma.Decimal;

function generateToken() {
  return crypto.randomBytes(18).toString("base64url");
}

async function main() {
  console.log("🌱 Memulai proses seeding database Kedai Penuh Nikmat Galaxy...");

  // 1. Pengaturan Restoran
  await prisma.restaurantSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      restaurantName: "Kedai Penuh Nikmat Galaxy",
      tagline: "Hidangan hangat penuh nikmat — pesan praktis langsung dari meja Anda.",
      address: "Ruko Galaxy RSN 02 No. 55, Grand Galaxy City, Bekasi Selatan",
      phone: "0812-0000-0055",
      taxPercent: new D(10),
      serviceChargePercent: new D(0),
      isOpen: true,
      openTime: "10:00",
      closeTime: "22:00",
      enforceOperatingHours: false,
      paymentExpiryMinutes: 15,
      closedMessage: "Maaf, Kedai Penuh Nikmat Galaxy sedang tutup. Silakan kembali pada jam operasional.",
    },
  });

  // 2. Akun Demo (Admin & Kasir)
  const adminHash = await bcrypt.hash("AdminGalaxy123!", 12);
  const cashierHash = await bcrypt.hash("KasirGalaxy123!", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@kedaigalaxy.demo" },
    update: { name: "Admin Kedai Galaxy", role: "ADMIN", isActive: true },
    create: {
      name: "Admin Kedai Galaxy",
      email: "admin@kedaigalaxy.demo",
      passwordHash: adminHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  const cashier = await prisma.user.upsert({
    where: { email: "kasir@kedaigalaxy.demo" },
    update: { name: "Kasir Shift Pagi", role: "CASHIER", isActive: true },
    create: {
      name: "Kasir Shift Pagi",
      email: "kasir@kedaigalaxy.demo",
      passwordHash: cashierHash,
      role: "CASHIER",
      isActive: true,
    },
  });

  // 3. Metode Pembayaran
  await prisma.paymentMethod.upsert({
    where: { code: "QRIS" },
    update: {
      name: "QRIS (E-Wallet & Mobile Banking)",
      description: "Bayar instan menggunakan GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, BRI, dan aplikasi QRIS lainnya.",
      provider: "MIDTRANS",
    },
    create: {
      code: "QRIS",
      name: "QRIS (E-Wallet & Mobile Banking)",
      description: "Bayar instan menggunakan GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, BRI, dan aplikasi QRIS lainnya.",
      provider: "MIDTRANS",
      isActive: true,
      sortOrder: 1,
    },
  });

  await prisma.paymentMethod.upsert({
    where: { code: "CASH" },
    update: {
      name: "Tunai di Kasir",
      description: "Sebutkan nomor pesanan Anda dan lakukan pembayaran tunai di meja kasir.",
      provider: "CASH",
    },
    create: {
      code: "CASH",
      name: "Tunai di Kasir",
      description: "Sebutkan nomor pesanan Anda dan lakukan pembayaran tunai di meja kasir.",
      provider: "CASH",
      isActive: true,
      sortOrder: 2,
    },
  });

  // 4. Lima Data Meja dengan Token Kriptografis Unik
  const tablesSeed = [
    { number: "01", name: "Meja 01", capacity: 2, location: "Area Depan" },
    { number: "02", name: "Meja 02", capacity: 4, location: "Area Tengah" },
    { number: "03", name: "Meja 03", capacity: 4, location: "Area Tengah" },
    { number: "04", name: "Meja 04", capacity: 6, location: "Area Keluarga" },
    { number: "05", name: "Meja 05", capacity: 4, location: "Area Teras" },
  ];

  const tables = [];
  for (const t of tablesSeed) {
    const row = await prisma.restaurantTable.upsert({
      where: { number: t.number },
      update: { name: t.name, capacity: t.capacity, location: t.location },
      create: {
        number: t.number,
        name: t.name,
        capacity: t.capacity,
        location: t.location,
        token: generateToken(),
        isActive: true,
      },
    });
    tables.push(row);
  }

  // 5. Kategori Menu (DEMO / PLACEHOLDER)
  const categoriesSeed = [
    { slug: "aneka-mie", name: "Aneka Mie", description: "Pilihan mie pedas dan gurih racikan bumbu spesial (Data Demo)", sortOrder: 1 },
    { slug: "menu-nasi", name: "Menu Nasi", description: "Hidangan nasi hangat mengenyangkan (Data Demo)", sortOrder: 2 },
    { slug: "camilan-dimsum", name: "Camilan & Dimsum", description: "Kudapan hangat pendamping makan (Data Demo)", sortOrder: 3 },
    { slug: "minuman-segar", name: "Minuman Segar", description: "Minuman dingin dan hangat pelepas dahaga (Data Demo)", sortOrder: 4 },
  ];

  const categoryMap = new Map<string, number>();
  for (const c of categoriesSeed) {
    const cat = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, description: c.description, sortOrder: c.sortOrder },
      create: { ...c, isActive: true },
    });
    categoryMap.set(c.slug, cat.id);
  }

  // 6. Daftar Menu Contoh (DEMO / PLACEHOLDER — dapat diganti oleh Admin melalui dashboard)
  const menusSeed = [
    {
      slug: "mie-pedas-nikmat",
      categorySlug: "aneka-mie",
      name: "Mie Pedas Nikmat",
      description: "[Menu Demo] Mie kenyal dengan taburan ayam cincang gurih, pangsit renyah, daun bawang, dan pilihan level pedas sesuai selera.",
      price: 16000,
      imageUrl: "/images/menu/mie-galaxy-pedas.jpg",
      isRecommended: true,
      isAvailable: true,
      sortOrder: 1,
      variants: [
        { name: "Level 1 (Pedas Ringan)", priceAdjustment: 0, isDefault: true },
        { name: "Level 2 (Pedas Sedang)", priceAdjustment: 0, isDefault: false },
        { name: "Level 3 (Pedas Mantap)", priceAdjustment: 1000, isDefault: false },
        { name: "Level 5 (Ekstra Pedas)", priceAdjustment: 2000, isDefault: false },
      ],
      addons: [
        { name: "Telur Ceplok", price: 4000 },
        { name: "Pangsit Goreng (2 pcs)", price: 5000 },
        { name: "Bakso Sapi (2 pcs)", price: 6000 },
      ],
    },
    {
      slug: "mie-ayam-bumbu-manis-gurih",
      categorySlug: "aneka-mie",
      name: "Mie Ayam Manis Gurih",
      description: "[Menu Demo] Mie lembut dengan topping ayam kecap berbumbu rempah, sawi hijau segar, dan kuah kaldu hangat terpisah.",
      price: 17000,
      imageUrl: "/images/menu/mie-ayam-nikmat.jpg",
      isRecommended: true,
      isAvailable: true,
      sortOrder: 2,
      variants: [
        { name: "Tidak Pedas", priceAdjustment: 0, isDefault: true },
        { name: "Pedas Manis Level 1", priceAdjustment: 0, isDefault: false },
        { name: "Pedas Manis Level 3", priceAdjustment: 1000, isDefault: false },
      ],
      addons: [
        { name: "Bakso Sapi (2 pcs)", price: 6000 },
        { name: "Pangsit Rebus (2 pcs)", price: 5000 },
        { name: "Ekstra Ayam Kecap", price: 6000 },
      ],
    },
    {
      slug: "mie-goreng-spesial-kedai",
      categorySlug: "aneka-mie",
      name: "Mie Goreng Spesial Kedai",
      description: "[Menu Demo] Mie goreng wangi smokey dengan telur orak-arik, irisan ayam, sayuran segar, dan kerupuk renyah.",
      price: 20000,
      imageUrl: "/images/menu/mie-goreng-spesial.jpg",
      isRecommended: false,
      isAvailable: true,
      sortOrder: 3,
      variants: [
        { name: "Porsi Reguler", priceAdjustment: 0, isDefault: true },
        { name: "Porsi Jumbo", priceAdjustment: 5000, isDefault: false },
      ],
      addons: [
        { name: "Telur Mata Sapi", price: 4000 },
        { name: "Sosis Bakar", price: 5000 },
      ],
    },
    {
      slug: "nasi-goreng-spesial",
      categorySlug: "menu-nasi",
      name: "Nasi Goreng Spesial",
      description: "[Menu Demo] Nasi goreng bumbu rempah rumahan dengan suwiran ayam, telur mata sapi, acar segar, dan kerupuk.",
      price: 22000,
      imageUrl: "/images/menu/nasi-goreng-galaxy.jpg",
      isRecommended: true,
      isAvailable: true,
      sortOrder: 1,
      variants: [
        { name: "Tidak Pedas", priceAdjustment: 0, isDefault: true },
        { name: "Sedang", priceAdjustment: 0, isDefault: false },
        { name: "Pedas", priceAdjustment: 0, isDefault: false },
      ],
      addons: [
        { name: "Ekstra Telur Dadar", price: 4000 },
        { name: "Pete Goreng", price: 5000 },
      ],
    },
    {
      slug: "nasi-ayam-geprek-sambal-bawang",
      categorySlug: "menu-nasi",
      name: "Nasi Ayam Geprek Sambal Bawang",
      description: "[Menu Demo] Ayam goreng tepung renyah digeprek dengan sambal bawang segar, disajikan bersama nasi hangat dan lalapan.",
      price: 23000,
      imageUrl: "/images/menu/nasi-ayam-geprek.jpg",
      isRecommended: false,
      isAvailable: true,
      sortOrder: 2,
      variants: [
        { name: "Sambal Level 1", priceAdjustment: 0, isDefault: true },
        { name: "Sambal Level 3", priceAdjustment: 0, isDefault: false },
        { name: "Sambal Pisah", priceAdjustment: 0, isDefault: false },
      ],
      addons: [
        { name: "Keju Mozzarella Leleh", price: 6000 },
        { name: "Tahu & Tempe Goreng", price: 4000 },
        { name: "Nasi Putih Tambahan", price: 5000 },
      ],
    },
    {
      slug: "siomay-dimsum-ayam",
      categorySlug: "camilan-dimsum",
      name: "Siomay Dimsum Ayam (4 pcs)",
      description: "[Menu Demo] Dimsum ayam kukus hangat yang lembut dan gurih, disajikan dengan saus sambal cocolan khas.",
      price: 15000,
      imageUrl: "/images/menu/dimsum-ayam.jpg",
      isRecommended: true,
      isAvailable: true,
      sortOrder: 1,
      variants: [],
      addons: [{ name: "Saus Chili Oil Ekstra", price: 2000 }],
    },
    {
      slug: "pangsit-goreng-isi-ayam",
      categorySlug: "camilan-dimsum",
      name: "Pangsit Goreng Isi Ayam (5 pcs)",
      description: "[Menu Demo] Kulit pangsit renyah keemasan berisi olahan ayam berbumbu gurih dengan saus asam manis.",
      price: 14000,
      imageUrl: "/images/menu/pangsit-goreng.jpg",
      isRecommended: false,
      isAvailable: true,
      sortOrder: 2,
      variants: [],
      addons: [{ name: "Mayones Pedas", price: 2000 }],
    },
    {
      slug: "udang-keju-crispy",
      categorySlug: "camilan-dimsum",
      name: "Udang Keju Crispy (3 pcs)",
      description: "[Menu Demo] Olahan udang berbalut tepung roti renyah dengan isian keju lumer di bagian dalam.",
      price: 16000,
      imageUrl: "/images/menu/udang-keju.jpg",
      isRecommended: false,
      isAvailable: false, // Contoh menu berstatus Habis untuk demo tampilan stok
      sortOrder: 3,
      variants: [],
      addons: [],
    },
    {
      slug: "es-teh-manis",
      categorySlug: "minuman-segar",
      name: "Teh Manis",
      description: "[Menu Demo] Seduhan teh melati pilihan dengan takaran manis yang pas.",
      price: 6000,
      imageUrl: "/images/menu/es-teh-manis.jpg",
      isRecommended: false,
      isAvailable: true,
      sortOrder: 1,
      variants: [
        { name: "Dingin (Es)", priceAdjustment: 0, isDefault: true },
        { name: "Hangat", priceAdjustment: 0, isDefault: false },
        { name: "Less Sugar (Es)", priceAdjustment: 0, isDefault: false },
      ],
      addons: [],
    },
    {
      slug: "jeruk-peras-murni",
      categorySlug: "minuman-segar",
      name: "Jeruk Peras Murni",
      description: "[Menu Demo] Perasan jeruk segar asli tanpa pemanis buatan.",
      price: 10000,
      imageUrl: "/images/menu/es-jeruk.jpg",
      isRecommended: false,
      isAvailable: true,
      sortOrder: 2,
      variants: [
        { name: "Dingin (Es)", priceAdjustment: 0, isDefault: true },
        { name: "Hangat", priceAdjustment: 0, isDefault: false },
      ],
      addons: [{ name: "Selasih", price: 2000 }],
    },
    {
      slug: "iced-lemon-tea",
      categorySlug: "minuman-segar",
      name: "Iced Lemon Tea",
      description: "[Menu Demo] Perpaduan teh segar dengan perasan lemon asli yang menyegarkan.",
      price: 11000,
      imageUrl: "/images/menu/lemon-tea.jpg",
      isRecommended: false,
      isAvailable: true,
      sortOrder: 3,
      variants: [
        { name: "Normal Sugar", priceAdjustment: 0, isDefault: true },
        { name: "Less Sugar", priceAdjustment: 0, isDefault: false },
      ],
      addons: [{ name: "Nata de Coco", price: 3000 }],
    },
    {
      slug: "es-buah-segar-galaxy",
      categorySlug: "minuman-segar",
      name: "Es Buah Segar",
      description: "[Menu Demo] Es serut manis lembut dengan potongan buah, cincau, jelly, dan susu kental manis.",
      price: 15000,
      imageUrl: "/images/menu/es-campur-galaxy.jpg",
      isRecommended: false,
      isAvailable: true,
      sortOrder: 4,
      variants: [],
      addons: [{ name: "Topping Keju Parut", price: 3000 }],
    },
  ];

  type SeededMenu = Prisma.MenuGetPayload<{ include: { variants: true; addons: true } }>;
  const createdMenus: SeededMenu[] = [];
  for (const m of menusSeed) {
    const categoryId = categoryMap.get(m.categorySlug)!;
    const existing = await prisma.menu.findUnique({ where: { slug: m.slug } });
    if (existing) {
      createdMenus.push(
        await prisma.menu.findUniqueOrThrow({
          where: { id: existing.id },
          include: { variants: true, addons: true },
        }),
      );
      continue;
    }

    const menu = await prisma.menu.create({
      data: {
        categoryId,
        name: m.name,
        slug: m.slug,
        description: m.description,
        price: new D(m.price),
        imageUrl: m.imageUrl,
        isRecommended: m.isRecommended,
        isAvailable: m.isAvailable,
        isActive: true,
        sortOrder: m.sortOrder,
        variants: {
          create: m.variants.map((v, idx) => ({
            name: v.name,
            priceAdjustment: new D(v.priceAdjustment),
            isDefault: v.isDefault,
            isAvailable: true,
            sortOrder: idx + 1,
          })),
        },
        addons: {
          create: m.addons.map((a, idx) => ({
            name: a.name,
            price: new D(a.price),
            isAvailable: true,
            sortOrder: idx + 1,
          })),
        },
      },
      include: { variants: true, addons: true },
    });
    createdMenus.push(menu);
  }

  // 7. Data Transaksi Contoh (hanya jika belum ada order sama sekali)
  const existingOrdersCount = await prisma.order.count();
  if (existingOrdersCount === 0 && createdMenus.length >= 6) {
    const now = Date.now();
    const hour = 3600 * 1000;
    const day = 24 * hour;

    const sampleOrders: Array<{
      code: string;
      offsetMs: number;
      tableIdx: number;
      customerName: string;
      status: "COMPLETED" | "PROCESSING" | "PAID";
      method: "QRIS" | "CASH";
      items: Array<{ menuIdx: number; qty: number }>;
    }> = [
      { code: "GX-DEMO-0101", offsetMs: 4 * day + 3 * hour, tableIdx: 0, customerName: "Raka", status: "COMPLETED", method: "QRIS", items: [{ menuIdx: 0, qty: 2 }, { menuIdx: 8, qty: 2 }] },
      { code: "GX-DEMO-0102", offsetMs: 3 * day + 5 * hour, tableIdx: 1, customerName: "Nadya", status: "COMPLETED", method: "QRIS", items: [{ menuIdx: 3, qty: 1 }, { menuIdx: 5, qty: 1 }, { menuIdx: 10, qty: 1 }] },
      { code: "GX-DEMO-0103", offsetMs: 2 * day + 2 * hour, tableIdx: 2, customerName: "Budi", status: "COMPLETED", method: "CASH", items: [{ menuIdx: 1, qty: 2 }, { menuIdx: 6, qty: 1 }, { menuIdx: 8, qty: 2 }] },
      { code: "GX-DEMO-0104", offsetMs: 1 * day + 4 * hour, tableIdx: 3, customerName: "Sinta", status: "COMPLETED", method: "QRIS", items: [{ menuIdx: 0, qty: 3 }, { menuIdx: 5, qty: 2 }, { menuIdx: 9, qty: 3 }] },
      { code: "GX-DEMO-0105", offsetMs: 3 * hour, tableIdx: 1, customerName: "Dimas", status: "COMPLETED", method: "QRIS", items: [{ menuIdx: 4, qty: 2 }, { menuIdx: 8, qty: 2 }] },
      { code: "GX-DEMO-0106", offsetMs: 25 * 60 * 1000, tableIdx: 2, customerName: "Ayu", status: "PROCESSING", method: "QRIS", items: [{ menuIdx: 0, qty: 2 }, { menuIdx: 5, qty: 1 }, { menuIdx: 10, qty: 2 }] },
      { code: "GX-DEMO-0107", offsetMs: 6 * 60 * 1000, tableIdx: 0, customerName: "Fajar", status: "PAID", method: "QRIS", items: [{ menuIdx: 1, qty: 1 }, { menuIdx: 11, qty: 1 }] },
    ];

    for (const s of sampleOrders) {
      const table = tables[s.tableIdx]!;
      const createdAt = new Date(now - s.offsetMs);
      const paidAt = new Date(createdAt.getTime() + 60_000);

      let subtotal = new D(0);
      const itemPayloads = s.items.map((it) => {
        const menu = createdMenus[it.menuIdx]!;
        const variant = menu.variants.find((v) => v.isDefault) ?? menu.variants[0] ?? null;
        const unitPrice = new D(menu.price).plus(variant ? variant.priceAdjustment : 0);
        const lineTotal = unitPrice.times(it.qty);
        subtotal = subtotal.plus(lineTotal);
        return {
          menuId: menu.id,
          variantId: variant?.id ?? null,
          menuNameSnapshot: menu.name,
          variantNameSnapshot: variant?.name ?? null,
          unitPrice,
          addonsTotal: new D(0),
          quantity: it.qty,
          lineTotal,
        };
      });

      const taxPercent = new D(10);
      const taxAmount = subtotal.times(taxPercent).dividedBy(100).toDecimalPlaces(0);
      const total = subtotal.plus(taxAmount);

      await prisma.order.create({
        data: {
          orderNumber: s.code,
          tableId: table.id,
          tableNameSnapshot: table.name,
          customerName: s.customerName,
          status: s.status,
          paymentMethodCode: s.method,
          subtotal,
          taxPercent,
          taxAmount,
          serviceChargePercent: new D(0),
          serviceChargeAmount: new D(0),
          total,
          paidAt,
          completedAt: s.status === "COMPLETED" ? new Date(paidAt.getTime() + 18 * 60_000) : null,
          createdAt,
          items: { create: itemPayloads },
          payments: {
            create: {
              paymentMethodCode: s.method,
              provider: s.method === "CASH" ? "CASH" : "SIMULATION",
              providerOrderId: `${s.code}-1`,
              paymentType: s.method === "CASH" ? "cash" : "qris_simulation",
              amount: total,
              status: "PAID",
              isSimulated: s.method !== "CASH",
              paidAt,
              confirmedById: s.method === "CASH" ? cashier.id : null,
              createdAt,
            },
          },
          statusLogs: {
            create: [
              {
                fromStatus: null,
                toStatus: "PENDING_PAYMENT",
                actor: "CUSTOMER",
                note: "Data pesanan demo dibuat",
                createdAt,
              },
              {
                fromStatus: "PENDING_PAYMENT",
                toStatus: "PAID",
                actor: s.method === "CASH" ? "USER" : "SYSTEM",
                changedById: s.method === "CASH" ? cashier.id : null,
                note: s.method === "CASH" ? "Tunai diterima kasir (Demo)" : "Pembayaran simulasi berhasil (Demo)",
                createdAt: paidAt,
              },
              ...(s.status === "PROCESSING" || s.status === "COMPLETED"
                ? [
                    {
                      fromStatus: "PAID" as const,
                      toStatus: "PROCESSING" as const,
                      actor: "USER",
                      changedById: cashier.id,
                      note: "Pesanan diproses dapur",
                      createdAt: new Date(paidAt.getTime() + 2 * 60_000),
                    },
                  ]
                : []),
              ...(s.status === "COMPLETED"
                ? [
                    {
                      fromStatus: "PROCESSING" as const,
                      toStatus: "COMPLETED" as const,
                      actor: "USER",
                      changedById: cashier.id,
                      note: "Pesanan selesai disajikan",
                      createdAt: new Date(paidAt.getTime() + 18 * 60_000),
                    },
                  ]
                : []),
            ],
          },
        },
      });
    }
  }

  console.log("✅ Seeding selesai!");
  console.log(`   Admin  : ${admin.email} / AdminGalaxy123!`);
  console.log(`   Kasir  : ${cashier.email} / KasirGalaxy123!`);
  console.log("   Meja QR:");
  for (const t of tables) {
    console.log(`   - ${t.name}: /order/${t.token}`);
  }
}

main()
  .catch((e) => {
    console.error("❌ Gagal menjalankan seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
