import path from "node:path";
import type { NextConfig } from "next";

// "" or a prefix such as "/krakow": the app is then served at http://host/krakow/...
// Next inlines it into the browser code, so changing it needs a new build.
const basePath = (process.env.BASE_PATH ?? "").replace(/\/+$/, "");
if (basePath && !/^\/[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(basePath)) {
  throw new Error(`BASE_PATH "${basePath}" jest niepoprawne. Podaj ścieżkę z małych liter, cyfr i myślników, np. /krakow, albo zostaw puste.`);
}

/** Host of the public address. A proxy in front may pass a different Host header, and Next would then refuse server actions. */
function publicHost(): string | undefined {
  if (!process.env.PUBLIC_URL) return undefined;
  try {
    return new URL(process.env.PUBLIC_URL).host;
  } catch {
    throw new Error(`PUBLIC_URL "${process.env.PUBLIC_URL}" nie jest adresem. Podaj np. http://203.0.113.10`);
  }
}
const host = publicHost();

// Every page reads live data from the API and the session cookie, so nothing is prerendered.
const nextConfig: NextConfig = {
  basePath: basePath || undefined,
  poweredByHeader: false,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  experimental: host ? { serverActions: { allowedOrigins: [host] } } : undefined,
  turbopack: {
    // The repository root: types are imported from api/src/contract.ts, outside this directory.
    root: path.join(__dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "geolocation=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
