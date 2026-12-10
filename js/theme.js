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
    button.className = "inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 px-3 text-sm font-semibold text-nequi-lilac transition hover:bg-white/10 hover:text-white";
    button.innerHTML = `<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg><span></span>`;
    const label = button.querySelector("span");

    function syncLabel() {
      const dark = document.documentElement.classList.contains("dark");
      label.textContent = dark ? "Modo claro" : "Modo oscuro";
      button.setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
      button.setAttribute("aria-pressed", String(dark));
    }

    function placeButton() {
      const sidebar = document.querySelector("aside");
      if (sidebar && window.matchMedia("(min-width: 768px)").matches) {
        button.classList.remove("fixed", "right-4", "top-4", "z-20", "bg-nequi-purple", "shadow-lg");
        button.classList.add("mt-8", "w-full", "justify-start");
        sidebar.append(button);
      } else {
        button.classList.remove("mt-8", "w-full", "justify-start");
        button.classList.add("fixed", "right-4", "top-4", "z-20", "bg-nequi-purple", "shadow-lg");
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
    window.matchMedia("(min-width: 768px)").addEventListener("change", placeButton);
  });
})();
