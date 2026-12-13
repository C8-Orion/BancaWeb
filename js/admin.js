// Módulo opcional de administración: clientes, estados y transacciones globales.
import { getAccounts, getAccountById, getCloseRequests, getTransactions, getUserById, getUsers, updateAccount, updateCloseRequest, updateUser } from "./api.js";
import { clearSession, formatDate, formatMoney, readSession } from "./utils.js";
import { notifySuccess } from "./notifications.js";

const TRANSACTION_PAGE_SIZE = 10;
const adminPanel = document.querySelector("#admin-panel");
const clientList = document.querySelector("#client-list");
const transactionList = document.querySelector("#transaction-list");
const clientCount = document.querySelector("#client-count");
const closeRequestList = document.querySelector("#close-request-list");
const closeRequestCount = document.querySelector("#close-request-count");
const transactionCount = document.querySelector("#transaction-count");
const search = document.querySelector("#client-search");
const clientStatusFilter = document.querySelector("#client-status-filter");
const transactionFilters = document.querySelector("#transaction-filters");
const transactionClientFilter = document.querySelector("#transaction-client-filter");
const transactionTypeFilter = document.querySelector("#transaction-type-filter");
const transactionDateFrom = document.querySelector("#transaction-date-from");
const transactionDateTo = document.querySelector("#transaction-date-to");
const transactionFeedback = document.querySelector("#transaction-feedback");
const transactionPageSummary = document.querySelector("#transaction-page-summary");
const previousTransactionPage = document.querySelector("#previous-transaction-page");
const nextTransactionPage = document.querySelector("#next-transaction-page");
const sidebarLinks = document.querySelectorAll(".admin-sidebar .sidebar-link[href^='#']");

const localToday = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
transactionDateFrom.max = localToday;
transactionDateTo.max = localToday;

let clients = [];
let transactions = [];
let accounts = [];
let closeRequests = [];
let refreshing = false;
let transactionPage = 1;

const labels = {
  deposit: "Depósito",
  withdrawal: "Retiro",
  transfer_in: "Transferencia recibida",
  transfer_out: "Transferencia enviada",
  service_payment: "Pago de servicio"
};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function accountForTransaction(transaction) {
  return accounts.find((item) => String(item.id) === String(transaction.accountId));
}

function clientForTransaction(transaction) {
  const account = accountForTransaction(transaction);
  return clients.find((client) => String(client.id) === String(account?.userId));
}

function normalizedTransactionType(transaction) {
  const type = String(transaction.type || "").toLowerCase();
  if (["transfer_in", "transfer_out", "service_payment"].includes(type)) return type;
  const description = String(transaction.description || "").toLowerCase();
  if (type === "deposit" && /transferencia\s+(recibida|de|desde)/i.test(description)) return "transfer_in";
  if (type === "withdrawal" && /transferencia\s+(a|enviada|realizada)/i.test(description)) return "transfer_out";
  return type;
}

// Actualiza las tarjetas de resumen a partir del último conjunto descargado.
function renderSummary() {
  const activeCount = clients.filter((client) => client.status !== "blocked").length;
  document.querySelector("#stat-clients").textContent = clients.length;
  document.querySelector("#stat-active").textContent = activeCount;
  document.querySelector("#stat-blocked").textContent = clients.length - activeCount;
  document.querySelector("#stat-transactions").textContent = transactions.length;
}

// Aplica búsqueda y estado; los valores visibles se escapan antes de formar HTML.
function renderClients() {
  const normalized = search.value.trim().toLowerCase();
  const selectedStatus = clientStatusFilter.value;
  const visible = clients.filter((client) => {
    const searchable = `${client.name} ${client.email} ${client.document}`.toLowerCase();
    const status = client.status === "blocked" ? "blocked" : "active";
    return searchable.includes(normalized) && (selectedStatus === "all" || selectedStatus === status);
  });

  clientCount.textContent = `${visible.length} de ${clients.length} clientes`;
  if (visible.length === 0) {
    clientList.innerHTML = `<p class="rounded-xl bg-nequi-page p-4 text-sm text-nequi-muted">${clients.length ? "No hay clientes que coincidan con esos filtros." : "Todavía no hay clientes registrados."}</p>`;
    return;
  }

  clientList.innerHTML = visible.map((client) => {
    const blocked = client.status === "blocked";
    return `<article class="rounded-xl border border-nequi-border p-4">
      <div class="flex items-start justify-between gap-2"><div><h3 class="m-0 text-sm font-bold text-nequi-purple">${escapeHTML(client.name)}</h3><p class="mt-1 text-xs text-nequi-muted">${escapeHTML(client.email)}</p></div><span class="rounded-full px-2 py-1 text-[10px] font-bold ${blocked ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}">${blocked ? "Bloqueado" : "Activo"}</span></div>
      <p class="mt-3 text-xs text-nequi-muted">Documento: ${escapeHTML(client.document)} · ${escapeHTML(client.phone)}</p>
      <button class="mt-3 min-h-9 rounded-lg border border-nequi-pink px-3 text-xs font-bold text-nequi-pink hover:bg-nequi-lilac" type="button" data-user-id="${escapeHTML(client.id)}" data-next-status="${blocked ? "active" : "blocked"}">${blocked ? "Desbloquear usuario" : "Bloquear usuario"}</button>
    </article>`;
  }).join("");
}

