import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // --- Onterris brand (from Brand Guidelines — Logo Rules) ---------
        // Wordmark navy. Used for primary chrome: nav, buttons, headings.
        navy: {
          DEFAULT: "#252d42",
          950: "#151a27",
          900: "#1b2233",
          800: "#252d42", // brand ink
          700: "#333c56",
          600: "#454f6e",
          500: "#5a6688",
        },
        // The "Pale Blue Dot" — brand accent. Must always stay blue.
        dot: {
          DEFAULT: "#5d9cec",
          700: "#3f7fd4",
          600: "#4a8be0",
          500: "#5d9cec",
          300: "#9cc3f4",
          100: "#e6f0fc",
        },
        // Functional EHS risk signal (Red / Yellow / Green) — safety
        // semantics, intentionally NOT brand colors.
        risk: {
          green: "#16a34a",
          yellow: "#ca8a04",
          orange: "#ea580c",
          red: "#dc2626",
        },
      },
    },
  },
  plugins: [],
};
export default config;
