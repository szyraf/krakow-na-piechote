import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4 py-6" role="status">
      <p className="text-sm text-muted-foreground">Wczytuję planer…</p>
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-11 w-40" />
    </div>
  );
}
