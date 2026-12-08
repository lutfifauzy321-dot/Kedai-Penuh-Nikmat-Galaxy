import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const POST = handle(async () => {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return ok({ success: true });
});

export const GET = handle(async () => {
  const user = await getCurrentUser();
  return ok({ user });
});
