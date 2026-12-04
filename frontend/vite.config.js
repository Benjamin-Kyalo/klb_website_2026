import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The Django API runs on port 8080 during development.
// Vite proxies API and media requests so the browser sees a single origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      "/api": "http://127.0.0.1:8080",
      "/media": "http://127.0.0.1:8080",
      "/sitemap.xml": "http://127.0.0.1:8080",
      "/robots.txt": "http://127.0.0.1:8080",
      "/health": "http://127.0.0.1:8080",
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
});
