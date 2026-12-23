import type { MetadataRoute } from "next";
import { theme } from "@/lib/theme/client";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${theme.app.name} — ${theme.app.subtitle}`,
    short_name: theme.app.name,
    description: theme.app.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#f6f2e9",
    theme_color: "#0c6b5e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
