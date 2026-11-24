"use client";

import { Button } from "@/components/ui/button";
import { toggleMustSee, useMustSee } from "@/lib/favorites";
import { cn } from "@/lib/utils";

/** Puts the place on the "Chcę zobaczyć" list kept in the browser. The planner schedules those places first. */
export function MustSeeButton({ slug }: { slug: string }) {
  const pressed = useMustSee().includes(slug);
  return (
    <Button
      variant="outline"
      aria-pressed={pressed}
      onClick={() => toggleMustSee(slug)}
      className={cn("h-11 px-4", pressed && "border-primary font-semibold text-primary dark:border-primary")}
    >
      {pressed ? "Na liście: chcę zobaczyć" : "Chcę zobaczyć"}
    </Button>
  );
}