function renderCloseRequests() {
  const pending = closeRequests.filter((request) => request.status === "pending");
  closeRequestCount.textContent = `${pending.length} pendientes · ${closeRequests.length} en total`;
  if (pending.length === 0) {
    closeRequestList.innerHTML = `<p class="rounded-xl bg-nequi-page p-4 text-sm text-nequi-muted md:col-span-2 xl:col-span-3">No hay solicitudes de cierre pendientes.</p>`;
    return;
  }
  closeRequestList.innerHTML = pending.map((request) => {
    const account = accounts.find((item) => String(item.id) === String(request.accountId));
    const client = clients.find((item) => String(item.id) === String(request.userId));
    const number = account?.number ? `••${String(account.number).slice(-4)}` : "Cuenta no disponible";
    const date = request.requestedAt ? formatDate(request.requestedAt, { dateStyle: "medium", timeStyle: "short" }) : "Fecha no disponible";
    return `<article class="rounded-xl border border-nequi-border p-4">
      <div class="flex items-start justify-between gap-2"><div><h3 class="m-0 text-sm font-bold text-nequi-purple">${escapeHTML(client?.name || "Cliente no disponible")}</h3><p class="mt-1 text-xs text-nequi-muted">Cuenta ${escapeHTML(number)} · ${escapeHTML(date)}</p></div><span class="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800">Pendiente</span></div>
      <p class="mt-3 text-xs text-nequi-muted">Saldo: ${escapeHTML(formatMoney(account?.balance ?? 0))}. Al aprobar, la cuenta quedará cerrada y conservará su historial.</p>
      <div class="mt-3 flex flex-wrap gap-2"><button class="min-h-9 rounded-lg bg-nequi-pink px-3 text-xs font-bold text-white hover:bg-[#bd006f]" type="button" data-close-request="${escapeHTML(request.id)}" data-decision="approved">Aprobar cierre</button><button class="min-h-9 rounded-lg border border-nequi-border px-3 text-xs font-bold text-nequi-purple hover:border-nequi-pink" type="button" data-close-request="${escapeHTML(request.id)}" data-decision="rejected">Rechazar</button></div>
    </article>`;
  }).join("");
}

closeRequestList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-close-request]");
  if (!button) return;
  const request = closeRequests.find((item) => String(item.id) === button.dataset.closeRequest && item.status === "pending");
  if (!request) return;
  const approving = button.dataset.decision === "approved";
  const account = accounts.find((item) => String(item.id) === String(request.accountId));
  const answer = await window.Swal.fire({
    icon: approving ? "warning" : "question",
    title: approving ? "¿Aprobar el cierre?" : "¿Rechazar la solicitud?",
    text: approving ? "La cuenta quedará cerrada y su historial se conservará." : "La cuenta volverá al estado que tenía antes de la solicitud.",
    showCancelButton: true, confirmButtonText: approving ? "Cerrar cuenta" : "Rechazar", cancelButtonText: "Cancelar", confirmButtonColor: approving ? "#c23b52" : "#da0081"
  });
  if (!answer.isConfirmed || !account) return;
  if (approving && Number(account.balance) !== 0) {
    await window.Swal.fire({ icon: "error", title: "La cuenta todavía tiene saldo", text: "El cierre requiere saldo cero. Rechaza la solicitud para que el cliente pueda disponer de su dinero.", confirmButtonColor: "#da0081" });
    return;
  }

  button.disabled = true;
  const previousStatus = account.status;
  try {
    const freshAccount = await getAccountById(account.id);
    if (freshAccount.status !== "close_requested") throw new Error("La cuenta ya no tiene una solicitud pendiente.");
    if (approving && Number(freshAccount.balance) !== 0) throw new Error("La cuenta todavía tiene saldo. El cierre requiere saldo cero.");
    const accountStatus = approving ? "closed" : (request.previousStatus || "active");
    await updateAccount(account.id, { status: accountStatus });
    try {
      await updateCloseRequest(request.id, { status: approving ? "approved" : "rejected", resolvedAt: new Date().toISOString() });
    } catch (error) {
      await updateAccount(account.id, { status: previousStatus }).catch((rollbackError) => console.error("No se pudo revertir el estado de la cuenta:", rollbackError));
      throw error;
    }
    await refreshData();
    notifySuccess(approving ? "Cuenta cerrada; el historial se conserva." : "Solicitud rechazada; la cuenta recuperó su estado anterior.");
  } catch (error) {
    console.error("No se pudo resolver la solicitud de cierre:", error);
    await window.Swal.fire({ icon: "error", title: "No se pudo actualizar la solicitud", text: error.message || "Revisa la conexión e inténtalo de nuevo.", confirmButtonColor: "#da0081" });
    button.disabled = false;
  }
});

