// js/auth.js
// Lógica de autenticación (M1). Se carga en login.html y registro.html.
// Commit actual: solo validaciones del registro. Duplicados y guardado llegan en los siguientes commits.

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

// Aquí solo exigimos que haya una fecha. La fecha futura y la mayoría de edad se validan en BAN-14.
export function validateBirthDate(value) {
  if (!value) return "Selecciona tu fecha de nacimiento.";
  return "";
}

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

// La contraseña NO se recorta con trim(): los espacios cuentan como caracteres.
export function validatePassword(value) {
  if (!value) return "Crea una contraseña.";
  if (value.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) {
    return "Incluye una mayúscula, una minúscula y un número.";
  }
  return "";
}

// Relaciona el atributo name de cada <input> con su validador
const REGISTER_VALIDATORS = {
  name: validateName,
  document: validateDocument,
  birthDate: validateBirthDate,
  email: validateEmail,
  phone: validatePhone,
  password: validatePassword
};

/* ------------------------------------------------------------------
   2. UTILIDADES DE INTERFAZ
------------------------------------------------------------------ */
// Muestra u oculta el error de un campo y marca el input como inválido
function showFieldError(form, fieldName, message) {
  const input = form.elements[fieldName];
  const errorElement = form.querySelector(`[data-error-for="${fieldName}"]`);

  errorElement.textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
  // Se usa style inline porque la regla .form-field input de styles.css tiene más
  // especificidad que una clase utilitaria de Tailwind y la anularía.
  input.style.borderColor = message ? "var(--danger)" : "";
}

// Valida un solo campo y pinta su error. Devuelve true si es válido.
function validateField(form, fieldName) {
  const message = REGISTER_VALIDATORS[fieldName](form.elements[fieldName].value);
  showFieldError(form, fieldName, message);
  return message === "";
}

// Valida todos los campos. Si alguno falla, enfoca el primero con error.
function validateRegisterForm(form) {
  const invalidFields = Object.keys(REGISTER_VALIDATORS)
    .filter((fieldName) => !validateField(form, fieldName));

  if (invalidFields.length > 0) {
    form.elements[invalidFields[0]].focus();
    return false;
  }
  return true;
}

/* ------------------------------------------------------------------
   3. FORMULARIO DE REGISTRO
------------------------------------------------------------------ */
function initRegisterForm(form) {
  Object.keys(REGISTER_VALIDATORS).forEach((fieldName) => {
    const input = form.elements[fieldName];
    // Al salir del campo se valida; al escribir, se quita el error mientras se corrige
    input.addEventListener("blur", () => validateField(form, fieldName));
    input.addEventListener("input", () => {
      if (input.getAttribute("aria-invalid") === "true") validateField(form, fieldName);
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault(); // evita que el navegador recargue la página con los datos en la URL

    if (!validateRegisterForm(form)) return; // hay errores: no se continúa

    // TEMPORAL: en los commits siguientes aquí se revisan duplicados y se guarda el usuario.
    console.info("[registro] formulario válido");
  });
}

// auth.js se carga también en login.html: solo se inicia si existe el formulario de registro
const registerForm = document.querySelector("#register-form");
if (registerForm) initRegisterForm(registerForm);