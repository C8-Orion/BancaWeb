import { createTransaction, getAccountsByUser, getServices, updateAccount } from "./api.js";
import { ACCOUNT_TYPES, formatMoney, getUserId, verifyActiveUser } from "./account-helpers.js";

const userId = getUserId();
const form = document.querySelector("#service-payment-form");
const serviceSelect = document.querySelector("#service");
const accountSelect = document.querySelector("#account");
const referenceLabel = document.querySelector("#reference-label");
const catalog = document.querySelector("#service-catalog");
const payButton = document.querySelector("#pay-button");
let services = [];
let accounts = [];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function renderCatalog() {
  serviceSelect.innerHTML = `<option value="">Selecciona un servicio</option>` + services.map((service) =>
    `<option value="${escapeHTML(service.id)}">${escapeHTML(service.name)}</option>`
  ).join("");
  catalog.innerHTML = services.length
    ? services.map((service) => `<li class="flex items-start justify-between gap-3 border-b border-white/15 pb-3 last:border-0"><span>${escapeHTML(service.name)}</span><span class="text-right text-[10px] text-nequi-lilac">${escapeHTML(service.category)}</span></li>`).join("")
    : `<li class="text-xs text-nequi-lilac">No hay servicios disponibles.</li>`;
}

function renderAccounts() {
  const activeAccounts = accounts.filter((account) => account.status === "active");
  accountSelect.innerHTML = `<option value="">Selecciona una cuenta</option>` + activeAccounts.map((account) => {
    const label = `${ACCOUNT_TYPES[account.type] || "Cuenta"} ·••${String(account.number).slice(-4)} · ${formatMoney(account.balance)}`;
    return `<option value="${escapeHTML(account.id)}">${escapeHTML(label)}</option>`;
  }).join("");
  payButton.disabled = activeAccounts.length === 0 || services.length === 0;
}

serviceSelect.addEventListener("change", () => {
  const service = services.find((item) => String(item.id) === serviceSelect.value);
  referenceLabel.textContent = service ? service.referenceLabel : "Referencia del servicio";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const service = services.find((item) => String(item.id) === serviceSelect.value);
  const account = accounts.find((item) => String(item.id) === accountSelect.value);
  const amount = Number(form.elements.amount.value);
  const reference = form.elements.reference.value.trim();
  if (!service || !account || account.status !== "active" || !Number.isFinite(amount) || amount < 1000) return;
  if (amount > Number(account.balance)) {
    window.Swal?.fire({ icon: "warning", title: "Saldo insuficiente", text: "El valor del pago supera el saldo disponible de esta cuenta.", confirmButtonColor: "#da0081" });
    return;
  }

  payButton.disabled = true;
  payButton.textContent = "Procesando…";
  const previousBalance = Number(account.balance);
  const newBalance = previousBalance - amount;
  let balanceUpdated = false;
  try {
    await updateAccount(account.id, { balance: newBalance });
    balanceUpdated = true;
    await createTransaction({
      accountId: account.id,
      type: "service_payment",
      amount,
      description: `Pago ${service.name} · ${reference}`,
      targetAccount: null,
      balanceAfter: newBalance,
      date: new Date().toISOString()
    });
    account.balance = newBalance;
    form.reset();
    referenceLabel.textContent = "Referencia del servicio";
    await window.Swal?.fire({ icon: "success", title: "Pago registrado", text: `${service.name}: ${formatMoney(amount)}.`, confirmButtonColor: "#da0081" });
    renderAccounts();
  } catch (error) {
    console.error("No se pudo completar el pago:", error);
    if (balanceUpdated) {
      try {
        await updateAccount(account.id, { balance: previousBalance });
      } catch (rollbackError) {
        console.error("No se pudo compensar el saldo después de un fallo:", rollbackError);
      }
    }
    await window.Swal?.fire({ icon: "error", title: "No se pudo completar el pago", text: "No se pudo confirmar el movimiento. Revisa el historial antes de volver a intentarlo.", confirmButtonColor: "#da0081" });
  } finally {
    payButton.textContent = "Pagar servicio";
    renderAccounts();
  }
});

async function init() {
  if (!userId) return;
  try {
    if (!await verifyActiveUser(userId)) return;
    [services, accounts] = await Promise.all([getServices(), getAccountsByUser(userId)]);
    renderCatalog();
    renderAccounts();
  } catch (error) {
    console.error("No se pudieron cargar los pagos:", error);
    catalog.innerHTML = `<li class="text-xs text-red-200" role="alert">No pudimos cargar el catálogo. Verifica la conexión.</li>`;
    serviceSelect.innerHTML = `<option value="">No se pudo cargar</option>`;
    accountSelect.innerHTML = `<option value="">No se pudo cargar</option>`;
  }
}

init();
