import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseJson } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { buildQuote, serializeQuote, TableNotFoundError } from "@/lib/orders/pricing";
import { quoteSchema } from "@/lib/validations";

export const POST = handle(async (req) => {
  const input = await parseJson(req, quoteSchema);
  const settings = await getSettings();

  try {
    const quote = await buildQuote(prisma, input, settings);
    return ok({ quote: serializeQuote(quote) });
  } catch (e) {
    if (e instanceof TableNotFoundError) {
      throw new AppError(e.message, 404);
    }
    throw e;
  }
});
