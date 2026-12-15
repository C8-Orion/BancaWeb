// Módulo opcional: metas de ahorro enlazadas a las cuentas y movimientos del cliente.
import {
  createPocket, deletePocket, getAccountById, getAccountsByUser, getPockets,
  createTransaction, deleteTransaction, updateAccount, updatePocket
} from "./api.js";
import { getUserId, verifyActiveUser } from "./account-helpers.js";
import { bindThousandsInput, formatDate, formatMoney, parseMoneyInput } from "./utils.js";
import { notifySuccess } from "./notifications.js";

const userId = getUserId();
const form = document.querySelector("#pocket-form");
const list = document.querySelector("#pocket-list");
const count = document.querySelector("#pocket-count");
let pockets = [];
let accounts = [];

bindThousandsInput(form.elements.targetAmount, 12);


// Avisos propios en lugar del globo nativo del navegador ("Please fill out this field"):
// cada campo dice exactamente qué falta, igual que en el registro, el login y las operaciones.
const nameError = document.querySelector("#pocket-name-error");
const targetError = document.querySelector("#pocket-target-error");
const dateError = document.querySelector("#pocket-date-error");

// El nombre de la meta admite solo letras (con tildes y ñ) y espacios: sin números ni símbolos
const NAME_FORBIDDEN = /[^\p{L}\p{M} ]/gu;     // todo lo que NO es letra ni espacio
const NAME_VALID = /^\p{L}[\p{L}\p{M} ]*$/u;   // debe empezar con una letra
const NAME_LETTERS_ONLY = "El nombre solo puede tener letras, sin números ni símbolos.";

const MOVEMENT_REQUIRED_MESSAGES = {
  add: "Ingresa cuánta plata quieres aportar.",
  withdraw: "Ingresa cuánta plata quieres retirar."
};

// Muestra (o limpia, con "") el aviso de un campo: texto debajo, borde rojo y aria-invalid
function showFieldError(field, errorElement, message) {
  errorElement.textContent = message;
  errorElement.hidden = !message;
  field.setAttribute("aria-invalid", message ? "true" : "false");
  field.style.borderColor = message ? "var(--danger)" : "";
}

// Sacudida corta cuando falta algo (la misma de Operaciones). Si la persona pidió menos
// movimiento en su sistema, no se anima nada.
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function shake(element) {
  if (reduceMotion.matches) return;
  element.animate(
    [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }],
    { duration: 320, easing: "ease-in-out" }
  );
}

// Mientras escribe el nombre, los números y símbolos no entran: se quitan y se avisa por qué
form.elements.name.addEventListener("input", () => {
  const input = form.elements.name;
  const clean = input.value.replace(NAME_FORBIDDEN, "");
  if (clean === input.value) {
    showFieldError(input, nameError, "");
    return;
  }
  // El cursor se queda donde estaba (no salta al final al quitar un carácter)
  const caret = input.value.slice(0, input.selectionStart).replace(NAME_FORBIDDEN, "").length;
  input.value = clean;
  input.setSelectionRange(caret, caret);
  showFieldError(input, nameError, NAME_LETTERS_ONLY);
});
form.elements.targetAmount.addEventListener("input", () => showFieldError(form.elements.targetAmount, targetError, ""));
form.elements.dueDate.addEventListener("input", () => showFieldError(form.elements.dueDate, dateError, ""));

// Revisa el formulario de la meta con las reglas del navegador (required, min), pero mostrando
// nuestros mensajes. Devuelve true si todo está bien.
function validatePocketForm() {
  const { name, targetAmount, dueDate } = form.elements;
  let firstInvalid = null;
  const report = (field, errorElement, message) => {
    showFieldError(field, errorElement, message);
    if (message && !firstInvalid) firstInvalid = field;
  };

  const trimmedName = name.value.trim();
  let nameMessage = "";
  if (!trimmedName) nameMessage = "Ingresa el nombre de tu meta.";
  else if (!NAME_VALID.test(trimmedName)) nameMessage = NAME_LETTERS_ONLY;
  report(name, nameError, nameMessage);

  let targetMessage = "";
  if (targetAmount.validity.valueMissing) targetMessage = "Ingresa el monto objetivo de tu meta.";
  else if (targetAmount.validity.customError) targetMessage = targetAmount.validationMessage; // límite de dígitos (utils.js)
  report(targetAmount, targetError, targetMessage);

  // La fecha es opcional, pero si la escriben debe estar completa y ser posterior a hoy
  let dateMessage = "";
  if (dueDate.validity.badInput) dateMessage = "Escribe la fecha completa o déjala vacía.";
  else if (dueDate.validity.rangeUnderflow) dateMessage = "Elige una fecha desde mañana en adelante.";
  report(dueDate, dateError, dateMessage);

  if (firstInvalid) {
    firstInvalid.focus();
    return false;
  }
  return form.checkValidity(); // respaldo: cualquier otra regla del formulario sigue bloqueando como antes
}

