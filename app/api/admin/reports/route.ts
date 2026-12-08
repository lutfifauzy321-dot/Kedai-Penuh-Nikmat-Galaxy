import { handle, ok, requireApiUser } from "@/lib/api";
import { buildReportData, type ReportGranularity } from "@/lib/admin/reports";

export const GET = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const url = new URL(req.url);
  const gRaw = url.searchParams.get("granularity");
  const granularity: ReportGranularity =
    gRaw === "weekly" || gRaw === "monthly" ? gRaw : "daily";

  const report = await buildReportData({
    fromRaw: url.searchParams.get("from"),
    toRaw: url.searchParams.get("to"),
    granularity,
  });

  return ok(report);
});
