import { Skeleton } from "@/components/ui/skeleton";

export default function AdminPanelLoading() {
  return (
    <div className="grid gap-5">
      <div>
        <Skeleton className="h-9 w-64 rounded-xl" />
        <Skeleton className="mt-2 h-4 w-80 max-w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-6 xl:grid-cols-5">
        <Skeleton className="col-span-2 h-36 rounded-[20px] md:col-span-3 xl:col-span-1" />
        <Skeleton className="h-36 rounded-[20px] md:col-span-3 xl:col-span-1" />
        <Skeleton className="h-36 rounded-[20px] md:col-span-2 xl:col-span-1" />
        <Skeleton className="h-36 rounded-[20px] md:col-span-2 xl:col-span-1" />
        <Skeleton className="h-36 rounded-[20px] md:col-span-2 xl:col-span-1" />
      </div>
      <Skeleton className="h-72 w-full rounded-[24px]" />
    </div>
  );
}
