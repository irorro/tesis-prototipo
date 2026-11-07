import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// La interfaz habla con el nodo local y con el repositorio documental a través del mismo origen.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/rpc": {
        target: "http://127.0.0.1:8545",
        rewrite: () => "/",
      },
      "/api": "http://127.0.0.1:3001",
    },
  },
});
