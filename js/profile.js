// js/profile.js
// Perfil del usuario (M6).
// BAN-16: cierre de sesión. BAN-30: datos personales. BAN-31 (contraseña) llega después.
import { getUserById } from "./api.js";
import { readSession, clearSession } from "./utils.js";
// Se reutilizan el cierre de sesión y las validaciones del registro (no se duplica código)
import {
    confirmLogout, validateName, validateEmail, validatePhone, validateForm, bindLiveValidation
} from "./auth.js";

const profileStatus = document.querySelector("#profile-status");
const profileContent = document.querySelector("#profile-content");
const profileForm = document.querySelector("#profile-form");

// Solo los campos editables. El documento y la fecha de nacimiento son de solo lectura
// y por eso no se validan ni se enviarán nunca al servidor.
const PROFILE_VALIDATORS = {
    name: validateName,
    email: validateEmail,
    phone: validatePhone
};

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

// Validación en vivo: al salir de un campo se valida; mientras se corrige, el error se actualiza
bindLiveValidation(profileForm, PROFILE_VALIDATORS);

profileForm.addEventListener("submit", (event) => {
    event.preventDefault(); // evita la recarga de la página
    if (!validateForm(profileForm, PROFILE_VALIDATORS)) return; // hay errores: no se continúa

    // TEMPORAL: en el commit 5 aquí se comprueba el correo y se actualiza en JSON Server.
    console.info("[perfil] cambios válidos");
});

loadProfile();  // carga los datos del usuario al abrir la página
