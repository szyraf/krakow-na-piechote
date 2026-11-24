import type { MetadataRoute } from "next";
import { BASE_PATH } from "@/lib/base-path";

// Lets the app be added to the phone's home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kraków na piechotę",
    short_name: "Kraków",
    description: "Mapa, gotowe trasy i plan zwiedzania Krakowa z biletami w telefonie.",
    lang: "pl",
    start_url: `${BASE_PATH}/`,
    scope: `${BASE_PATH}/`,
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: `${BASE_PATH}/icons/192`, sizes: "192x192", type: "image/png" },
      { src: `${BASE_PATH}/icons/512`, sizes: "512x512", type: "image/png" },
    ],
  };
}
