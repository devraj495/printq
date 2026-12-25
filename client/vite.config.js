import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// While coding, React runs on 5173 and the API on 4000. The proxy passes API
// calls along, so the browser sees one address and the login cookie works.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:4000",
      "/socket.io": { target: "http://localhost:4000", ws: true },
    },
  },
});
