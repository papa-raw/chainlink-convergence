import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        chainlink: "#375BD2",
        surface: {
          DEFAULT: "#0a0a0f",
          card: "#12121a",
          border: "#1e1e2e",
        },
        verdict: {
          approved: "#22c55e",
          blocked: "#ef4444",
          evaluating: "#f59e0b",
        },
        // Brighten all slate text — each shade maps ~2 stops lighter
        slate: {
          100: "#f8fafc",
          200: "#f1f5f9",
          300: "#e2e8f0",
          400: "#cbd5e1",
          500: "#94a3b8",
          600: "#64748b",
          700: "#475569",
        },
      },
      fontFamily: {
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      animation: {
        "pulse-slow": "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
