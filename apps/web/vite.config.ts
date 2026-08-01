import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  publicDir: fileURLToPath(new URL("../../assets", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { port: 5173 },
  build: { target: "es2022", sourcemap: true, chunkSizeWarningLimit: 850 },
  test: { environment: "jsdom" },
});
