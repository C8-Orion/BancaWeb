import { getAccountsByUser, getTransactionsByUser } from "./api.js";
import { formatDate, formatMoney, readSession } from "./utils.js";

const PAGE_SIZE = 10;
const TYPE_LABELS = {
  deposit: "Depósito",
  withdrawal: "Retiro",
  transfer_in: "Transferencia recibida",
  transfer_out: "Transferencia enviada",
  service_payment: "Pago de servicio",
  other: "Movimiento"
};

// Acceso temporal para revisar el historial mientras se desarrolla el login.
// Si hay una sesión real, se usa esa; de lo contrario, se carga el usuario demo.
const DEMO_USER = { id: 1, name: "Laura Gómez", email: "laura@demo.com" };
const session = readSession() || DEMO_USER;
const form = document.querySelector("#history-filters");
const accountFilter = document.querySelector("#account-filter");
const typeFilter = document.querySelector("#type-filter");
const fromFilter = document.querySelector("#date-from");
const toFilter = document.querySelector("#date-to");
const rowsElement = document.querySelector("#history-rows");
const feedbackElement = document.querySelector("#history-feedback");
const tableWrap = document.querySelector("#history-table-wrap");
const countElement = document.querySelector("#result-count");
const pageSummary = document.querySelector("#page-summary");
const previousButton = document.querySelector("#previous-page");
const nextButton = document.querySelector("#next-page");
const clearButton = document.querySelector("#clear-filters");
const exportButton = document.querySelector("#export-csv");

let accounts = [];
let transactions = [];
let filteredTransactions = [];
let currentPage = 1;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function normalizedType(transaction) {
  const type = String(transaction.type || "").toLowerCase();
  if (["transfer_in", "transfer_out", "service_payment"].includes(type)) return type;

  // Compatibilidad con movimientos semilla que describen transferencias
  // como depósitos/retiros mientras el módulo de operaciones adopta el contrato.
  const description = String(transaction.description || "").toLowerCase();
  if (type === "deposit" && /transferencia\s+(recibida|de|desde)/i.test(description)) return "transfer_in";
  if (type === "withdrawal" && /transferencia\s+(a|enviada|realizada)/i.test(description)) return "transfer_out";
  if (type === "deposit" || type === "withdrawal") return type;
  return "other";
}

function accountForTransaction(transaction) {
  return accounts.find((account) => String(account.id) === String(transaction.accountId));
}

function accountLabel(account) {
  const kind = account.type === "checking" ? "Corriente" : "Ahorros";
  return `${kind} · ••${String(account.number).slice(-4)}`;
}

function populateAccountFilter() {
  const options = accounts.map((account) =>
    `<option value="${escapeHTML(account.id)}">${escapeHTML(accountLabel(account))}</option>`
  ).join("");
  accountFilter.insertAdjacentHTML("beforeend", options);
  accountFilter.disabled = accounts.length === 0;
}

function showFeedback(message, { error = false } = {}) {
  feedbackElement.textContent = message;
  feedbackElement.className = error
    ? "rounded-xl bg-red-50 px-4 py-5 text-center text-sm text-red-700"
    : "rounded-xl bg-nequi-page px-4 py-5 text-center text-sm text-nequi-muted";
  feedbackElement.hidden = false;
}

function clearFeedback() {
  feedbackElement.hidden = true;
  feedbackElement.textContent = "";
}

function transactionMatchesFilters(transaction) {
  const selectedAccount = accountFilter.value;
  const selectedType = typeFilter.value;
  const fromValue = fromFilter.value;
  const toValue = toFilter.value;
  const transactionDate = new Date(transaction.date);

  if (selectedAccount && String(transaction.accountId) !== selectedAccount) return false;
  if (selectedType && normalizedType(transaction) !== selectedType) return false;
  if (fromValue && transactionDate < new Date(`${fromValue}T00:00:00`)) return false;
  if (toValue && transactionDate > new Date(`${toValue}T23:59:59.999`)) return false;
  return true;
}

