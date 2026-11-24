"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Map, Route, ShoppingBag, User } from "lucide-react";
import { cartCount, useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

// The same five destinations everywhere: a row in the header on wide screens, a bar at the bottom on phones.
const ITEMS = [
  { href: "/", label: "Odkrywaj", icon: Map, also: ["/miejsca", "/zrodla"] },
  { href: "/trasy", label: "Trasy", icon: Route, also: ["/praktyczne"] },
  { href: "/plan", label: "Plan", icon: CalendarDays, also: ["/p/"] },
  { href: "/koszyk", label: "Koszyk", icon: ShoppingBag, also: [] },
  { href: "/konto", label: "Konto", icon: User, also: ["/admin", "/bilet"] },
];

export function SiteNav({ placement }: { placement: "top" | "bottom" }) {
  const pathname = usePathname();
  const inCart = cartCount(useCart());

  const links = ITEMS.map(({ href, label, icon: Icon, also }) => {
    const active = href === "/" ? pathname === "/" || also.some((p) => pathname.startsWith(p)) : [href, ...also].some((p) => pathname.startsWith(p));
    const text = href === "/koszyk" && inCart > 0 ? `${label} (${inCart})` : label;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "text-muted-foreground hover:text-foreground active:bg-accent",
          placement === "top"
            ? "inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm hover:bg-accent"
            : "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs",
          active && "font-semibold text-primary hover:text-primary",
        )}
      >
        <Icon aria-hidden="true" className={placement === "top" ? "size-4" : "size-5"} />
        {text}
      </Link>
    );
  });

  if (placement === "top") {
    return (
      <nav aria-label="Główna" className="hidden items-center gap-1 lg:flex">
        {links}
      </nav>
    );
  }
  return (
    <nav
      aria-label="Główna"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {links}
    </nav>
  );
}

/** Footer with the demo disclaimer. Hidden on the phone map view, which fills the whole screen. */
export function SiteFooter() {
  const pathname = usePathname();
  return (
    <footer className={cn("border-t px-4 py-5 text-center text-sm text-muted-foreground", pathname === "/" && "hidden lg:block")}>
      <p>Projekt studencki, wersja demonstracyjna. Ceny, godziny, dostępność, płatności i polisy są fikcyjne.</p>
      <p className="mt-1 text-xs">
        <Link href="/praktyczne" className="underline underline-offset-4 hover:text-foreground">
          Zanim wyruszysz
        </Link>
        {" · "}
        <Link href="/zrodla" className="underline underline-offset-4 hover:text-foreground">
          Źródła
        </Link>
      </p>
    </footer>
  );
}
