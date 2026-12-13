// M6 — Consulta y edición de datos personales, y cambio del PIN de acceso.
import { getUserById, getUsers, updateUser } from "./api.js";
import { verifyActiveUser } from "./account-helpers.js";
import { readSession, saveSession } from "./utils.js";
import { notifySuccess } from "./notifications.js";
// Se reutilizan el cierre de sesión y las validaciones del registro (no se duplica código)
import {
  confirmLogout, validateName, validateEmail, validatePhone, validateBirthDate, isAdult, validatePin,
  validateForm, bindLiveValidation, showFieldError, focusField, normalizeEmail
} from "./auth.js";
import { initPinInputs, resetPin, PIN_LENGTH } from "./pin-input.js"; // casillas del PIN

const profileStatus = document.querySelector("#profile-status");
const profileContent = document.querySelector("#profile-content");
const profileForm = document.querySelector("#profile-form");

// Usuario tal como está en JSON Server. Sirve para comparar qué cambió y para saber a quién actualizar.
let currentUser = null;

// Solo los campos editables. El documento y la fecha de nacimiento son de solo lectura
// y por eso no se validan ni se enviarán nunca al servidor.
const PROFILE_VALIDATORS = {
    name: validateName,
    birthDate: (value) => validateBirthDate(value) || (isAdult(value) ? "" : "Debes tener al menos 18 años para mantener una cuenta."),
    email: validateEmail,
    phone: validatePhone
};

// Cierre de sesión ("?." evita un error si el botón no existe)
document.querySelector("#logout-button")?.addEventListener("click", confirmLogout);

// Copia los datos del usuario a los campos del formulario
function fillProfileForm(user) {
    profileForm.elements.name.value = user.name;
    profileForm.elements.document.value = user.document;   // solo lectura
    profileForm.elements.birthDate.value = user.birthDate;
    profileForm.elements.email.value = user.email;
    profileForm.elements.phone.value = user.phone;
}

// Obtiene el perfil desde la API para no depender de datos de formulario o sesión antiguos.
async function loadProfile() {
    // El id SIEMPRE sale de la sesión: así cada persona solo consulta su propia información.
    const session = readSession();
    if (!session?.id) {
        window.location.replace("./login.html"); // refuerzo de guard.js
        return;
    }

    try {
        const user = await verifyActiveUser(session.id);
        if (!user) return;

        currentUser = user; // se guarda para detectar cambios y para el PATCH (el id sale de la sesión, no del formulario)

        fillProfileForm(user);
        profileStatus.hidden = true;   // oculta "Cargando tus datos…"
        profileContent.hidden = false; // muestra la tarjeta
    } catch (error) {
        // Servidor caído, sin conexión o usuario inexistente
        console.error(error);
        profileStatus.textContent = "No pudimos cargar tus datos. Verifica tu conexión e inténtalo de nuevo.";
    }
}

// Devuelve SOLO los campos editables que cambiaron respecto al usuario cargado.
// El documento no está aquí a propósito: es de solo lectura y nunca se envía al servidor.
function getChanges() {
    const fields = profileForm.elements;
    const candidate = {
        name: fields.name.value.trim().replace(/\s+/g, " "), // quita espacios repetidos
        birthDate: fields.birthDate.value,
        email: normalizeEmail(fields.email.value),           // siempre en minúsculas
        phone: fields.phone.value.trim()
    };

    return Object.fromEntries(
        Object.entries(candidate).filter(([field, value]) => value !== currentUser[field])
    );
}

// Validación en vivo: al salir de un campo se valida; mientras se corrige, el error se actualiza
bindLiveValidation(profileForm, PROFILE_VALIDATORS);
profileForm.elements.birthDate.max = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

profileForm.addEventListener("submit", async (event) => {
    event.preventDefault(); // evita la recarga de la página
    if (!currentUser) return; // los datos aún no se han cargado
    if (!validateForm(profileForm, PROFILE_VALIDATORS)) return; // hay errores: no se continúa

    // Si nada cambió, se avisa y no se hace ninguna petición
    const changes = getChanges();
    if (Object.keys(changes).length === 0) {
        Swal.fire({
            icon: "info",
            title: "No hay cambios",
            text: "Modifica tu nombre, correo o teléfono para guardar.",
            confirmButtonColor: "#da0081" // --brand-pink
        });
        return;
    }

    const submitButton = profileForm.querySelector('button[type="submit"]');
    submitButton.disabled = true; // evita doble clic mientras se guarda

    try {
        if (!await verifyActiveUser(currentUser.id)) return;

        // El correo nuevo no puede pertenecer a OTRO usuario. Se ignora al propio
        // comparando ids como texto, porque JSON Server puede devolverlos como número o como texto.
        if (changes.email) {
            const sameEmail = await getUsers({ email: changes.email });
            const takenByOther = sameEmail.some((user) => String(user.id) !== String(currentUser.id));

            if (takenByOther) {
                showFieldError(profileForm, "email", "Este correo ya está registrado por otro usuario.");
                profileForm.elements.email.focus();
                return; // el finally reactiva el botón
            }
        }

        // PATCH solo con los campos que cambiaron (nunca el documento)
        const updated = await updateUser(currentUser.id, changes);
        currentUser = updated;
        saveSession(updated);      // actualiza nombre y correo en la sesión guardada
        fillProfileForm(updated);  // muestra los valores ya normalizados

        notifySuccess("Tus datos se guardaron correctamente.");
    } catch (error) {
        // Servidor caído o sin conexión: no se guardó nada
        console.error(error);
        Swal.fire({
            icon: "error",
            title: "No pudimos guardar los cambios",
            text: "Verifica tu conexión e inténtalo de nuevo.",
            confirmButtonColor: "#da0081"
        });
    } finally {
        submitButton.disabled = false;
    }
});

