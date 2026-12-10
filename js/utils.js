import { CURRENCY, LOCALE, SESSION_KEY } from "./config.js";

export function formatMoney(value) {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency", currency: CURRENCY, maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

export function formatDate(value, options = { dateStyle: "medium", timeStyle: "short" }) {
  return new Intl.DateTimeFormat(LOCALE, options).format(new Date(value));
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
  const birth = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(birth.getTime()) || birth > today) return -1;
  let age = today.getFullYear() - birth.getFullYear();
  const birthdayHasPassed = today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate());
  if (!birthdayHasPassed) age -= 1;
  return age;
}

export function isValidAmount(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0;
}
