import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // A second device on the network cannot reach this machine's
    // localhost:3000, so it calls /api on this dev server, which forwards it.
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
