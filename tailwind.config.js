/** @type {import('tailwindcss').Config} */
// Only Tailwind's base reset (preflight) is used; the design lives in src/index.css.
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: { black: "#000", white: "#fff" },
      fontFamily: { sans: ["Bricolage Grotesque", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
