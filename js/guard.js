// js/guard.js
// Guardia de sesión para páginas privadas (BAN-16).
// Se carga como módulo en el <head>, ANTES del script propio de cada página.
import { readSession } from "./utils.js";

if (!readSession()) {
    // Oculta la página mientras se redirige, para que no se vea contenido privado
    document.documentElement.style.visibility = "hidden";
    // replace (en vez de href): "Atrás" no devuelve a la página privada
    window.location.replace("./login.html");
}