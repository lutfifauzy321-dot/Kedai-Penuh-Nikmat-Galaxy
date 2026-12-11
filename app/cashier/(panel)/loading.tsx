import { Skeleton } from "@/components/ui/skeleton";

export default function CashierPanelLoading() {
  return (
    <div className="grid gap-5">
      <div>
        <Skeleton className="h-9 w-56 rounded-xl" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full rounded-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-52 rounded-[22px]" />
        <Skeleton className="h-52 rounded-[22px]" />
        <Skeleton className="h-52 rounded-[22px]" />
      </div>
    </div>
  );
}
