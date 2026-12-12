import { CURRENCY, LOCALE, SESSION_KEY } from "./config.js";

// Convierte un valor numérico a pesos colombianos, sin centavos.
export function formatMoney(value) {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency", currency: CURRENCY, maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

// Usa el mismo formato de fecha en todas las pantallas y tolera datos inválidos.
export function formatDate(value, options = { dateStyle: "medium", timeStyle: "short" }) {
  const date = window.dayjs?.(value);
  if (!date) {
    // Las fechas ISO sin hora representan un día local; el mediodía evita cambios de día por zona horaria.
    const localValue = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? `${value}T12:00:00` : value;
    const nativeDate = new Date(localValue);
    return Number.isNaN(nativeDate.getTime())
      ? "Fecha no disponible"
      : new Intl.DateTimeFormat(LOCALE, options).format(nativeDate);
  }
  if (!date.isValid()) return "Fecha no disponible";

  const datePattern = {
    full: "dddd, D [de] MMMM [de] YYYY",
    long: "D [de] MMMM [de] YYYY",
    medium: "D MMM YYYY",
    short: "D/M/YY"
  }[options.dateStyle || "medium"];
  const timePattern = {
    full: "h:mm:ss A",
    long: "h:mm:ss A",
    medium: "h:mm:ss A",
    short: "h:mm A"
  }[options.timeStyle || ""];
  const pattern = [datePattern, timePattern].filter(Boolean).join(", ");
  return date.locale("es").format(pattern);
}

// Agrega puntos de miles a un número entero para mostrarlo en los campos de dinero.
export function formatThousands(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits ? new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 }).format(Number(digits)) : "";
}

// Quita los puntos de presentación antes de guardar o calcular el valor.
export function parseMoneyInput(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

// Formatea mientras se escribe sin mover el cursor a una posición inesperada.
export function bindThousandsInput(input, maxDigits = 12) {
  if (!input) return;

  const formatInput = () => {
    const rawValue = input.value;
    const caret = input.selectionStart ?? rawValue.length;
    const digitsBeforeCaret = rawValue.slice(0, caret).replace(/\D/g, "").length;
    const rawDigits = rawValue.replace(/\D/g, "");
    const digits = rawDigits.slice(0, maxDigits);
    const formatted = formatThousands(digits);

    input.value = formatted;
    input.setCustomValidity(rawDigits.length > maxDigits ? "El valor supera el máximo permitido." : "");

    let nextCaret = 0;
    let countedDigits = 0;
    while (nextCaret < formatted.length && countedDigits < digitsBeforeCaret) {
      if (/\d/.test(formatted[nextCaret])) countedDigits += 1;
      nextCaret += 1;
    }
    input.setSelectionRange(nextCaret, nextCaret);
  };

  input.addEventListener("input", formatInput);
  input.addEventListener("blur", () => input.setCustomValidity(""));
  formatInput();
}

// Sesión: solo se conserva el identificador y la información mínima para navegar.
export function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function saveSession(user) {
  const { id, name, email, role } = user;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ id, name, email, role }));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export function requireSession() {
  const session = readSession();
  if (!session && !location.pathname.endsWith("login.html") && !location.pathname.endsWith("registro.html")) {
    location.href = location.pathname.includes("/pages/") ? "./login.html" : "./pages/login.html";
  }
  return session;
}

// Calcula la edad real comparando día y mes; devuelve -1 si la fecha no es válida.
export function calculateAge(birthDate, today = new Date()) {
  const birth = window.dayjs?.(birthDate);
  const reference = window.dayjs?.(today);
  if (birth && reference) {
    if (!birth.isValid() || !reference.isValid() || birth.isAfter(reference, "day")) return -1;
    return reference.diff(birth, "year");
  }
  const nativeBirth = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(nativeBirth.getTime()) || nativeBirth > today) return -1;
  let age = today.getFullYear() - nativeBirth.getFullYear();
  const birthdayHasPassed = today.getMonth() > nativeBirth.getMonth() ||
    (today.getMonth() === nativeBirth.getMonth() && today.getDate() >= nativeBirth.getDate());
  return birthdayHasPassed ? age : age - 1;
}

// Rechaza cantidades vacías, infinitas, cero o negativas antes de una operación.
export function isValidAmount(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0;
}
