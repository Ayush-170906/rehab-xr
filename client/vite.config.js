import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Loaded late by the demonstration; listed so it shares the one copy of Three.js in development.
  optimizeDeps: { include: ["three/examples/jsm/loaders/FBXLoader.js"] },
  server: {
    // A build rewrites these while the dev server runs; watching them crashes it on Windows.
    watch: { ignored: ["**/public/wasm/**"] },
    proxy: {
      "/api": "http://127.0.0.1:5000", // "localhost" may mean ::1, where nothing listens
    },
  },
});
