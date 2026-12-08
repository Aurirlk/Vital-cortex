import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "PingFang SC",
          "Hiragino Sans GB",
          "Microsoft YaHei",
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        canvas: "#F6FAFD",
        brand: {
          50: "#F0F9FF",
          100: "#E0F2FE",
          500: "#0EA5E9",
          600: "#0284C7",
          700: "#0369A1",
        },
        clinical: {
          cyan: "#06B6D4",
          green: "#10B981",
          amber: "#F59E0B",
          red: "#F43F5E",
        },
      },
      boxShadow: {
        soft: "0 10px 30px -12px rgba(2, 132, 199, 0.10), 0 2px 8px -2px rgba(15, 23, 42, 0.04)",
        glowCyan: "0 0 0 3px rgba(6, 182, 212, 0.24), 0 12px 28px -8px rgba(6, 182, 212, 0.35)",
        glowRed: "0 0 0 3px rgba(244, 63, 94, 0.24), 0 12px 28px -8px rgba(244, 63, 94, 0.35)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.95)", opacity: "0.7" },
          "70%": { transform: "scale(1.12)", opacity: "0" },
          "100%": { transform: "scale(1.12)", opacity: "0" },
        },
      },
      animation: {
        shimmer: "shimmer 2.2s linear infinite",
        pulseRing: "pulseRing 1.8s cubic-bezier(0.24, 0, 0.38, 1) infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
