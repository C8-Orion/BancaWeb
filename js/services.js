// Módulo opcional: pagos de servicios con saldo y movimiento asociados.
import { createTransaction, getAccountsByUser, getServices, updateAccount } from "./api.js";
import { ACCOUNT_TYPES, formatMoney, getUserId, verifyActiveUser } from "./account-helpers.js";
import { notifySuccess } from "./notifications.js";
import { bindThousandsInput, parseMoneyInput } from "./utils.js";

const userId = getUserId();
const form = document.querySelector("#service-payment-form");
const serviceSelect = document.querySelector("#service");
const accountSelect = document.querySelector("#account");
const referenceLabel = document.querySelector("#reference-label");
const catalog = document.querySelector("#service-catalog");
const payButton = document.querySelector("#pay-button");
let services = [];
let accounts = [];

// El valor se muestra con separador de miles, pero se envía a la API como número.
bindThousandsInput(form.elements.amount, 12);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

// Presenta el catálogo de la API y escapa sus datos antes de insertarlos en la vista.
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

// Actualiza primero el saldo y compensa ese cambio si falla el registro del movimiento.
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const service = services.find((item) => String(item.id) === serviceSelect.value);
  const account = accounts.find((item) => String(item.id) === accountSelect.value);
  const amount = parseMoneyInput(form.elements.amount.value);
  const reference = form.elements.reference.value.trim();
  if (!service || !account || account.status !== "active" || !Number.isFinite(amount) || amount < 1000 || amount > 2000000000) {
    await window.Swal?.fire({ icon: "warning", title: "Revisa el valor", text: "Ingresa un valor entre $ 1.000 y $ 2.000.000.000.", confirmButtonColor: "#da0081" });
    return;
  }
  if (amount > Number(account.balance)) {
    window.Swal?.fire({ icon: "warning", title: "Saldo insuficiente", text: "El valor del pago supera el saldo disponible de esta cuenta.", confirmButtonColor: "#da0081" });
    return;
  }
  if (!await verifyActiveUser(userId)) return;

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
    notifySuccess(`Pago registrado: ${service.name}, ${formatMoney(amount)}.`);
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
