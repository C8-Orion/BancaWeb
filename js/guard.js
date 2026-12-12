// Guardia de rutas privadas: se carga en el <head> antes del contenido de la vista.
import { readSession } from "./utils.js";

const session = readSession();
const path = window.location.pathname;
const isAdminPage = path.endsWith("/admin.html");
const isPublicPage = path.endsWith("/login.html") || path.endsWith("/registro.html");

if (!isPublicPage) {
  let destination = null;

  if (!session) {
    destination = "./login.html";
  } else if (session.role === "admin" && !isAdminPage) {
    destination = "./admin.html";
  } else if (session.role !== "admin" && isAdminPage) {
    destination = "./dashboard.html";
  }

  if (destination) {
    // Evita mostrar por un instante contenido de una página no autorizada.
    document.documentElement.style.visibility = "hidden";
    window.location.replace(destination);
  }
}
