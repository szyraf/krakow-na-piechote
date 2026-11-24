import Link from "next/link";
import type { ReactNode } from "react";
import type { Attraction, Money } from "@contract";
import { PlaceImage } from "@/components/place-image";
import { placeFacts } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * One place, linking to its page. The whole card is the link target.
 * - `row`: photo on the left, for vertical lists.
 * - `tile`: photo on top, for grids.
 * - `compact`: fixed width, for the horizontal strip over the phone map.
 * `number` is the gold number that the same place has on the map.
 */
export function PlaceCard({
  a,
  number,
  priceFrom,
  layout,
  extra,
  className,
}: {
  a: Attraction;
  number?: string;
  priceFrom?: Money;
  layout: "row" | "tile" | "compact";
  extra?: ReactNode;
  className?: string;
}) {
  const facts = placeFacts(a, priceFrom);
  const link = (
    <Link href={`/miejsca/${a.slug}`} className="font-heading leading-snug after:absolute after:inset-0">
      {a.name}
    </Link>
  );

  if (layout === "compact") {
    return (
      <article
        className={cn("relative flex w-[17.5rem] shrink-0 snap-center gap-3 rounded-lg border bg-card p-2 active:bg-accent", className)}
      >
        <div className="relative shrink-0">
          <PlaceImage photo={a.photo} alt="" sizes="88px" className="size-[5.5rem] rounded-md" />
          {number && <span className="pin absolute -top-1 -left-1">{number}</span>}
        </div>
        <div className="min-w-0 py-0.5">
          <h3 className="line-clamp-2 text-base">{link}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{facts.join(" · ")}</p>
        </div>
      </article>
    );
  }

  const tile = layout === "tile";
  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-lg border bg-card hover:bg-accent active:bg-accent",
        tile ? "flex flex-col" : "flex gap-3 p-3",
        className,
      )}
    >
      <PlaceImage
        photo={a.photo}
        alt=""
        sizes={tile ? "(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw" : "112px"}
        className={tile ? "aspect-[4/3] w-full" : "h-[5.25rem] w-28 shrink-0 rounded-md"}
      />
      <div className={cn("min-w-0", tile && "p-3")}>
        <h3 className="flex gap-2 text-lg">
          {number && <span className="shrink-0 text-primary tabular-nums">{number}</span>}
          {link}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm">{a.short}</p>
        <p className="mt-1 text-sm text-muted-foreground">{facts.join(" · ")}</p>
        {extra && <div className="mt-1 text-sm text-muted-foreground">{extra}</div>}
      </div>
    </article>
  );
}
