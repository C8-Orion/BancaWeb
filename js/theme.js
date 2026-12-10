(function () {
  const STORAGE_KEY = "bancaweb-theme";

  try {
    document.documentElement.classList.toggle("dark", localStorage.getItem(STORAGE_KEY) === "dark");
  } catch (error) {
    console.warn("No se pudo recuperar la preferencia de tema:", error);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("#theme-toggle");
    if (!button) return;

    const label = button.querySelector("span");

    function syncLabel() {
      const dark = document.documentElement.classList.contains("dark");
      label.textContent = dark ? "Modo claro" : "Modo oscuro";
      button.setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
      button.setAttribute("aria-pressed", String(dark));
    }

    button.addEventListener("click", () => {
      const dark = document.documentElement.classList.toggle("dark");
      try {
        localStorage.setItem(STORAGE_KEY, dark ? "dark" : "light");
      } catch (error) {
        console.warn("No se pudo guardar la preferencia de tema:", error);
      }
      syncLabel();
    });

    syncLabel();
  });
})();
