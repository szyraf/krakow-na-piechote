import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { publicUrl } from "@/lib/api";

export const metadata: Metadata = { title: "Kod QR" };

// PUBLIC_URL is set when the container starts, not when the image is built, so the page must not be prerendered.
export const dynamic = "force-dynamic";

const SIZE = 800;

/** Shown on a projector: covers the whole screen, navigation included. */
export default async function QrPage() {
  const url = publicUrl();
  const code = await QRCode.toDataURL(url, { margin: 2, width: SIZE });

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-background p-6 text-center">
      <h1>Kraków na piechotę</h1>
      <img src={code} width={SIZE} height={SIZE} alt="Kod QR z adresem aplikacji" className="h-auto w-full max-w-[min(70vh,32rem)] bg-white" />
      <p className="text-2xl font-semibold break-all sm:text-4xl">{url}</p>
      <p className="text-lg text-muted-foreground">Zeskanuj aparatem telefonu</p>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
        Przejdź do aplikacji
      </Link>
    </div>
  );
}
