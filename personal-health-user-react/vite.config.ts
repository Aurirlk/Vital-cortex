import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [react(), vue()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api/personal-health": {
        target: "http://127.0.0.1:21090",
        changeOrigin: true,
      },
    },
  },
  build: {
    target: "es2020",
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        /**
         * 手动分包（对应 docs/02 §4 首屏体积治理）：
         * - vendor-react：React 运行时，首屏必需
         * - vendor-vue：Vue + Element Plus，仅被岛 chunk 引用
         * - vendor-echarts：图表库，仅被岛 chunk 引用
         * - vendor-motion：动效库
         * 这样首屏 HTML 只需 preload vendor-react，其余按需拉取。
         */
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("element-plus")) return "vendor-element-plus";
          if (id.includes("/vue/") || id.includes("@vue/")) return "vendor-vue";
          if (id.includes("echarts") || id.includes("zrender")) return "vendor-echarts";
          if (id.includes("framer-motion") || id.includes("motion-dom")) return "vendor-motion";
          if (id.includes("react")) return "vendor-react";
        },
      },
    },
    chunkSizeWarningLimit: 900,
  },
});
