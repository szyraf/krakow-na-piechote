import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-4" role="status">
      <p className="text-sm text-muted-foreground">Wczytuję panel administratora: wynik sprzedaży, ceny, atrakcje i zamówienia…</p>
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
