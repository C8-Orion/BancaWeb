import { CURRENCY, LOCALE, SESSION_KEY } from "./config.js";

export function formatMoney(value) {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency", currency: CURRENCY, maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

export function formatDate(value, options = { dateStyle: "medium", timeStyle: "short" }) {
  const date = window.dayjs?.(value);
  if (!date) {
    const nativeDate = new Date(value);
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

export function isValidAmount(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0;
}