function populateTransactionClientFilter() {
  const previousValue = transactionClientFilter.value;
  const options = clients.map((client) =>
    `<option value="${escapeHTML(client.id)}">${escapeHTML(client.name)}</option>`
  ).join("");
  transactionClientFilter.innerHTML = `<option value="">Todos los clientes</option>${options}`;
  if (clients.some((client) => String(client.id) === previousValue)) {
    transactionClientFilter.value = previousValue;
  }
}

function showTransactionFeedback(message, isError = false) {
  transactionFeedback.textContent = message;
  transactionFeedback.className = isError
    ? "mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
    : "mb-3 rounded-xl bg-nequi-page px-4 py-3 text-sm text-nequi-muted";
  transactionFeedback.hidden = false;
}

function transactionMatchesFilters(transaction) {
  const account = accountForTransaction(transaction);
  const clientId = transactionClientFilter.value;
  const selectedType = transactionTypeFilter.value;
  const from = transactionDateFrom.value;
  const to = transactionDateTo.value;
  const transactionDay = String(transaction.date || "").slice(0, 10);

  if (clientId && String(account?.userId) !== clientId) return false;
  if (selectedType && normalizedTransactionType(transaction) !== selectedType) return false;
  if (from && transactionDay < from) return false;
  if (to && transactionDay > to) return false;
  return true;
}

// Combina los filtros del panel y presenta solo las filas coincidentes.
function renderTransactions() {
  if (transactionDateFrom.value && transactionDateTo.value && transactionDateFrom.value > transactionDateTo.value) {
    transactionPage = 1;
    transactionCount.textContent = `0 de ${transactions.length} transacciones`;
    transactionList.innerHTML = "";
    transactionPageSummary.textContent = "Página 1 de 1";
    previousTransactionPage.disabled = true;
    nextTransactionPage.disabled = true;
    showTransactionFeedback("La fecha inicial debe ser anterior o igual a la fecha final.", true);
    return;
  }

  const visible = transactions
    .filter(transactionMatchesFilters)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  transactionCount.textContent = `${visible.length} de ${transactions.length} transacciones`;
  transactionFeedback.hidden = true;
  const totalPages = Math.max(1, Math.ceil(visible.length / TRANSACTION_PAGE_SIZE));
  transactionPage = Math.min(transactionPage, totalPages);
  const start = (transactionPage - 1) * TRANSACTION_PAGE_SIZE;
  const pageTransactions = visible.slice(start, start + TRANSACTION_PAGE_SIZE);
  transactionPageSummary.textContent = `Página ${transactionPage} de ${totalPages}`;
  previousTransactionPage.disabled = transactionPage <= 1;
  nextTransactionPage.disabled = transactionPage >= totalPages;

  if (visible.length === 0) {
    transactionList.innerHTML = "";
    showTransactionFeedback(transactions.length
      ? "No encontramos transacciones con esos filtros. Prueba con otros criterios."
      : "Todavía no hay transacciones registradas.");
    return;
  }

  transactionList.innerHTML = pageTransactions.map((transaction) => {
    const account = accountForTransaction(transaction);
    const client = clientForTransaction(transaction);
    const type = normalizedTransactionType(transaction);
    const incoming = ["deposit", "transfer_in"].includes(type);
    const amountTone = incoming ? "text-emerald-700" : "text-red-700";
    const sign = incoming ? "+" : "−";
    const accountNumber = account?.number ? `••${String(account.number).slice(-4)}` : "No disponible";
    const movement = labels[type] || type || "Movimiento";
    const date = Number.isNaN(new Date(transaction.date).getTime())
      ? "Fecha no disponible"
      : formatDate(transaction.date, { dateStyle: "medium", timeStyle: "short" });

    return `<tr class="border-b border-nequi-border last:border-0">
      <td class="whitespace-nowrap px-3 py-3 text-xs text-nequi-muted">${escapeHTML(date)}</td>
      <td class="px-3 py-3 text-xs text-nequi-ink">${escapeHTML(client?.name || "Cliente no disponible")}</td>
      <td class="whitespace-nowrap px-3 py-3 text-xs text-nequi-muted">${escapeHTML(accountNumber)}</td>
      <td class="px-3 py-3 text-xs text-nequi-ink">${escapeHTML(movement)}<span class="mt-1 block max-w-64 truncate text-[10px] text-nequi-muted">${escapeHTML(transaction.description || "Sin descripción")}</span></td>
      <td class="whitespace-nowrap px-3 py-3 text-right text-xs font-bold ${amountTone}">${sign}${escapeHTML(formatMoney(transaction.amount))}</td>
    </tr>`;
  }).join("");
}

