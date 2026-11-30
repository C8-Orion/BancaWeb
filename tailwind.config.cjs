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
          coral: "#ff5277"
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
