/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./pages/**/*.html", "./js/**/*.js"],
  theme: {
    extend: {
      colors: {
        nequi: {
          purple: "#200043",
          pink: "#da0081",
          lilac: "#f3eafa",
          coral: "#ff5277",
          page: "rgb(var(--page-rgb) / <alpha-value>)",
          surface: "rgb(var(--surface-rgb) / <alpha-value>)",
          ink: "rgb(var(--ink-rgb) / <alpha-value>)",
          muted: "rgb(var(--muted-rgb) / <alpha-value>)",
          border: "rgb(var(--border-rgb) / <alpha-value>)",
          success: "#16865b",
          danger: "#c23b52"
        }
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"]
      },
      borderRadius: { card: "22px" }
    }
  },
  plugins: []
};
