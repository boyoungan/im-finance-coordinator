/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        im: {
          primary: "#1B4D8E",
          secondary: "#2E86DE",
          accent: "#F5A623",
          light: "#EBF2FA",
          dark: "#0D2B4E",
        },
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};
