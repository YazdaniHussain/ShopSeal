import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    // Makes the site installable (manifest + service worker that caches the app files for fast loading).
    // Blockchain reads are never cached: they always go to the network, so results are never stale.
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon.svg", "icons/apple-touch-icon.png"],
      manifest: {
        name: "ShopSeal: Verify before you pay",
        short_name: "ShopSeal",
        description: "Check a shop's UPI QR sticker against its blockchain registration before paying.",
        theme_color: "#0b57a4",
        background_color: "#f6f3ee",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,wasm}"],
      },
    }),
  ],
  test: {
    environment: "node",
  },
});
