import { getUsers, createUser } from "./api.js"; // todas las peticiones HTTP pasan por api.js
import { calculateAge, saveSession, clearSession } from "./utils.js"; // utilidades compartidas: solo se importan
import { initPinInputs, resetPin, PIN_LENGTH } from "./pin-input.js"; // casillas del PIN

// js/auth.js
// Lógica de autenticación (M1). Se carga en login.html y registro.html.
// El registro crea clientes y el inicio de sesión redirige según el rol guardado en la API.

/* ------------------------------------------------------------------
   1. REGLAS DE VALIDACIÓN
   Cada función recibe el valor del campo y devuelve:
   - "" (texto vacío) si es válido
   - un mensaje de error si no lo es
   Son funciones puras y exportadas para poder reutilizarlas (p. ej. en profile.js).
------------------------------------------------------------------ */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;   // algo@dominio.ext
const DOCUMENT_REGEX = /^\d{6,10}$/;                // solo dígitos, entre 6 y 10
const PHONE_REGEX = /^3\d{9}$/;                     // celular colombiano: 10 dígitos que empiezan por 3
const NAME_REGEX = /^[\p{L}\s'.-]+$/u;              // letras (con tildes), espacios y . ' -
const MAX_AGE = 120;                                // por encima de esto la fecha se considera un error de digitación

export function validateName(value) {
  const name = value.trim();
  if (!name) return "Ingresa tu nombre completo.";
  if (name.length < 3 || !NAME_REGEX.test(name)) return "Usa solo letras y escribe al menos 3 caracteres.";
  return "";
}

export function validateDocument(value) {
  const document = value.trim();
  if (!document) return "Ingresa tu número de documento.";
  if (!DOCUMENT_REGEX.test(document)) return "El documento debe tener entre 6 y 10 números.";
  return "";
}

// calculateAge devuelve -1 si la fecha es inválida o futura (ver utils.js).
// La mayoría de edad NO se valida aquí: se bloquea con un aviso aparte (parte B).
export function validateBirthDate(value) {
  if (!value) return "Selecciona tu fecha de nacimiento.";
  const age = calculateAge(value);
  if (age < 0) return "Ingresa una fecha de nacimiento válida que no sea futura.";
  if (age > MAX_AGE) return "Revisa la fecha de nacimiento: no parece válida.";
  return "";
}

// Regla de negocio: solo se registran personas de 18 años o más.
// calculateAge compara año, mes y día: quien cumple 18 mañana todavía es menor.
export const MIN_AGE = 18;
export const isAdult = (birthDate) => calculateAge(birthDate) >= MIN_AGE;

export function validateEmail(value) {
  const email = value.trim();
  if (!email) return "Ingresa tu correo electrónico.";
  if (!EMAIL_REGEX.test(email)) return "Escribe un correo válido, por ejemplo nombre@correo.com.";
  return "";
}

export function validatePhone(value) {
  const phone = value.trim();
  if (!phone) return "Ingresa tu número de teléfono.";
  if (!PHONE_REGEX.test(phone)) return "El teléfono debe tener 10 números y empezar por 3.";
  return "";
}

// El PIN son exactamente PIN_LENGTH (4) dígitos numéricos. Ya no hay mayúsculas, minúsculas ni símbolos.
// Se usa tanto al crearlo (registro) como al escribirlo (login).
export function validatePin(value) {
  if (!value) return `Ingresa tu PIN de ${PIN_LENGTH} dígitos.`;
  if (value.length !== PIN_LENGTH || /\D/.test(value)) return `El PIN debe tener exactamente ${PIN_LENGTH} números.`;
  return "";
}

// Relaciona el atributo name de cada <input> con su validador
const REGISTER_VALIDATORS = {
  name: validateName,
  document: validateDocument,
  birthDate: validateBirthDate,
  email: validateEmail,
  phone: validatePhone,
  password: validatePin
};

/* ------------------------------------------------------------------
   1.1 DETECCIÓN DE DUPLICADOS
------------------------------------------------------------------ */
// Normaliza el correo (sin espacios y en minúsculas) para comparar y guardar siempre igual.
// El filtro de JSON Server distingue mayúsculas, por eso se guarda en minúsculas.
export const normalizeEmail = (value) => value.trim().toLowerCase();

// Pregunta a JSON Server si ya existe un usuario con ese correo o documento.
// getUsers({ campo: valor }) genera GET /users?campo=valor (filtro exacto).
// Las dos consultas corren en paralelo con Promise.all.
export async function findDuplicates({ email, document }) {
  const [byEmail, byDocument] = await Promise.all([
    getUsers({ email: normalizeEmail(email) }),
    getUsers({ document: document.trim() })
  ]);
  return { email: byEmail.length > 0, document: byDocument.length > 0 };
}

const DUPLICATE_MESSAGES = {
  email: "Este correo ya está registrado. Inicia sesión o usa otro.",
  document: "Este documento ya está registrado."
};

// Arma el objeto que se guarda, siguiendo el contrato de la colección users (README).
// No se envía "id": JSON Server asigna el siguiente id numérico automáticamente.
function buildNewUser(form) {
  return {
    name: form.elements.name.value.trim().replace(/\s+/g, " "), // quita espacios repetidos
    document: form.elements.document.value.trim(),
    birthDate: form.elements.birthDate.value,                   // formato YYYY-MM-DD
    email: normalizeEmail(form.elements.email.value),           // siempre en minúsculas
    phone: form.elements.phone.value.trim(),
    password: form.elements.password.value,                     // prototipo académico: texto plano
    role: "client",                                             // todo registro público es cliente
    status: "active",
    createdAt: new Date().toISOString()
  };
}

/* ------------------------------------------------------------------
   2. UTILIDADES DE INTERFAZ
------------------------------------------------------------------ */
// Fecha local de hoy en formato YYYY-MM-DD (el que usa <input type="date">).
// No se usa toISOString(): devuelve la fecha en UTC y puede salir un día corrida.
function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// Muestra u oculta el error de un campo y marca el input como inválido
export function showFieldError(form, fieldName, message) {
  const input = form.elements[fieldName];
  const errorElement = form.querySelector(`[data-error-for="${fieldName}"]`);

  errorElement.textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
  // Se usa style inline porque la regla .form-field input de styles.css tiene más
  // especificidad que una clase utilitaria de Tailwind y la anularía.
  input.style.borderColor = message ? "var(--danger)" : "";

  // El PIN es un input oculto: sus casillas visibles se pintan igual
  form.querySelectorAll(`[data-pin-for="${fieldName}"]`).forEach((box) => {
    box.style.borderColor = message ? "var(--danger)" : "";
  });
}

// Valida un solo campo con el mapa de validadores del formulario que corresponda.
// Antes dependía de REGISTER_VALIDATORS; ahora sirve para registro y login.
export function validateField(form, validators, fieldName) {
  const message = validators[fieldName](form.elements[fieldName].value);
  showFieldError(form, fieldName, message);
  return message === "";
}

// Enfoca un campo. Si es un PIN (input oculto, que no se puede enfocar), enfoca su primera casilla.
export function focusField(form, fieldName) {
  const input = form.elements[fieldName];
  (input.type === "hidden" ? form.querySelector(`[data-pin-for="${fieldName}"]`) : input).focus();
}

// Valida todos los campos del mapa. Si alguno falla, enfoca el primero con error.
export function validateForm(form, validators) {
  const invalidFields = Object.keys(validators)
    .filter((fieldName) => !validateField(form, validators, fieldName));

  if (invalidFields.length > 0) {
    focusField(form, invalidFields[0]);
    return false;
  }
  return true;
}

// Validación en vivo: al salir de un campo se valida; mientras se corrige, el error se actualiza.
export function bindLiveValidation(form, validators) {
  Object.keys(validators).forEach((fieldName) => {
    const input = form.elements[fieldName];
    input.addEventListener("blur", () => validateField(form, validators, fieldName));
    input.addEventListener("input", () => {
      if (input.getAttribute("aria-invalid") === "true") validateField(form, validators, fieldName);
    });
  });
}

/* ------------------------------------------------------------------
   3. FORMULARIO DE REGISTRO
------------------------------------------------------------------ */
function initRegisterForm(form) {
    initPinInputs(form); // activa las 4 casillas del PIN
    bindLiveValidation(form, REGISTER_VALIDATORS);

    form.elements.birthDate.max = todayISO(); // el calendario ya no deja elegir días futuros

   form.addEventListener("submit", async (event) => {
    event.preventDefault();
      if (!validateForm(form, REGISTER_VALIDATORS)) return;

    // Menor de edad: se avisa y se corta aquí. No se hace NINGUNA petición al servidor,
    // así que no se consulta ni se crea ningún usuario.
    if (!isAdult(form.elements.birthDate.value)) {
      Swal.fire({
        icon: "info",
        title: "Aún no puedes registrarte",
        text: "Para abrir una cuenta debes tener 18 años o más. Acércate a la oficina más cercana y recibe asesoría.",
        confirmButtonText: "Entendido",
        confirmButtonColor: "#da0081" // --brand-pink
      });
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true; // evita doble clic mientras se consulta y se guarda
    let registered = false;       // si se registró, el botón queda bloqueado hasta redirigir

    try {
      const duplicates = await findDuplicates({
        email: form.elements.email.value,
        document: form.elements.document.value
      });
      const duplicatedFields = Object.keys(duplicates).filter((field) => duplicates[field]);

      if (duplicatedFields.length > 0) {
        duplicatedFields.forEach((field) => showFieldError(form, field, DUPLICATE_MESSAGES[field]));
        form.elements[duplicatedFields[0]].focus();
        return; // no se registra; el finally reactiva el botón
      }

      // Todo es válido y no hay duplicados: se guarda en JSON Server (POST /users)
      await createUser(buildNewUser(form));
      registered = true;

      // Se espera a que la persona cierre el aviso antes de cambiar de página
      await Swal.fire({
        icon: "success",
        title: "¡Registro exitoso!",
        text: "Tu cuenta fue creada. Ahora inicia sesión.",
        confirmButtonText: "Ir a iniciar sesión",
        confirmButtonColor: "#da0081" // --brand-pink
      });
      window.location.href = "./login.html";
    } catch (error) {
      // Servidor caído o sin conexión: no se creó nada
      console.error(error);
      Swal.fire({
        icon: "error",
        title: "No pudimos completar el registro",
        text: "Verifica tu conexión e inténtalo de nuevo.",
        confirmButtonColor: "#da0081"
      });
    } finally {
      if (!registered) submitButton.disabled = false; // solo se reactiva si no hubo registro
    }
  });
}

// auth.js se carga también en login.html: solo se inicia si existe el formulario de registro
const registerForm = document.querySelector("#register-form");
if (registerForm) initRegisterForm(registerForm);

/* ------------------------------------------------------------------
   4. FORMULARIO DE INICIO DE SESIÓN
------------------------------------------------------------------ */


// Reutiliza validateEmail y validatePin, las mismas reglas del registro
const LOGIN_VALIDATORS = {
  email: validateEmail,
  password: validatePin
};

// Busca al usuario por correo y compara la contraseña.
// Devuelve el usuario si las credenciales son correctas, o null si no lo son.
export async function authenticate(email, password) {
  const users = await getUsers({ email: normalizeEmail(email) });
  const user = users[0]; // el correo es único: el registro impide duplicados
  // Un solo null para "el correo no existe" y "contraseña incorrecta":
  // así no se revela cuál de los dos datos falló.
  return user && user.password === password ? user : null;
}

function initLoginForm(form) {
  initPinInputs(form); // activa las 4 casillas del PIN
  bindLiveValidation(form, LOGIN_VALIDATORS);

  // Envío automático (como Nequi): al completar el PIN, escrito o pegado, se intenta entrar.
  // requestSubmit() dispara el mismo evento "submit" de abajo, con todas sus validaciones.
  form.addEventListener("pin-complete", () => form.requestSubmit());

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton.disabled) return; // ya hay un intento en curso: evita enviar dos veces

    if (!validateForm(form, LOGIN_VALIDATORS)) return;

    submitButton.disabled = true; // evita doble clic mientras se consulta
    let loggedIn = false;         // si entró, el botón queda bloqueado hasta redirigir

    try {
      const user = await authenticate(form.elements.email.value, form.elements.password.value);

      if (!user) {
        resetPin(form, "password"); // por seguridad se borra el PIN y el cursor vuelve a la primera casilla
        await Swal.fire({
          icon: "error",
          title: "No pudimos iniciar sesión",
          text: "Revisa el correo y el PIN de 4 dígitos e inténtalo de nuevo.",
          confirmButtonColor: "#da0081"
        });
        return; // el finally reactiva el botón
      }

      // Cuenta bloqueada por el administrador (campo status).
      // Se revisa DESPUÉS de validar el PIN: así no se revela si un correo existe.
      if (user.status === "blocked") {
        await Swal.fire({
          icon: "error",
          title: "Usuario bloqueado",
          text: "Comunícate con soporte para recibir ayuda.",
          confirmButtonColor: "#da0081"
        });
        return; // el finally reactiva el botón
      }

      saveSession(user); // guarda { id, name, email, role } en localStorage (nunca el PIN)
      loggedIn = true;
      // El rol decide el destino: el admin va al panel y el cliente, al dashboard.
      // replace (en vez de href) para que "Atrás" no devuelva al login.
      window.location.replace(user.role === "admin" ? "./admin.html" : "./dashboard.html");
    } catch (error) {
      // Servidor caído o sin conexión
      console.error(error);
      Swal.fire({
        icon: "error",
        title: "No pudimos iniciar sesión",
        text: "Verifica tu conexión e inténtalo de nuevo.",
        confirmButtonColor: "#da0081" // --brand-pink
      });
    } finally {
      if (!loggedIn) submitButton.disabled = false;
    }
  });
}

// auth.js se carga en login.html y registro.html: cada formulario se inicia solo si existe
const loginForm = document.querySelector("#login-form");
if (loginForm) initLoginForm(loginForm);

/* ------------------------------------------------------------------
   5. CIERRE DE SESIÓN (BAN-16)
------------------------------------------------------------------ */
// Pide confirmación, borra la sesión y lleva al login.
// Devuelve true si se cerró la sesión y false si la persona canceló.
// Requiere que la página cargue SweetAlert2 (Swal es global).
export async function confirmLogout() {
  const { isConfirmed } = await Swal.fire({
    icon: "question",
    title: "¿Cerrar sesión?",
    text: "Tendrás que iniciar sesión de nuevo para volver a entrar.",
    showCancelButton: true,
    confirmButtonText: "Sí, cerrar sesión",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#da0081", // --brand-pink
    focusCancel: true              // el foco empieza en "Cancelar": evita cerrar sesión sin querer con Enter
  });

  if (!isConfirmed) return false;

  clearSession(); // borra bancaweb-session de localStorage y sessionStorage
  // replace (en vez de href): "Atrás" no vuelve a una página que ya no es accesible
  window.location.replace("./login.html");
  return true;
}
