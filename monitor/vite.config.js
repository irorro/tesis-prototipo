import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// El monitor corre aparte de la interfaz y solo lee: el nodo local y el repositorio documental.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5174,
    proxy: {
      "/rpc": {
        target: "http://127.0.0.1:8545",
        rewrite: () => "/",
      },
      "/api": "http://127.0.0.1:3001",
    },
  },
});
