import { NextResponse } from "next/server";
import { handle, requireApiUser } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { buildReportData, type ReportGranularity } from "@/lib/admin/reports";

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  // Cegah CSV formula injection di Excel
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  if (/[",\n\r;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(r.map(csvCell).join(","));
  }
  // Sertakan UTF-8 BOM agar Excel langsung mengenali karakter & kolom dengan benar
  return "\uFEFF" + lines.join("\r\n");
}

export const GET = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const url = new URL(req.url);
  const type = url.searchParams.get("type") ?? "transactions"; // transactions | period | top_menus
  const gRaw = url.searchParams.get("granularity");
  const granularity: ReportGranularity =
    gRaw === "weekly" || gRaw === "monthly" ? gRaw : "daily";

  const report = await buildReportData({
    fromRaw: url.searchParams.get("from"),
    toRaw: url.searchParams.get("to"),
    granularity,
  });

  let csv = "";
  let filename = `Laporan-${report.range.from}-sd-${report.range.to}.csv`;

  if (type === "period") {
    filename = `Laporan-Pendapatan-${granularity}-${report.range.from}-sd-${report.range.to}.csv`;
    csv = toCsv(
      ["Periode", "Jumlah Transaksi Lunas", "Subtotal (Rp)", "Pajak (Rp)", "Total Pendapatan (Rp)"],
      report.series.map((s) => [s.label, s.orders, s.subtotal, s.tax, s.revenue]),
    );
  } else if (type === "top_menus") {
    filename = `Menu-Terlaris-${report.range.from}-sd-${report.range.to}.csv`;
    csv = toCsv(
      ["Peringkat", "Nama Menu", "Porsi Terjual", "Total Penjualan Item (Rp)"],
      report.topMenus.map((m, idx) => [idx + 1, m.name, m.quantity, m.revenue]),
    );
  } else {
    filename = `Transaksi-${report.range.from}-sd-${report.range.to}.csv`;
    csv = toCsv(
      [
        "Waktu Lunas (WIB)",
        "No. Pesanan",
        "Meja",
        "Pelanggan",
        "Metode Pembayaran",
        "Keterangan",
        "Subtotal (Rp)",
        "Service Charge (Rp)",
        "Pajak (Rp)",
        "Total Pembayaran (Rp)",
      ],
      report.transactions.map((t) => [
        formatDateTime(t.paidAt),
        t.orderNumber,
        t.tableName,
        t.customerName ?? "",
        t.paymentMethodName,
        t.isSimulated ? "SIMULASI DEV" : "TRANSAKSI",
        t.subtotal,
        t.serviceChargeAmount,
        t.taxAmount,
        t.total,
      ]),
    );
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
});