// Aportar y Retirar de cada bolsillo: el monto es obligatorio
function validateMovementForm(movementForm) {
  const input = movementForm.elements.amount;
  const errorElement = movementForm.querySelector('[data-error-for="amount"]');
  let message = "";
  if (input.validity.valueMissing) message = MOVEMENT_REQUIRED_MESSAGES[movementForm.dataset.action] ?? "Ingresa el monto.";
  else if (input.validity.customError) message = input.validationMessage; // límite de dígitos (utils.js)
  showFieldError(input, errorElement, message);
  if (message) {
    input.focus();
    return false;
  }
  return movementForm.checkValidity();
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function localISODate(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function nextLocalISODate() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return localISODate(tomorrow);
}

function refreshAccounts() {
  return getAccountsByUser(userId).then((items) => {
    accounts = items.filter((account) => account.status === "active");
    return accounts;
  });
}

function accountOptions(selectedId = "") {
  if (accounts.length === 0) return `<option value="">No tienes cuentas activas</option>`;
  return accounts.map((account) =>
    `<option value="${escapeHTML(account.id)}" ${String(account.id) === String(selectedId) ? "selected" : ""}>${escapeHTML(account.type === "checking" ? "Corriente" : "Ahorros")} · ••${escapeHTML(String(account.number).slice(-4))} · ${formatMoney(account.balance)}</option>`
  ).join("");
}

function render() {
  count.textContent = pockets.length === 1 ? "1 meta de ahorro" : `${pockets.length} metas de ahorro`;
  if (pockets.length === 0) {
    list.innerHTML = `<div class="rounded-card border border-dashed border-nequi-border bg-nequi-surface p-6 text-sm text-nequi-muted md:col-span-2 xl:col-span-3">Todavía no tienes metas. Crea una para empezar a organizar tu ahorro.</div>`;
    return;
  }

  list.innerHTML = pockets.map((pocket) => {
    const target = Number(pocket.targetAmount) || 0;
    const saved = Number(pocket.savedAmount) || 0;
    const progress = target > 0 ? Math.min(100, Math.round(saved / target * 100)) : 0;
    const due = pocket.dueDate ? formatDate(pocket.dueDate, { dateStyle: "long" }) : "Sin fecha límite";
    return `<article class="flex min-w-0 flex-col rounded-card border border-nequi-border bg-nequi-surface p-5 shadow-sm">
      <div class="flex items-start justify-between gap-3"><div class="min-w-0"><h3 class="m-0 break-words text-base font-bold text-nequi-purple">${escapeHTML(pocket.name)}</h3><p class="mt-1 text-xs text-nequi-muted">${escapeHTML(due)}</p></div><span class="shrink-0 rounded-full bg-nequi-lilac px-2.5 py-1 text-xs font-bold text-nequi-purple">${progress}%</span></div>
      <div class="mt-5 flex items-end justify-between gap-3"><strong class="text-lg text-nequi-purple">${formatMoney(saved)}</strong><span class="text-right text-xs text-nequi-muted">de ${formatMoney(target)}</span></div>
      <div class="mt-2 h-2 overflow-hidden rounded-full bg-nequi-page" role="progressbar" aria-label="Avance de ${escapeHTML(pocket.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><div class="h-full rounded-full bg-nequi-pink transition-all" style="width:${progress}%"></div></div>
      ${accounts.length === 0 ? `<p class="mt-4 rounded-xl bg-nequi-page p-3 text-xs text-nequi-muted">Abre o desbloquea una cuenta para mover dinero a tus bolsillos.</p>` : ""}
      <form class="pocket-movement-form mt-5 grid gap-2" novalidate data-action="add" data-pocket-id="${escapeHTML(pocket.id)}">
      <form class="pocket-movement-form mt-5 grid gap-2" data-action="add" data-pocket-id="${escapeHTML(pocket.id)}">
        <label class="text-xs font-bold" for="add-account-${escapeHTML(pocket.id)}">Cuenta de origen</label>
        <select class="min-h-10 min-w-0 rounded-lg border border-nequi-border bg-white px-2 text-xs" id="add-account-${escapeHTML(pocket.id)}" name="accountId" required ${accounts.length === 0 ? "disabled" : ""}>${accountOptions()}</select>
        <div class="flex min-w-0 gap-2"><label class="sr-only" for="add-amount-${escapeHTML(pocket.id)}">Monto para ${escapeHTML(pocket.name)}</label><input class="min-h-10 min-w-0 flex-1 rounded-lg border border-nequi-border bg-white px-3 text-sm focus:border-nequi-pink focus:outline-none" id="add-amount-${escapeHTML(pocket.id)}" name="amount" type="text" inputmode="numeric" autocomplete="off" placeholder="Aporte en COP" data-money-input required ${accounts.length === 0 ? "disabled" : ""}><button class="min-h-10 shrink-0 rounded-lg bg-nequi-purple px-3 text-xs font-bold text-white hover:bg-[#35006d]" type="submit" ${accounts.length === 0 ? "disabled" : ""}>Aportar</button></div>
        <p data-error-for="amount" class="text-xs font-semibold text-nequi-danger" role="alert" hidden></p>
        </form>
      <form class="pocket-movement-form mt-3 grid gap-2" novalidate data-action="withdraw" data-pocket-id="${escapeHTML(pocket.id)}">
      <form class="pocket-movement-form mt-3 grid gap-2" data-action="withdraw" data-pocket-id="${escapeHTML(pocket.id)}">
        <label class="text-xs font-bold" for="withdraw-account-${escapeHTML(pocket.id)}">Cuenta de destino</label>
        <select class="min-h-10 min-w-0 rounded-lg border border-nequi-border bg-white px-2 text-xs" id="withdraw-account-${escapeHTML(pocket.id)}" name="accountId" required ${accounts.length === 0 ? "disabled" : ""}>${accountOptions()}</select>
        <div class="flex min-w-0 gap-2"><label class="sr-only" for="withdraw-amount-${escapeHTML(pocket.id)}">Monto para retirar de ${escapeHTML(pocket.name)}</label><input class="min-h-10 min-w-0 flex-1 rounded-lg border border-nequi-border bg-white px-3 text-sm focus:border-nequi-pink focus:outline-none" id="withdraw-amount-${escapeHTML(pocket.id)}" name="amount" type="text" inputmode="numeric" autocomplete="off" placeholder="Retiro en COP" data-money-input required ${accounts.length === 0 ? "disabled" : ""}><button class="min-h-10 shrink-0 rounded-lg border border-nequi-border px-3 text-xs font-bold text-nequi-purple hover:border-nequi-pink" type="submit" ${accounts.length === 0 ? "disabled" : ""}>Retirar</button></div>
        <p data-error-for="amount" class="text-xs font-semibold text-nequi-danger" role="alert" hidden></p>
        </form>
      <button class="mt-4 min-h-10 self-start rounded-lg px-3 text-xs font-bold text-nequi-danger hover:bg-red-50" type="button" data-delete-pocket="${escapeHTML(pocket.id)}">Eliminar bolsillo</button>
    </article>`;
  }).join("");

  list.querySelectorAll('[data-money-input]').forEach((input) => bindThousandsInput(input, 12));
}

async function load() {
  if (!userId) return;
  try {
    if (!await verifyActiveUser(userId)) return;
    await refreshAccounts();
    pockets = await getPockets({ userId });
    pockets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    render();
  } catch (error) {
    console.error("No se pudieron cargar las metas:", error);
    count.textContent = "No se pudieron cargar las metas";
    list.innerHTML = `<p class="text-sm text-red-700" role="alert">No se pudo conectar con el servicio. Intenta recargar la página.</p>`;
  }
}

form.elements.dueDate.min = nextLocalISODate();
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  form.elements.dueDate.min = nextLocalISODate();
  if (!validatePocketForm()) {
    shake(form); // sacude el formulario de la meta
    return;
  }
  const dueDate = form.elements.dueDate.value;
  if (dueDate && dueDate < form.elements.dueDate.min) {
    await Swal.fire({ icon: "warning", title: "Fecha no disponible", text: "Selecciona una fecha válida para tu meta.", confirmButtonColor: "#da0081" });
    form.elements.dueDate.focus();
    return;
  }
  const targetAmount = parseMoneyInput(form.elements.targetAmount.value);
  if (targetAmount < 10000 || targetAmount > 2000000000) {
    await Swal.fire({ icon: "warning", title: "Revisa el objetivo", text: "El monto objetivo debe estar entre $ 10.000 y $ 2.000.000.000.", confirmButtonColor: "#da0081" });
    return;
  }
  if (!await verifyActiveUser(userId)) return;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const pocket = await createPocket({ userId, name: form.elements.name.value.trim(), targetAmount, savedAmount: 0, dueDate: dueDate || null, createdAt: new Date().toISOString() });
    pockets.unshift(pocket);
    form.reset();
    render();
    notifySuccess("Meta de ahorro creada.");
  } catch (error) {
    console.error(error);
    await Swal.fire({ icon: "error", title: "No se pudo crear la meta", text: "Revisa la conexión e inténtalo de nuevo.", confirmButtonColor: "#da0081" });
  } finally {
    button.disabled = false;
  }
});

