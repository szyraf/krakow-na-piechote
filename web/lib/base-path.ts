/**
 * The path the app lives under: "" at the top of a host, or for example "/krakow" for http://host/krakow/...
 * It comes from BASE_PATH when the app is built (next.config.ts).
 *
 * Next adds it to links, redirects and its own files by itself. It has to be added by hand where an address
 * is written as plain text: image sources, the map popup, the manifest, the session cookie.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
