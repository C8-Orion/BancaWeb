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
          page: "#f7f4f8",
          surface: "#ffffff",
          ink: "#241b2e",
          muted: "#766d7e",
          border: "#e9e3ec",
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