// Al escribir en el monto de un bolsillo, su aviso desaparece
list.addEventListener("input", (event) => {
  const movementForm = event.target.closest(".pocket-movement-form");
  if (!movementForm || event.target.name !== "amount") return;
  showFieldError(event.target, movementForm.querySelector('[data-error-for="amount"]'), "");
});

async function moveMoney(pocket, accountId, amount, direction) {
  if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 2000000000) throw new Error("El monto debe estar entre $ 1.000 y $ 2.000.000.000.");
  if (!await verifyActiveUser(userId)) throw new Error("Tu sesión ya no está activa.");
  const [freshPocket] = await getPockets({ id: pocket.id, userId });
  if (!freshPocket) throw new Error("Este bolsillo ya no está disponible.");
  const account = await getAccountById(accountId);
  if (String(account.userId) !== String(userId) || account.status !== "active") throw new Error("Elige una cuenta propia que esté activa.");

  const savedBefore = Number(freshPocket.savedAmount) || 0;
  const balanceBefore = Number(account.balance) || 0;
  if (direction === "add" && amount > Number(freshPocket.targetAmount) - savedBefore) throw new Error(`A tu meta le faltan ${formatMoney(Number(freshPocket.targetAmount) - savedBefore)}.`);
  if (direction === "add" && amount > balanceBefore) throw new Error(`Saldo insuficiente. Tienes ${formatMoney(balanceBefore)} disponibles.`);
  if (direction === "withdraw" && amount > savedBefore) throw new Error(`El bolsillo tiene ${formatMoney(savedBefore)} disponibles.`);

  const savedAfter = direction === "add" ? savedBefore + amount : savedBefore - amount;
  const balanceAfter = direction === "add" ? balanceBefore - amount : balanceBefore + amount;
  const transactionType = direction === "add" ? "withdrawal" : "deposit";
  const description = direction === "add" ? `Aporte al bolsillo: ${freshPocket.name}` : `Retiro del bolsillo: ${freshPocket.name}`;
  let accountChanged = false;
  let pocketChanged = false;
  let transaction = null;
  try {
    await updateAccount(account.id, { balance: balanceAfter });
    accountChanged = true;
    await updatePocket(freshPocket.id, { savedAmount: savedAfter });
    pocketChanged = true;
    transaction = await createTransaction({ accountId: account.id, type: transactionType, amount, description, targetAccount: `Bolsillo: ${freshPocket.name}`, balanceAfter, date: new Date().toISOString() });
  } catch (error) {
    if (transaction?.id) await deleteTransaction(transaction.id).catch((rollbackError) => console.error("No se pudo revertir el movimiento del bolsillo:", rollbackError));
    if (pocketChanged) await updatePocket(freshPocket.id, { savedAmount: savedBefore }).catch((rollbackError) => console.error("No se pudo revertir el saldo del bolsillo:", rollbackError));
    if (accountChanged) await updateAccount(account.id, { balance: balanceBefore }).catch((rollbackError) => console.error("No se pudo revertir el saldo de la cuenta:", rollbackError));
    throw error;
  }
  return { savedAfter, direction };
}

