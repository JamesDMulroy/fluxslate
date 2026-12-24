import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  base: './',
  clearScreen: false,
  server: {
    port: 1423,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1424 } : undefined,
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  optimizeDeps: {
    // Keep Tauri APIs out of the dep pre-bundle so safeTauri.ts dynamic imports
    // are actually lazy — pre-bundling them runs the IPC bridge wiring at top of
    // the entry chunk, which throws in non-Tauri contexts (browser/iframe QC).
    exclude: ["@tauri-apps/api", "@tauri-apps/api/core", "@tauri-apps/api/event", "@tauri-apps/api/window"],
  },
  build: {
    target: process.env.TAURI_ENV_PLATFORM === "windows" ? "chrome105" : "safari13",
    minify: !process.env.TAURI_ENV_DEBUG ? "esbuild" : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react-vendor";
          if (/[\\/]node_modules[\\/](?:@tiptap|prosemirror|yjs|y-prosemirror|y-indexeddb|y-websocket)[\\/]/.test(id)) return "editor-vendor";
          if (/[\\/]node_modules[\\/](?:codemirror|@codemirror|@replit)[\\/]/.test(id)) return "code-vendor";
          if (/[\\/]node_modules[\\/](?:marked|mermaid|katex|highlight\.js|lowlight|prismjs|react-markdown|rehype-[^/]+|remark-[^/]+)[\\/]/.test(id)) return "markdown-vendor";
        },
      },
    },
  },
});
