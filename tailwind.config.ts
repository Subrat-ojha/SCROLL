import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#fdfaf4",
          100: "#f9f3e7",
          200: "#f2e9d8",
          300: "#e8dcc6",
          400: "#d9c8ab",
        },
        ink: {
          DEFAULT: "#241f18",
          soft: "#4e463a",
          faint: "#857a69",
        },
        clay: {
          DEFAULT: "#b4552d",
          soft: "#d98e67",
          wash: "#f3ddd1",
        },
        olive: {
          DEFAULT: "#59653f",
          soft: "#8c986f",
          wash: "#e6e8d8",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "ui-serif", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
        odia: ["var(--font-odia)", "Noto Serif Oriya", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 1px rgba(36,31,24,.04), 0 18px 50px -30px rgba(36,31,24,.35)",
      },
      maxWidth: {
        feed: "42rem",
      },
    },
  },
  plugins: [],
};

export default config;
