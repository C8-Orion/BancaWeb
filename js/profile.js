// js/profile.js
// Perfil del usuario (M6).
// BAN-16: cierre de sesión. BAN-30: datos personales. BAN-31 (contraseña) llega después.
import { getUserById } from "./api.js";
import { readSession, clearSession } from "./utils.js";
import { confirmLogout } from "./auth.js"; // pide confirmación, borra la sesión y redirige al login

const profileStatus = document.querySelector("#profile-status");
const profileContent = document.querySelector("#profile-content");
const profileForm = document.querySelector("#profile-form");

// Cierre de sesión ("?." evita un error si el botón no existe)
document.querySelector("#logout-button")?.addEventListener("click", confirmLogout);

// Copia los datos del usuario a los campos del formulario
function fillProfileForm(user) {
    profileForm.elements.name.value = user.name;
    profileForm.elements.document.value = user.document;   // solo lectura
    profileForm.elements.birthDate.value = user.birthDate; // solo lectura
    profileForm.elements.email.value = user.email;
    profileForm.elements.phone.value = user.phone;
}

async function loadProfile() {
    // El id SIEMPRE sale de la sesión: así cada persona solo consulta su propia información.
    const session = readSession();
    if (!session?.id) {
        window.location.replace("./login.html"); // refuerzo de guard.js
        return;
    }

    try {
        const user = await getUserById(session.id);

        // Si el administrador bloqueó la cuenta mientras había sesión, se cierra
        if (user.status === "blocked") {
            clearSession();
            window.location.replace("./login.html");
            return;
        }

        fillProfileForm(user);
        profileStatus.hidden = true;   // oculta "Cargando tus datos…"
        profileContent.hidden = false; // muestra la tarjeta
    } catch (error) {
        // Servidor caído, sin conexión o usuario inexistente
        console.error(error);
        profileStatus.textContent = "No pudimos cargar tus datos. Verifica tu conexión e inténtalo de nuevo.";
    }
}

// TEMPORAL: evita que el navegador recargue la página al enviar.
// El guardado real llega en el commit 5 de BAN-30.
profileForm.addEventListener("submit", (event) => event.preventDefault());

loadProfile();