import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // EHS risk signal palette (Red / Yellow / Green) used consistently
        // for severity and status chips across the app.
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
