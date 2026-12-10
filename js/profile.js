import { getUserById, updateUser, getUsers } from "./api.js";
import { readSession, requireSession } from "./utils.js";

// js/profile.js
// Perfil del usuario (M6). Este commit solo conecta el cierre de sesión (BAN-16);
// los datos personales y el cambio de contraseña llegan en BAN-30 y BAN-31.
import { confirmLogout } from "./auth.js"; // pide confirmación, borra la sesión y redirige al login

// "?." evita un error si el botón no existe en la página
document.querySelector("#logout-button")?.addEventListener("click", confirmLogout);