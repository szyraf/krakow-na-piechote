import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/fraunces/wght.css";
import "@fontsource-variable/source-sans-3/wght.css";
import { SiteFooter, SiteNav } from "@/components/site-nav";
import "./globals.css";

// Fraunces: a serif with historic character for headings and place names.
// Source Sans 3: plain and readable at small sizes, with full Polish diacritics.
// Both are served from our own server (npm packages), so the build needs no access to Google Fonts.
// The family names are set in globals.css.

export const metadata: Metadata = {
  title: { default: "Kraków na piechotę", template: "%s | Kraków na piechotę" },
  description: "Mapa, gotowe trasy i plan zwiedzania Krakowa z biletami w telefonie. Wersja demonstracyjna.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Kraków", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className="dark antialiased">
      {/* svh is the screen with the browser's bars shown: a short page never grows past what is visible. */}
      <body className="flex min-h-svh flex-col pb-[var(--nav-h)]">
        <a
          href="#tresc"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
        >
          Przejdź do treści
        </a>
        <header className="sticky top-0 z-30 flex h-[var(--header-h)] shrink-0 items-center justify-between gap-4 border-b bg-background px-4">
          <Link href="/" className="font-heading text-lg leading-11 font-semibold lg:text-xl">
            Kraków <span className="text-primary">na piechotę</span>
          </Link>
          <SiteNav placement="top" />
        </header>
        <main id="tresc" className="flex min-h-0 flex-1 flex-col">
          {children}
        </main>
        <SiteFooter />
        <SiteNav placement="bottom" />
      </body>
    </html>
  );
}
