"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Window on top of the page, built on the native <dialog>: the browser handles focus, Escape and the backdrop.
 * `sheet` makes it slide up from the bottom edge on phones.
 */
export function Modal({
  open,
  onClose,
  title,
  sheet = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  sheet?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={cn("modal", sheet && "modal-sheet")}
      onClose={onClose}
      // A click on the dimmed area lands on the dialog element itself.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="sticky top-0 z-[1] flex items-center justify-between gap-3 border-b bg-popover py-2 pr-2 pl-4">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          aria-label="Zamknij"
          onClick={onClose}
          className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-accent active:bg-accent"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <div className="p-4">{open && children}</div>
    </dialog>
  );
}