clientList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-user-id]");
  if (!button) return;
  const client = clients.find((item) => String(item.id) === button.dataset.userId);
  const blocking = button.dataset.nextStatus === "blocked";
  const answer = await window.Swal.fire({
    icon: "warning",
    title: blocking ? "¿Bloquear a este usuario?" : "¿Desbloquear a este usuario?",
    text: "Se actualizará el estado del registro de usuario en la API demo.",
    showCancelButton: true,
    confirmButtonText: blocking ? "Bloquear" : "Desbloquear",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#da0081"
  });
  if (!answer.isConfirmed || !client) return;

  button.disabled = true;
  try {
    const updated = await updateUser(client.id, { status: button.dataset.nextStatus });
    clients = clients.map((item) => String(item.id) === String(updated.id) ? updated : item);
    renderSummary();
    renderClients();
    notifySuccess(blocking ? "Usuario bloqueado." : "Usuario desbloqueado.");
  } catch (error) {
    console.error("No se pudo cambiar el estado del usuario:", error);
    window.Swal.fire({ icon: "error", title: "No se pudo actualizar", text: "Revisa la conexión con la API e inténtalo de nuevo.", confirmButtonColor: "#da0081" });
    button.disabled = false;
  }
});

search.addEventListener("input", renderClients);
clientStatusFilter.addEventListener("change", renderClients);
transactionFilters.addEventListener("change", () => {
  transactionPage = 1;
  renderTransactions();
});
transactionFilters.addEventListener("submit", (event) => event.preventDefault());
previousTransactionPage.addEventListener("click", () => {
  if (transactionPage <= 1) return;
  transactionPage -= 1;
  renderTransactions();
});
nextTransactionPage.addEventListener("click", () => {
  transactionPage += 1;
  renderTransactions();
});
sidebarLinks.forEach((link) => link.addEventListener("click", () => {
  sidebarLinks.forEach((item) => item.removeAttribute("aria-current"));
  link.setAttribute("aria-current", "page");
}));

// Verifica el rol en el servidor antes de mostrar información administrativa.
async function init() {
  const session = readSession();
  if (!session?.id) {
    window.location.replace("./login.html");
    return;
  }

  try {
    const signedInUser = await getUserById(session.id);
    if (signedInUser.role !== "admin" || signedInUser.status === "blocked") {
      if (signedInUser.status === "blocked") clearSession();
      window.location.replace("./dashboard.html");
      return;
    }

    adminPanel.hidden = false;
    document.querySelector("#admin-logout").addEventListener("click", () => {
      clearSession();
      window.location.replace("./login.html");
    });

    await refreshData();
    window.setInterval(refreshData, 5000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshData();
    });
  } catch (error) {
    console.error("No se pudo verificar el acceso al panel:", error);
    window.location.replace("./login.html");
  }
}

// Actualiza clientes, cuentas y movimientos sin solapar dos refrescos.
async function refreshData() {
  if (refreshing) return;
  refreshing = true;
  try {
    const [users, allAccounts, allTransactions, allCloseRequests] = await Promise.all([getUsers(), getAccounts(), getTransactions(), getCloseRequests()]);
    clients = users.filter((user) => user.role === "client");
    accounts = allAccounts;
    transactions = allTransactions;
    closeRequests = allCloseRequests;
    renderSummary();
    populateTransactionClientFilter();
    renderClients();
    renderCloseRequests();
    renderTransactions();
  } catch (error) {
    console.error("No se pudo cargar el panel de administración:", error);
    clientCount.textContent = "No se pudo cargar la información";
    transactionCount.textContent = "No se pudo cargar la información";
    closeRequestCount.textContent = "No se pudieron cargar las solicitudes";
    clientList.innerHTML = `<p class="text-sm text-red-700" role="alert">Verifica que la API esté disponible e intenta recargar.</p>`;
    transactionList.innerHTML = "";
    closeRequestList.innerHTML = "";
    showTransactionFeedback("No se pudieron cargar las transacciones. Verifica la conexión con la API.", true);
  } finally {
    refreshing = false;
  }
}

init();
