import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, homePathForRole } from "@/lib/auth/session";
import { LoginForm } from "@/components/shared/login-form";

export const metadata: Metadata = {
  title: "Login Kasir",
};

export default async function CashierLoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(homePathForRole(user.role));
  }

  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <LoginForm area="cashier" />
    </Suspense>
  );
}
