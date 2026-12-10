// Funciones compartidas por dashboard.js y accounts.js (M2 y M3)
import { SESSION_KEY, CURRENCY, LOCALE } from "./config.js";

const DEMO_MODE = true; // sin sesión usa al usuario 1. Ponlo en false cuando el login esté integrado

// Devuelve el id del usuario que inició sesión
export function getUserId() {
  const saved = sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
  if (saved) {
    const data = JSON.parse(saved);
    return data.userId ?? data.id ?? data; // sirve si se guardó el usuario completo o solo su id
  }
  if (DEMO_MODE) return 1;
  window.location.replace("./login.html");
}

export function formatMoney(value) {
  return Number(value).toLocaleString(LOCALE, {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: 0,
  });
}

export function formatDate(value) {
  return new Date(value).toLocaleString(LOCALE, { dateStyle: "short", timeStyle: "short" });
}

// 4001234567 -> ••4567
export function maskNumber(number) {
  return "••" + String(number).slice(-4);
}

// Traducen los valores de la base de datos a texto para el usuario
export const ACCOUNT_TYPES = { savings: "Ahorros", checking: "Corriente" };

const MOVEMENT_TYPES = {
  deposit: { label: "Depósito", income: true },
  withdrawal: { label: "Retiro", income: false },
  transfer_in: { label: "Transferencia recibida", income: true },
  transfer_out: { label: "Transferencia enviada", income: false },
};

// Ordena del más reciente al más antiguo
export function sortByDate(transactions) {
  return transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
}

export function showError(message) {
  Swal.fire({
    icon: "error",
    title: "Algo salió mal",
    text: message + ". Verifica que JSON Server esté encendido.",
    confirmButtonColor: "#da0081",
  });
}

// Chip de estado: usa las clases .type-chip .income / .expense de styles.css
export function statusChip(account) {
  const blocked = account.status === "blocked";
  return `<span class="type-chip ${blocked ? "expense" : "income"}">${blocked ? "Bloqueada" : "Activa"}</span>`;
}

// Tarjeta de una cuenta (se usa con accounts.map(accountCard))
export function accountCard(account) {
  return `
    <a href="./accounts.html#${account.id}"
       class="group block rounded-card border border-nequi-border bg-nequi-surface p-5 text-nequi-ink no-underline shadow-sm transition duration-200 hover:-translate-y-1 hover:border-nequi-pink hover:shadow-lg animate__animated animate__fadeInUp">
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm font-extrabold text-nequi-purple">Cuenta ${ACCOUNT_TYPES[account.type]}</span>
        ${statusChip(account)}
      </div>
      <p class="account-number mt-1.5 text-xs">${maskNumber(account.number)}</p>
      <p class="mb-1 mt-5 text-xs text-nequi-muted">Saldo disponible</p>
      <p class="m-0 text-2xl font-extrabold tracking-tight text-nequi-purple">${formatMoney(account.balance)}</p>
    </a>`;
}

// Tabla de movimientos: reutiliza el diseño de la tabla del historial
export function transactionsTable(transactions, accounts) {
  if (transactions.length === 0) {
    return `<div class="history-feedback">Todavía no hay movimientos.</div>`;
  }

  let rows = "";
  for (const t of transactions) {
    const type = MOVEMENT_TYPES[t.type] ?? { label: t.type, income: false };
    const account = accounts.find((a) => a.id === t.accountId);
    rows += `
      <tr>
        <td>${formatDate(t.date)}</td>
        <td class="movement-cell">
          <span class="movement-title">${type.label}</span>
          <span class="movement-description">${t.description ?? ""}</span>
        </td>
        <td class="account-number">${account ? maskNumber(account.number) : "—"}</td>
        <td><span class="type-chip ${type.income ? "income" : "expense"}">${type.income ? "Ingreso" : "Egreso"}</span></td>
        <td class="amount-column ${type.income ? "amount-in" : "amount-out"}">
          ${type.income ? "+" : "−"}${formatMoney(t.amount)}
        </td>
      </tr>`;
  }

  return `
    <div class="table-scroll">
      <table class="history-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Movimiento</th>
            <th>Cuenta</th>
            <th>Tipo</th>
            <th class="amount-column">Monto</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}
