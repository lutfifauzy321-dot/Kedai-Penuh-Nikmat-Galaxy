import * as React from "react";
import Link from "next/link";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  type OrderStatusValue,
  type PaymentStatusValue,
} from "@/lib/orders/status";

/** Wordmark tipografi (bukan logo resmi). */
export function Wordmark({
  className,
  compact,
  inverted,
  logoUrl,
}: {
  className?: string;
  compact?: boolean;
  inverted?: boolean;
  logoUrl?: string | null;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2 sm:gap-2.5", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="Logo" className="size-8 shrink-0 rounded-lg object-cover sm:size-9" />
      ) : (
        <div
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold tracking-tight sm:size-9 sm:text-[13px]",
            inverted ? "bg-[#FFF6F6] text-brand" : "bg-brand text-[#FFF6F6]",
          )}
          aria-hidden
        >
          KPN
        </div>
      )}
      <div className="min-w-0 leading-none">
        <div
          className={cn(
            "truncate text-[10px] font-semibold tracking-wide sm:text-[11px]",
            inverted ? "text-[#FFF6F6]/85" : "text-muted-foreground",
          )}
        >
          Kedai Penuh Nikmat
        </div>
        <div
          className={cn(
            "mt-0.5 truncate font-display font-extrabold tracking-[-0.02em]",
            compact ? "text-sm sm:text-base" : "text-base sm:text-lg",
            inverted ? "text-[#FFF6F6]" : "text-brand",
          )}
        >
          GALAXY
        </div>
      </div>
    </div>
  );
}

export function OrderStatusBadge({ status, className }: { status: OrderStatusValue; className?: string }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <Badge variant={meta.variant} className={className}>
      {meta.label}
    </Badge>
  );
}

export function PaymentStatusBadge({
  status,
  simulated,
  className,
}: {
  status: PaymentStatusValue;
  simulated?: boolean;
  className?: string;
}) {
  const meta = PAYMENT_STATUS_META[status];
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <Badge variant={meta.variant}>{meta.label}</Badge>
      {simulated && (
        <Badge variant="outline" className="border-dashed text-warning" title="Transaksi simulasi — bukan pembayaran sungguhan">
          SIMULASI
        </Badge>
      )}
    </span>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-brand-tint text-brand">
        <Icon className="size-7" />
      </div>
      <h3 className="text-base font-bold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Terjadi kesalahan",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-red-50 text-destructive">
        <AlertCircle className="size-7" />
      </div>
      <h3 className="text-base font-bold">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>}
      {onRetry && (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          <RefreshCw /> Coba lagi
        </Button>
      )}
    </div>
  );
}

export function PageHeader({
  title,
  accent,
  description,
  actions,
  className,
}: {
  title: string;
  accent?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  const spaceIdx = title.indexOf(" ");
  const leadText = accent !== undefined ? title : spaceIdx > 0 ? title.slice(0, spaceIdx) : title;
  const accentText =
    accent !== undefined ? accent : spaceIdx > 0 ? title.slice(spaceIdx + 1) : "";

  return (
    <div
      className={cn(
        "mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div>
        <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em] text-[#252525] sm:text-[32px] lg:text-[34px]">
          {leadText}
          {accentText && (
            <>
              {" "}
              <span className="text-[#C91F28]">{accentText}</span>
            </>
          )}
        </h1>
        {description && (
          <p className="mt-1 font-sans text-xs font-normal leading-relaxed text-[#5E4E4B] sm:text-sm">
            {description}
          </p>
        )}
        <div className="mt-2.5 h-[3px] w-9 rounded-full bg-[#C91F28] sm:mt-3" />
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total?: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1 && !total) return null;
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:flex-row">
      <p className="text-muted-foreground">
        Halaman <span className="font-semibold text-foreground">{page}</span> dari {Math.max(totalPages, 1)}
        {typeof total === "number" && <> · {total} data</>}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Sebelumnya
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Berikutnya
        </Button>
      </div>
    </div>
  );
}

export function NotFoundCard({ title, description, href, cta }: { title: string; description: string; href?: string; cta?: string }) {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-6 text-center">
      <Wordmark className="mb-8" />
      <h1 className="text-xl font-extrabold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      {href && (
        <Button asChild className="mt-6">
          <Link href={href}>{cta ?? "Kembali"}</Link>
        </Button>
      )}
    </div>
  );
}
