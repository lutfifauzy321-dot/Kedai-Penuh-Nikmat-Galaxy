import { requireRole } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([
    requireRole(["ADMIN"], "/admin/login"),
    getSettings(),
  ]);

  return (
    <AdminShell user={user} logoUrl={settings.logoUrl} initialIsOpen={settings.isOpen}>
      {children}
    </AdminShell>
  );
}
