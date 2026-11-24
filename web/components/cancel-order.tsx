"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { IsoDate } from "@contract";
import { cancelOrder } from "@/app/konto/actions";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { dateFull } from "@/lib/format";

/** Cancelling cannot be undone, so it asks first. Rendered only while the order can still be cancelled. */
export function CancelOrder({ id, number, until }: { id: string; number: string; until: IsoDate }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function cancel() {
    setError(null);
    startTransition(async () => {
      const result = await cancelOrder(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-1">
      <Button variant="destructive" className="h-11 px-4" onClick={() => setOpen(true)}>
        Anuluj zamówienie
      </Button>
      <p className="text-sm text-muted-foreground">Bezpłatnie do {dateFull(until)}</p>
      <Modal open={open} onClose={() => setOpen(false)} title="Anulowanie zamówienia">
        <div className="space-y-4">
          <p>Anulować zamówienie {number}? Bilety przestaną być ważne.</p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button variant="destructive" className="h-11 px-4" disabled={pending} onClick={cancel}>
              {pending ? "Anuluję…" : "Tak, anuluj"}
            </Button>
            <Button variant="outline" className="h-11 px-4" disabled={pending} onClick={() => setOpen(false)}>
              Nie
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
