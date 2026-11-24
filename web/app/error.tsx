"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-xl space-y-4 p-4 py-12" role="alert">
      <h1>Nie udało się połączyć z serwerem</h1>
      <p className="text-muted-foreground">
        Strona nie dostała odpowiedzi od serwera z danymi. Sprawdź połączenie z internetem i spróbuj jeszcze raz.
      </p>
      <Button className="h-11 px-4" onClick={reset}>
        Spróbuj ponownie
      </Button>
    </div>
  );
}
