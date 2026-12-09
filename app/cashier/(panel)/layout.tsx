import { requireRole } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { CashierShell } from "@/components/cashier/cashier-shell";

export const dynamic = "force-dynamic";

export default async function CashierPanelLayout({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([
    requireRole(["CASHIER", "ADMIN"], "/cashier/login"),
    getSettings(),
  ]);

  return (
    <CashierShell user={user} logoUrl={settings.logoUrl} initialIsOpen={settings.isOpen}>
      {children}
    </CashierShell>
  );
}
