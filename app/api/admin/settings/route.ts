import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { handle, ok, parseJson, requireApiUser } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { settingsSchema } from "@/lib/validations";
import { getMidtransConfig, isSimulationMode } from "@/lib/payment/midtrans";
import { toNumber } from "@/lib/utils";

const D = Prisma.Decimal;

export const GET = handle(async () => {
  await requireApiUser(["ADMIN"]);
  const [settings, paymentMethods] = await Promise.all([
    getSettings(),
    prisma.paymentMethod.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const midtrans = getMidtransConfig();

  return ok({
    settings: {
      restaurantName: settings.restaurantName,
      tagline: settings.tagline,
      logoUrl: settings.logoUrl,
      address: settings.address,
      phone: settings.phone,
      taxPercent: toNumber(settings.taxPercent),
      serviceChargePercent: toNumber(settings.serviceChargePercent),
      isOpen: settings.isOpen,
      openTime: settings.openTime,
      closeTime: settings.closeTime,
      enforceOperatingHours: settings.enforceOperatingHours,
      paymentExpiryMinutes: settings.paymentExpiryMinutes,
      closedMessage: settings.closedMessage,
    },
    paymentMethods: paymentMethods.map((m) => ({
      code: m.code,
      name: m.name,
      description: m.description,
      provider: m.provider,
      isActive: m.isActive,
    })),
    gatewayInfo: {
      midtransConfigured: !!midtrans,
      midtransEnvironment: midtrans ? (midtrans.isProduction ? "production" : "sandbox") : null,
      simulationMode: isSimulationMode(),
    },
  });
});

export const PUT = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const input = await parseJson(req, settingsSchema);

  await prisma.$transaction(async (tx) => {
    await tx.restaurantSetting.upsert({
      where: { id: 1 },
      update: {
        restaurantName: input.restaurantName,
        tagline: input.tagline,
        logoUrl: input.logoUrl,
        address: input.address,
        phone: input.phone,
        taxPercent: new D(input.taxPercent),
        serviceChargePercent: new D(input.serviceChargePercent),
        isOpen: input.isOpen,
        openTime: input.openTime,
        closeTime: input.closeTime,
        enforceOperatingHours: input.enforceOperatingHours,
        paymentExpiryMinutes: input.paymentExpiryMinutes,
        closedMessage: input.closedMessage,
      },
      create: {
        id: 1,
        restaurantName: input.restaurantName,
        tagline: input.tagline,
        logoUrl: input.logoUrl,
        address: input.address,
        phone: input.phone,
        taxPercent: new D(input.taxPercent),
        serviceChargePercent: new D(input.serviceChargePercent),
        isOpen: input.isOpen,
        openTime: input.openTime,
        closeTime: input.closeTime,
        enforceOperatingHours: input.enforceOperatingHours,
        paymentExpiryMinutes: input.paymentExpiryMinutes,
        closedMessage: input.closedMessage,
      },
    });

    for (const pm of input.paymentMethods) {
      await tx.paymentMethod.updateMany({
        where: { code: pm.code },
        data: { isActive: pm.isActive },
      });
    }
  });

  return ok({ success: true });
});

const toggleOpenSchema = z.object({
  isOpen: z.boolean(),
});

/** Shortcut cepat untuk membuka atau menutup penerimaan pesanan restoran. */
export const PATCH = handle(async (req) => {
  await requireApiUser(["ADMIN"]);
  const { isOpen } = await parseJson(req, toggleOpenSchema);

  await getSettings();
  const updated = await prisma.restaurantSetting.update({
    where: { id: 1 },
    data: { isOpen },
    select: { isOpen: true },
  });

  return ok({ isOpen: updated.isOpen });
});
