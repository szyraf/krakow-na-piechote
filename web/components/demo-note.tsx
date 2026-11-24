import type { ReactNode } from "react";

/** Small print marking data that is fictional or unverified. One look everywhere, so it is recognised at a glance. */
export function DemoNote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}