list.addEventListener("submit", async (event) => {
  const movementForm = event.target.closest(".pocket-movement-form");
  if (!movementForm) return;
  event.preventDefault();
  if (!validateMovementForm(movementForm)) {
    shake(movementForm); // sacude solo el formulario de ese bolsillo
    return;
  }
  const pocket = pockets.find((item) => String(item.id) === movementForm.dataset.pocketId);
  const amount = parseMoneyInput(movementForm.elements.amount.value);
  if (!pocket || !Number.isFinite(amount)) return;
  const direction = movementForm.dataset.action;
  const account = accounts.find((item) => String(item.id) === movementForm.elements.accountId.value);
  const { isConfirmed } = await Swal.fire({
    icon: "question", title: direction === "add" ? "¿Aportar a tu bolsillo?" : "¿Retirar del bolsillo?",
    html: `<p>${direction === "add" ? "Se descontarán" : "Se abonarán"} <strong>${escapeHTML(formatMoney(amount))}</strong> ${direction === "add" ? "de" : "a"} tu cuenta <strong>••${escapeHTML(String(account?.number || "").slice(-4))}</strong>.</p>`,
    showCancelButton: true, confirmButtonText: direction === "add" ? "Aportar" : "Retirar", cancelButtonText: "Cancelar", confirmButtonColor: "#da0081"
  });
  if (!isConfirmed) return;
  const button = movementForm.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    await moveMoney(pocket, movementForm.elements.accountId.value, amount, direction);
    await refreshAccounts();
    pockets = await getPockets({ userId });
    render();
    notifySuccess(direction === "add" ? "Aporte transferido desde tu cuenta." : "Dinero devuelto a tu cuenta.");
  } catch (error) {
    console.error("No se pudo mover el dinero del bolsillo:", error);
    await Swal.fire({ icon: "error", title: "No se pudo completar el movimiento", text: error.message || "Revisa la conexión e inténtalo de nuevo.", confirmButtonColor: "#da0081" });
    button.disabled = false;
  }
});

