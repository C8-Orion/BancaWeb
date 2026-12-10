import { getAccounts, getTransactions, getUserById, getUsers, updateUser } from "./api.js";
import { clearSession, formatDate, formatMoney, readSession } from "./utils.js";

const adminPanel = document.querySelector("#admin-panel");
const clientList = document.querySelector("#client-list");
const transactionList = document.querySelector("#transaction-list");
const clientCount = document.querySelector("#client-count");
const transactionCount = document.querySelector("#transaction-count");
const search = document.querySelector("#client-search");
let clients = [];
let transactions = [];
let accounts = [];
let refreshing = false;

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

function renderClients(query = "") {
  const normalized = query.trim().toLowerCase();
  const visible = clients.filter((client) => `${client.name} ${client.email} ${client.document}`.toLowerCase().includes(normalized));
  clientCount.textContent = `${visible.length} de ${clients.length} clientes`;
  if (visible.length === 0) {
    clientList.innerHTML = `<p class="rounded-xl bg-nequi-page p-4 text-sm text-nequi-muted">No encontramos clientes para esa búsqueda.</p>`;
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

function renderTransactions() {
  const sorted = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
  transactionCount.textContent = `${sorted.length} transacciones registradas`;
  transactionList.innerHTML = sorted.map((transaction) => {
    const account = accounts.find((item) => String(item.id) === String(transaction.accountId));
    const client = clients.find((item) => String(item.id) === String(account?.userId));
    return `<tr class="border-b border-nequi-border last:border-0"><td class="whitespace-nowrap px-3 py-3 text-xs text-nequi-muted">${escapeHTML(formatDate(transaction.date))}</td><td class="px-3 py-3 text-xs text-nequi-ink">${escapeHTML(client?.name || "Cliente no disponible")}</td><td class="px-3 py-3 text-xs text-nequi-ink">${escapeHTML(labels[transaction.type] || transaction.type)}<span class="mt-1 block max-w-64 truncate text-[10px] text-nequi-muted">${escapeHTML(transaction.description)}</span></td><td class="whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-nequi-purple">${formatMoney(transaction.amount)}</td></tr>`;
  }).join("");
  if (sorted.length === 0) transactionList.innerHTML = `<tr><td class="px-3 py-5 text-sm text-nequi-muted" colspan="4">Todavía no hay transacciones.</td></tr>`;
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
    renderClients(search.value);
  } catch (error) {
    console.error("No se pudo cambiar el estado del usuario:", error);
    window.Swal.fire({ icon: "error", title: "No se pudo actualizar", text: "Revisa la conexión con la API e inténtalo de nuevo.", confirmButtonColor: "#da0081" });
    button.disabled = false;
  }
});

search.addEventListener("input", () => renderClients(search.value));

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

async function refreshData() {
  if (refreshing) return;
  refreshing = true;
  try {
    const [users, allAccounts, allTransactions] = await Promise.all([getUsers(), getAccounts(), getTransactions()]);
    clients = users.filter((user) => user.role === "client");
    accounts = allAccounts;
    transactions = allTransactions;
    renderClients();
    renderTransactions();
  } catch (error) {
    console.error("No se pudo cargar el panel de administración:", error);
    clientCount.textContent = "No se pudo cargar la información";
    transactionCount.textContent = "No se pudo cargar la información";
    clientList.innerHTML = `<p class="text-sm text-red-700" role="alert">Verifica que la API esté disponible e intenta recargar.</p>`;
  } finally {
    refreshing = false;
  }
}

init();
