// Funciones compartidas por dashboard.js y accounts.js (M2 y M3)
import { getUserById } from "./api.js";
import { SESSION_KEY, CURRENCY, LOCALE } from "./config.js";
import { clearSession } from "./utils.js";

const DEMO_MODE = false;

// Devuelve el id del usuario autenticado; si no existe sesión, redirige al login.
export function getUserId() {
  const saved = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
  if (saved) {
    try {
      const data = JSON.parse(saved);
      return data.userId ?? data.id ?? data; // sirve si se guardó el usuario completo o solo su id
    } catch {
      clearSession();
    }
  }
  window.location.replace("./login.html");
  return null;
}

export async function verifyActiveUser(userId) {
  const user = await getUserById(userId);
  if (user.status === "blocked" || user.role !== "client") {
    clearSession();
    await window.Swal?.fire({
      icon: "warning",
      title: user.status === "blocked" ? "Usuario bloqueado" : "Acceso no disponible",
      text: user.status === "blocked"
        ? "Tu acceso fue bloqueado por administración. Inicia sesión con otro usuario."
        : "Esta sección está disponible únicamente para clientes.",
      confirmButtonColor: "#da0081"
    });
    window.location.replace("./login.html");
    return null;
  }
  return user;
}

export function formatMoney(value) {
  return Number(value).toLocaleString(LOCALE, {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: 0,
  });
}

export function formatDate(value) {
  const date = window.dayjs?.(value);
  if (date) return date.isValid() ? date.locale("es").format("D/M/YY, h:mm A") : "Fecha no disponible";
  const nativeDate = new Date(value);
  return Number.isNaN(nativeDate.getTime())
    ? "Fecha no disponible"
    : nativeDate.toLocaleString(LOCALE, { dateStyle: "short", timeStyle: "short" });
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
  service_payment: { label: "Pago de servicio", income: false },
};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

// Ordena del más reciente al más antiguo
export function sortByDate(transactions) {
  return transactions.sort((a, b) => {
    const first = window.dayjs?.(b.date).valueOf() ?? new Date(b.date).getTime();
    const second = window.dayjs?.(a.date).valueOf() ?? new Date(a.date).getTime();
    return first - second;
  });
}

export function showError(message) {
  Swal.fire({
    icon: "error",
    title: "Algo salió mal",
    text: message + ". Verifica que JSON Server esté encendido.",
    confirmButtonColor: "#da0081",
  });
}

// Chip de estado con utilidades de Tailwind
export function statusChip(account) {
  const blocked = account.status === "blocked";
  const color = blocked ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700";
  return `<span class="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${color}">${blocked ? "Bloqueada" : "Activa"}</span>`;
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
      <p class="mt-1.5 text-xs text-nequi-muted">${maskNumber(account.number)}</p>
      <p class="mb-1 mt-5 text-xs text-nequi-muted">Saldo disponible</p>
      <p class="m-0 text-2xl font-extrabold tracking-tight text-nequi-purple">${formatMoney(account.balance)}</p>
    </a>`;
}

// Tabla de movimientos: reutiliza el diseño de la tabla del historial
export function transactionsTable(transactions, accounts) {
  if (transactions.length === 0) {
    return `<div class="rounded-xl bg-nequi-page px-4 py-5 text-center text-sm text-nequi-muted">Todavía no hay movimientos.</div>`;
  }

  let rows = "";
  for (const t of transactions) {
    const type = MOVEMENT_TYPES[t.type] ?? { label: t.type, income: false };
    const account = accounts.find((a) => a.id === t.accountId);
    rows += `
      <tr class="border-b border-nequi-border last:border-0">
        <td class="whitespace-nowrap px-2.5 py-3 text-xs text-nequi-muted">${formatDate(t.date)}</td>
        <td class="px-2.5 py-3">
          <span class="block text-xs font-bold text-nequi-ink">${escapeHTML(type.label)}</span>
          <span class="mt-0.5 block max-w-64 truncate text-[11px] text-nequi-muted">${escapeHTML(t.description)}</span>
        </td>
        <td class="whitespace-nowrap px-2.5 py-3 text-xs text-nequi-muted">${account ? maskNumber(account.number) : "—"}</td>
        <td class="px-2.5 py-3"><span class="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${type.income ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}">${type.income ? "Ingreso" : "Egreso"}</span></td>
        <td class="whitespace-nowrap px-2.5 py-3 text-right text-xs font-bold ${type.income ? "text-emerald-700" : "text-red-700"}">
          ${type.income ? "+" : "−"}${formatMoney(t.amount)}
        </td>
      </tr>`;
  }

  return `
    <div class="w-full overflow-x-auto">
      <table class="w-full min-w-[680px] border-collapse text-left">
        <thead class="text-nequi-muted">
          <tr>
            <th class="whitespace-nowrap border-b border-nequi-border px-2.5 py-3 text-[10px] font-bold uppercase tracking-wide">Fecha</th>
            <th class="whitespace-nowrap border-b border-nequi-border px-2.5 py-3 text-[10px] font-bold uppercase tracking-wide">Movimiento</th>
            <th class="whitespace-nowrap border-b border-nequi-border px-2.5 py-3 text-[10px] font-bold uppercase tracking-wide">Cuenta</th>
            <th class="whitespace-nowrap border-b border-nequi-border px-2.5 py-3 text-[10px] font-bold uppercase tracking-wide">Tipo</th>
            <th class="whitespace-nowrap border-b border-nequi-border px-2.5 py-3 text-right text-[10px] font-bold uppercase tracking-wide">Monto</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}
