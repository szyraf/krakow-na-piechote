import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 py-6" role="status">
      <p className="text-sm text-muted-foreground">Wczytuję trasy…</p>
      <Skeleton className="h-8 w-1/2" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}
