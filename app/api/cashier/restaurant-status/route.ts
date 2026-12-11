import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { handle, ok, parseJson, requireApiUser } from "@/lib/api";
import { getSettings, invalidateSettingsCache } from "@/lib/settings";

const toggleOpenSchema = z.object({
  isOpen: z.boolean(),
});

/** Shortcut buka / tutup restoran yang dapat diakses oleh Kasir maupun Admin. */
export const PATCH = handle(async (req) => {
  await requireApiUser(["CASHIER", "ADMIN"]);
  const { isOpen } = await parseJson(req, toggleOpenSchema);

  await getSettings();
  const updated = await prisma.restaurantSetting.update({
    where: { id: 1 },
    data: { isOpen },
    select: { isOpen: true },
  });

  invalidateSettingsCache();
  return ok({ isOpen: updated.isOpen });
});