function renderRow(transaction) {
  const type = normalizedType(transaction);
  const account = accountForTransaction(transaction);
  const isIncome = type === "deposit" || type === "transfer_in";
  const sign = isIncome ? "+" : "−";
  const typeClasses = isIncome
    ? "bg-emerald-50 text-emerald-700"
    : "bg-red-50 text-red-700";
  const label = TYPE_LABELS[type] || TYPE_LABELS.other;
  const description = transaction.description || label;
  const date = Number.isNaN(new Date(transaction.date).getTime())
    ? "Fecha no disponible"
    : formatDate(transaction.date, { dateStyle: "medium", timeStyle: "short" });
  const number = account?.number ? `••${String(account.number).slice(-4)}` : "Cuenta";

  return `<tr class="border-b border-nequi-border last:border-0">
    <td class="whitespace-nowrap px-2.5 py-3 text-xs text-nequi-muted">${escapeHTML(date)}</td>
    <td class="px-2.5 py-3"><span class="block text-xs font-bold text-nequi-ink">${escapeHTML(label)}</span><span class="mt-0.5 block max-w-64 truncate text-[11px] text-nequi-muted" title="${escapeHTML(description)}">${escapeHTML(description)}</span></td>
    <td class="whitespace-nowrap px-2.5 py-3 text-xs text-nequi-muted">${escapeHTML(number)}</td>
    <td class="px-2.5 py-3"><span class="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${typeClasses}">${escapeHTML(label)}</span></td>
    <td class="whitespace-nowrap px-2.5 py-3 text-right text-xs font-bold ${isIncome ? "text-emerald-700" : "text-red-700"}">${sign}${escapeHTML(formatMoney(transaction.amount))}</td>
  </tr>`;
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function exportFilteredTransactions() {
  const headers = ["Fecha", "Tipo", "Descripción", "Cuenta", "Dirección", "Monto COP"];
  const rows = filteredTransactions.map((transaction) => {
    const type = normalizedType(transaction);
    const account = accountForTransaction(transaction);
    const date = new Date(transaction.date);
    const isIncome = type === "deposit" || type === "transfer_in";
    return [
      Number.isNaN(date.getTime()) ? "" : date.toISOString(),
      TYPE_LABELS[type] || TYPE_LABELS.other,
      transaction.description || TYPE_LABELS[type] || TYPE_LABELS.other,
      account?.number || "",
      isIncome ? "Ingreso" : "Gasto",
      Number(transaction.amount) || 0
    ];
  });
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bancaweb-movimientos-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function renderPage() {
  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageRows = filteredTransactions.slice(start, start + PAGE_SIZE);

  rowsElement.innerHTML = pageRows.map(renderRow).join("");
  countElement.textContent = filteredTransactions.length === 1
    ? "1 movimiento"
    : `${filteredTransactions.length} movimientos`;
  pageSummary.textContent = `Página ${currentPage} de ${totalPages}`;
  previousButton.disabled = currentPage <= 1;
  nextButton.disabled = currentPage >= totalPages;
  exportButton.disabled = filteredTransactions.length === 0;
  tableWrap.hidden = filteredTransactions.length === 0;

  if (filteredTransactions.length === 0) {
    showFeedback(transactions.length
      ? "No encontramos movimientos con esos filtros. Prueba con otros criterios."
      : "Todavía no tienes movimientos registrados en tus cuentas.");
  } else {
    clearFeedback();
  }
}

function applyFilters() {
  if (fromFilter.value && toFilter.value && fromFilter.value > toFilter.value) {
    filteredTransactions = [];
    currentPage = 1;
    rowsElement.innerHTML = "";
    countElement.textContent = "Rango de fechas inválido";
    pageSummary.textContent = "Página 1 de 1";
    previousButton.disabled = true;
    nextButton.disabled = true;
    tableWrap.hidden = true;
    showFeedback("La fecha inicial debe ser anterior o igual a la fecha final.", { error: true });
    return;
  }

  filteredTransactions = transactions.filter(transactionMatchesFilters);
  currentPage = 1;
  renderPage();
}

async function loadHistory() {
  if (!session?.id) {
    showFeedback("No encontramos un usuario de prueba válido para cargar el historial.", { error: true });
    countElement.textContent = "No se pudo identificar al usuario";
    tableWrap.hidden = true;
    return;
  }

  try {
    [accounts, transactions] = await Promise.all([
      getAccountsByUser(session.id),
      getTransactionsByUser(session.id)
    ]);
    populateAccountFilter();
    applyFilters();
  } catch (error) {
    console.error("No se pudo cargar el historial:", error);
    countElement.textContent = "No se pudieron cargar los movimientos";
    tableWrap.hidden = true;
    showFeedback("No pudimos conectar con el servicio. Intenta recargar la página.", { error: true });
  }
}

form.addEventListener("change", applyFilters);
clearButton.addEventListener("click", () => {
  form.reset();
  currentPage = 1;
  applyFilters();
});
previousButton.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage -= 1;
    renderPage();
  }
});
nextButton.addEventListener("click", () => {
  const totalPages = Math.ceil(filteredTransactions.length / PAGE_SIZE);
  if (currentPage < totalPages) {
    currentPage += 1;
    renderPage();
  }
});
exportButton.addEventListener("click", exportFilteredTransactions);

loadHistory();
