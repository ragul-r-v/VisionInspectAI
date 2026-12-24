/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Stripe-like light canvas. Token names stay so existing pages restyle together.
        obsidian: "#F6F7F9",
        sidebar: "#FFFFFF",
        card: "#FFFFFF",
        elevated: "#F3F4F6",
        borderline: "#E6E8EC",
        borderhi: "#D0D5DD",
        ink: "#0A2540",
        subtle: "#425466",
        muted: "#6B7C93",
        cyan: {
          accent: "#0E9F6E",
          bright: "#057A55",
        },
        emerald: {
          ok: "#0E9F6E",
          bright: "#057A55",
        },
        amber: {
          warn: "#B45309",
        },
        coral: {
          alert: "#DC2626",
          bright: "#B91C1C",
        },
        graphite: "#F6F7F9",
        panel: "#FFFFFF",
        gridline: "#E6E8EC",
        signal: "#0E9F6E",
        ok: "#0E9F6E",
        warn: "#B45309",
        danger: "#DC2626",
      },
      fontFamily: {
        display: ["'Inter'", "system-ui", "sans-serif"],
        body: ["'Inter'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      boxShadow: {
        panel: "0 1px 2px rgba(10,37,64,0.04), 0 12px 32px -16px rgba(10,37,64,0.12)",
        glowCyan: "0 10px 24px -10px rgba(14,159,110,0.45)",
        glowOk: "0 8px 20px -8px rgba(14,159,110,0.35)",
      },
      backgroundImage: {
        subtleGrid:
          "linear-gradient(to right, rgba(10,37,64,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(10,37,64,0.045) 1px, transparent 1px)",
        radialGlow:
          "radial-gradient(640px circle at 70% -10%, rgba(14,159,110,0.14), transparent 55%)",
        blueprint:
          "linear-gradient(to right, rgba(10,37,64,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(10,37,64,0.04) 1px, transparent 1px)",
      },
      backgroundSize: {
        grid: "48px 48px",
      },
    },
  },
  plugins: [],
};