list.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete-pocket]");
  if (!button) return;
  const pocket = pockets.find((item) => String(item.id) === button.dataset.deletePocket);
  if (!pocket) return;
  const saved = Number(pocket.savedAmount) || 0;
  let accountId = "";
  if (saved > 0) {
    const options = Object.fromEntries(accounts.map((account) => [account.id, `${account.type === "checking" ? "Corriente" : "Ahorros"} · ••${String(account.number).slice(-4)}`]));
    if (accounts.length === 0) {
      await Swal.fire({ icon: "warning", title: "No hay una cuenta activa", text: "Abre o desbloquea una cuenta para devolver el saldo antes de eliminar el bolsillo.", confirmButtonColor: "#da0081" });
      return;
    }
    const result = await Swal.fire({ icon: "question", title: "Devolver saldo y eliminar", text: `Se devolverán ${formatMoney(saved)} a una cuenta propia.`, input: "select", inputOptions: options, inputPlaceholder: "Elige una cuenta", showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Cancelar", confirmButtonColor: "#da0081", inputValidator: (value) => value ? undefined : "Selecciona una cuenta." });
    if (!result.isConfirmed) return;
    accountId = result.value;
  } else {
    const result = await Swal.fire({ icon: "warning", title: "¿Eliminar este bolsillo?", text: "Esta acción no se puede deshacer.", showCancelButton: true, confirmButtonText: "Eliminar", cancelButtonText: "Cancelar", confirmButtonColor: "#c23b52" });
    if (!result.isConfirmed) return;
  }

  button.disabled = true;
  let updatedAccount = null;
  let refundTransaction = null;
  try {
    if (!await verifyActiveUser(userId)) return;
    if (saved > 0) {
      const freshAccount = await getAccountById(accountId);
      if (String(freshAccount.userId) !== String(userId) || freshAccount.status !== "active") throw new Error("La cuenta elegida ya no está activa.");
      updatedAccount = await updateAccount(freshAccount.id, { balance: Number(freshAccount.balance) + saved });
      refundTransaction = await createTransaction({ accountId: freshAccount.id, type: "deposit", amount: saved, description: `Devolución por eliminación del bolsillo: ${pocket.name}`, targetAccount: `Bolsillo: ${pocket.name}`, balanceAfter: Number(updatedAccount.balance), date: new Date().toISOString() });
    }
    await deletePocket(pocket.id);
    pockets = pockets.filter((item) => String(item.id) !== String(pocket.id));
    await refreshAccounts();
    render();
    notifySuccess(saved > 0 ? `Saldo de ${formatMoney(saved)} devuelto y bolsillo eliminado.` : "Bolsillo eliminado.");
  } catch (error) {
    if (refundTransaction?.id) await deleteTransaction(refundTransaction.id).catch((rollbackError) => console.error("No se pudo revertir la devolución:", rollbackError));
    if (updatedAccount) await updateAccount(updatedAccount.id, { balance: Number(updatedAccount.balance) - saved }).catch((rollbackError) => console.error("No se pudo revertir el saldo de la cuenta:", rollbackError));
    console.error("No se pudo eliminar el bolsillo:", error);
    await Swal.fire({ icon: "error", title: "No se pudo eliminar el bolsillo", text: error.message || "Revisa la conexión e inténtalo de nuevo.", confirmButtonColor: "#da0081" });
    button.disabled = false;
  }
});

load();
