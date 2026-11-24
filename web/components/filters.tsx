"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import { Search } from "lucide-react";
import type { Category } from "@contract";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** Everything the explore page keeps in its address, so a filtered view can be shared and survives a refresh. */
export type ExploreParams = {
  q?: string;
  category?: string;
  kids?: boolean;
  wheelchair?: boolean;
  indoor?: boolean;
  free?: boolean;
  trasa?: string;
  widok?: "lista";
};

const SWITCHES = [
  ["kids", "Dla dzieci"],
  ["wheelchair", "Dostępne dla wózków"],
  ["indoor", "Pod dachem (na deszcz)"],
  ["free", "Bezpłatne"],
] as const;

export function exploreHref(params: ExploreParams): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, String(value));
  const text = query.toString();
  return text ? `/?${text}` : "/";
}

/** The search text is not counted: it is visible in its field all the time. */
export function activeFilterCount(params: ExploreParams): number {
  return (params.category ? 1 : 0) + SWITCHES.filter(([key]) => params[key]).length;
}

/** A link that looks like a button and is marked when it is the current choice. */
export function chipClass(active: boolean): string {
  return cn(
    buttonVariants({ variant: "secondary", className: "h-11 px-3" }),
    active && "border-primary font-semibold text-primary",
  );
}

/**
 * The address parameters plus a way to change them without a full page load.
 * `current` already includes changes that are still on their way to the server, so a switch moves at once.
 */
export function useExploreParams(params: ExploreParams) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [current, patchCurrent] = useOptimistic(params, (state, patch: ExploreParams) => ({ ...state, ...patch }));
  // The delayed search update runs long after its render: it must build on the newest parameters, not the ones it saw.
  const latest = useRef(current);
  useEffect(() => {
    latest.current = current;
  });

  function change(patch: ExploreParams) {
    startTransition(() => {
      patchCurrent(patch);
      router.replace(exploreHref({ ...latest.current, ...patch }), { scroll: false });
    });
  }

  return { current, change, pending };
}

/** Search box. The address is updated 300 ms after the last keystroke. */
export function SearchField({
  q,
  onChange,
  className,
}: {
  q: string;
  onChange: (q: string | undefined) => void;
  className?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number>(undefined);
  const [value, setValue] = useState(q);

  // The address changed from outside ("Wyczyść filtry", the back button): show it, unless the visitor is typing right now.
  useEffect(() => {
    if (document.activeElement !== input.current) setValue(q);
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function send(text: string, delay: number) {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => onChange(text.trim() || undefined), delay);
  }

  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        send(value, 0);
        // Hides the phone keyboard, which would cover the results.
        input.current?.blur();
      }}
    >
      <Label htmlFor={id} className="sr-only">
        Szukaj miejsca
      </Label>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={input}
        id={id}
        type="search"
        value={value}
        maxLength={80}
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Szukaj miejsca"
        className="h-11 pl-9"
        onChange={(e) => {
          setValue(e.target.value);
          send(e.target.value, 300);
        }}
      />
    </form>
  );
}

/** Categories and the four yes/no filters. Rendered twice: in the side column and in the phone sheet. */
export function Filters({
  params,
  categories,
  onChange,
}: {
  params: ExploreParams;
  categories: Category[];
  onChange: (patch: ExploreParams) => void;
}) {
  const id = useId();
  const total = categories.reduce((sum, c) => sum + c.count, 0);
  const options = [{ slug: undefined, name: "Wszystkie", count: total }, ...categories];

  return (
    <div className="space-y-3">
      <nav aria-label="Kategorie">
        <ul className="flex flex-wrap gap-2">
          {options.map((c) => {
            const active = params.category === c.slug;
            return (
              <li key={c.slug ?? ""}>
                <Link
                  href={exploreHref({ ...params, category: c.slug })}
                  replace
                  scroll={false}
                  aria-current={active ? "true" : undefined}
                  className={chipClass(active)}
                >
                  {c.name} ({c.count})
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <ul>
        {SWITCHES.map(([key, label]) => (
          <li key={key} className="flex min-h-11 items-center justify-between gap-3">
            <Label htmlFor={`${id}-${key}`} className="min-h-11 flex-1 text-base font-normal">
              {label}
            </Label>
            <Switch
              id={`${id}-${key}`}
              checked={params[key] ?? false}
              onCheckedChange={(on) => {
                const patch: ExploreParams = {};
                patch[key] = on || undefined;
                onChange(patch);
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
