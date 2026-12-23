/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Industrial Precision Dark palette
        obsidian: "#090B0F",
        sidebar: "#0D1117",
        card: "#11151D",
        elevated: "#161B26",
        borderline: "#1F2633",
        borderhi: "#2B3547",
        ink: "#F1F5F9",
        subtle: "#94A3B8",
        muted: "#64748B",
        cyan: {
          accent: "#06B6D4",
          bright: "#22D3EE",
        },
        emerald: {
          ok: "#10B981",
          bright: "#34D399",
        },
        amber: {
          warn: "#F59E0B",
        },
        coral: {
          alert: "#EF4444",
          bright: "#F87171",
        },
        // Backwards-compatible semantic aliases
        graphite: "#090B0F",
        panel: "#11151D",
        gridline: "#1F2633",
        signal: "#06B6D4",
        ok: "#10B981",
        warn: "#F59E0B",
        danger: "#EF4444",
      },
      fontFamily: {
        display: ["'Inter'", "'Space Grotesk'", "system-ui", "sans-serif"],
        body: ["'Inter'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "'IBM Plex Mono'", "monospace"],
      },
      boxShadow: {
        panel: "0 1px 0 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.6)",
        glowCyan: "0 0 24px -6px rgba(6,182,212,0.35)",
        glowOk: "0 0 20px -6px rgba(16,185,129,0.35)",
      },
      backgroundImage: {
        subtleGrid:
          "linear-gradient(to right, rgba(31,38,51,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(31,38,51,0.45) 1px, transparent 1px)",
        radialGlow:
          "radial-gradient(600px circle at 50% -10%, rgba(6,182,212,0.14), transparent 55%)",
        blueprint:
          "linear-gradient(to right, rgba(31,38,51,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(31,38,51,0.35) 1px, transparent 1px)",
      },
      backgroundSize: {
        grid: "40px 40px",
      },
    },
  },
  plugins: [],
};