/* ------------------------------------------------------------------
   CAMBIO DE PIN (BAN-31)
------------------------------------------------------------------ */
const pinForm = document.querySelector("#pin-form");

// Los tres campos son PIN de 4 dígitos (el formato lo valida validatePin, el mismo del registro)
const PIN_VALIDATORS = {
  currentPin: validatePin,
  newPin: validatePin,
  confirmPin: validatePin
};

initPinInputs(pinForm);                    // activa las casillas
bindLiveValidation(pinForm, PIN_VALIDATORS); // el error se corrige en vivo al escribir

// Al completar un PIN, el cursor pasa solo al siguiente grupo que siga incompleto
pinForm.addEventListener("pin-complete", (event) => {
  const groups = [...pinForm.querySelectorAll("[data-pin-group]")];
  const next = groups[groups.indexOf(event.target) + 1];
  if (next && next.querySelector('input[type="hidden"]').value.length < PIN_LENGTH) {
    next.querySelector("[data-pin-digit]").focus();
  }
});

// Reglas que comparan campos entre sí (las de formato ya pasaron). Devuelve true si todo está bien.
function validatePinRules() {
  const { currentPin, newPin, confirmPin } = pinForm.elements;

  if (newPin.value === currentPin.value) {
    showFieldError(pinForm, "newPin", "El nuevo PIN debe ser distinto del actual.");
    focusField(pinForm, "newPin");
    return false;
  }
  if (confirmPin.value !== newPin.value) {
    showFieldError(pinForm, "confirmPin", "La confirmación no coincide con el nuevo PIN.");
    focusField(pinForm, "confirmPin");
    return false;
  }
  return true;
}

pinForm.addEventListener("submit", async (event) => {
  event.preventDefault(); // evita la recarga de la página
  if (!validateForm(pinForm, PIN_VALIDATORS)) return; // formato incorrecto o campos vacíos
  if (!validatePinRules()) return;                    // nuevo igual al actual o confirmación distinta

  // El id sale SIEMPRE de la sesión: solo se puede cambiar el PIN propio
  const session = readSession();
  if (!session?.id) {
    window.location.replace("./login.html");
    return;
  }

  const submitButton = pinForm.querySelector('button[type="submit"]');
  submitButton.disabled = true; // evita doble clic mientras se guarda

  try {
    if (!await verifyActiveUser(session.id)) return;

    // Se lee el usuario fresco del servidor: se compara con el PIN actual real,
    // no con una copia vieja (por ejemplo, si el PIN cambió desde otra pestaña).
    const user = await getUserById(session.id);

    if (user.password !== pinForm.elements.currentPin.value) {
      showFieldError(pinForm, "currentPin", "El PIN actual no es correcto.");
      resetPin(pinForm, "currentPin"); // vacía solo ese grupo y vuelve a su primera casilla
      return; // el finally reactiva el botón
    }

    // PATCH solo con el PIN nuevo (nada más viaja al servidor)
    await updateUser(user.id, { password: pinForm.elements.newPin.value });

    // Se limpian los tres grupos. El orden deja el cursor en el PIN actual.
    ["confirmPin", "newPin", "currentPin"].forEach((name) => {
      showFieldError(pinForm, name, "");
      resetPin(pinForm, name);
    });

    Swal.fire({
      icon: "success",
      title: "¡PIN actualizado!",
      text: "Desde ahora usa tu nuevo PIN para iniciar sesión.",
      confirmButtonColor: "#da0081" // --brand-pink
    });
  } catch (error) {
    // Servidor caído o sin conexión: no se cambió nada
    console.error(error);
    Swal.fire({
      icon: "error",
      title: "No pudimos cambiar tu PIN",
      text: "Verifica tu conexión e inténtalo de nuevo.",
      confirmButtonColor: "#da0081"
    });
  } finally {
    submitButton.disabled = false;
  }
});

loadProfile();  // carga los datos del usuario al abrir la página
