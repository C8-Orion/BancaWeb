// Control compartido de modo claro/oscuro y ubicación responsive del botón.
(function () {
  const STORAGE_KEY = "bancaweb-theme";

  try {
    document.documentElement.classList.toggle("dark", localStorage.getItem(STORAGE_KEY) === "dark");
  } catch (error) {
    console.warn("No se pudo recuperar la preferencia de tema:", error);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "theme-toggle";
    const iconSprite = location.pathname.includes("/pages/") ? "../assets/lucide.svg" : "./assets/lucide.svg";
    button.innerHTML = `<svg class="theme-icon" aria-hidden="true"><use href="${iconSprite}#sun"></use></svg><span></span>`;
    const label = button.querySelector("span");
    const sidebar = document.querySelector(".app-sidebar");
    const brand = sidebar && sidebar.querySelector(".sidebar-brand");
    const landingHeader = document.querySelector(".landing-header");
    const mobile = window.matchMedia("(max-width: 767px)");

    function syncLabel() {
      const dark = document.documentElement.classList.contains("dark");
      label.textContent = dark ? "Modo claro" : "Modo oscuro";
      button.setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
      button.setAttribute("aria-pressed", String(dark));
    }

    function placeButton() {
      if (landingHeader) {
        button.classList.remove("theme-toggle-floating");
        button.classList.add("landing-theme-toggle");
        landingHeader.append(button);
      } else if (sidebar && brand && !mobile.matches) {
        button.classList.remove("landing-theme-toggle");
        button.classList.remove("theme-toggle-floating");
        brand.insertAdjacentElement("afterend", button);
      } else if (sidebar) {
        button.classList.remove("landing-theme-toggle");
        button.classList.remove("theme-toggle-floating");
        button.classList.add("theme-toggle-page");
        const main = document.querySelector("main");
        if (main) main.prepend(button);
      } else {
        button.classList.remove("landing-theme-toggle", "theme-toggle-floating");
        button.classList.add("theme-toggle-page");
        const main = document.querySelector("main");
        if (main) main.prepend(button);
      }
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
    placeButton();
    mobile.addEventListener("change", placeButton);
  });
})();
