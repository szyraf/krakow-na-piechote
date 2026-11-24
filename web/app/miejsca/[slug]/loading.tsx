import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4" role="status">
      <p className="text-sm text-muted-foreground">Wczytuję informacje o miejscu…</p>
      <Skeleton className="aspect-video w-full max-w-3xl" />
      <Skeleton className="h-9 w-2/3 max-w-md" />
      <Skeleton className="h-24 w-full max-w-3xl" />
    </div>
  );
}
