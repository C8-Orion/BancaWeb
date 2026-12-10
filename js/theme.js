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
    button.innerHTML = '<svg class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l-1.42 1.42m11.3-11.3-1.42-1.42"/></svg><span></span>';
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
      } else {
        button.classList.remove("landing-theme-toggle");
        button.classList.add("theme-toggle-floating");
        document.body.append(button);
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
