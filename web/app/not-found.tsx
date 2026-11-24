import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-xl space-y-4 p-4 py-12">
      <h1>Nie ma takiej strony</h1>
      <p className="text-muted-foreground">Adres jest błędny albo ta strona została usunięta.</p>
      <Link href="/" className={buttonVariants({ className: "h-11 px-4" })}>
        Wróć do mapy
      </Link>
    </div>
  );
}
