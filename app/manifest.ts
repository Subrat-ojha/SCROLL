import type { MetadataRoute } from "next";
import { BASE_PATH } from "@/lib/base-path";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SCROLL — a little more curious every day",
    short_name: "SCROLL",
    description:
      "Short, sourced facts for curious minds. Read once, save what matters.",
    start_url: `${BASE_PATH}/feed`,
    scope: `${BASE_PATH}/`,
    display: "standalone",
    display_override: ["fullscreen", "standalone", "minimal-ui"],
    orientation: "portrait",
    background_color: "#0b0b0c",
    theme_color: "#0b0b0c",
    categories: ["education", "books", "news"],
    icons: [
      {
        src: `${BASE_PATH}/icons/icon-192.png`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${BASE_PATH}/icons/icon-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${BASE_PATH}/icons/maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: `${BASE_PATH}/icons/icon.svg`,
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
