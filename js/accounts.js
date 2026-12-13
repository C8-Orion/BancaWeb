// M3 — Lista las cuentas propias y muestra el detalle seleccionado en el hash.
import { getAccountsByUser, getAccounts, getAccountById, createAccount, updateAccount, getTransactions, getCloseRequests, createCloseRequest } from "./api.js";
import {
  getUserId, verifyActiveUser, formatMoney, accountCard, transactionsTable, statusChip,
  sortByDate, showError, ACCOUNT_TYPES,
} from "./account-helpers.js";
import { notifySuccess } from "./notifications.js";

const $ = (id) => document.getElementById(id);
const userId = getUserId();
let accounts = []; // cuentas del usuario

// Número de 10 dígitos que empieza por 400 y que no existe todavía
function generateNumber(allAccounts) {
  let number;
  do {
    number = "400" + String(Math.floor(Math.random() * 1e7)).padStart(7, "0");
  } while (allAccounts.some((a) => a.number === number));
  return number;
}

// Pone una animación de Animate.css y la quita al terminar, para poder repetirla
function animate(element, name) {
  element.classList.add("animate__" + name);
  element.addEventListener("animationend", () => element.classList.remove("animate__" + name), { once: true });
}

// Muestra el listado, o el detalle si la URL es accounts.html#3
// Alterna entre lista y detalle sin cargar cuentas que pertenezcan a otra persona.
async function render() {
  const id = Number(window.location.hash.slice(1));
  // Se busca solo entre las cuentas del usuario: no se puede ver una ajena
  const account = accounts.find((a) => a.id === id);

  $("list-view").hidden = Boolean(account);
  $("detail-view").hidden = !account;

  if (!account) {
    $("accounts").innerHTML = accounts.length > 0
      ? accounts.map(accountCard).join("")
      : `<div class="history-feedback">Aún no tienes cuentas. Abre la primera con el botón de arriba.</div>`;
    return;
  }

  const blocked = account.status === "blocked";
  const canChangeStatus = ["active", "blocked"].includes(account.status);
  const canRequestClosure = canChangeStatus;
  $("detail").innerHTML = `
    <div class="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
      <div>
        <h2 class="m-0 text-lg font-bold text-nequi-purple">Cuenta ${ACCOUNT_TYPES[account.type]}</h2>
        <p class="account-number mt-1 text-sm">Número ${account.number}</p>
        <p class="mt-4 text-3xl font-extrabold tracking-tight text-nequi-purple">${formatMoney(account.balance)}</p>
      </div>
      <div class="flex flex-col items-start gap-3 sm:items-end">
        ${statusChip(account)}
        ${canChangeStatus ? `<button type="button" id="toggle-status" class="inline-flex min-h-10 items-center justify-center rounded-xl px-4 text-sm font-bold transition ${blocked ? "bg-nequi-pink text-white hover:bg-[#bd006f]" : "border border-nequi-pink bg-white text-nequi-pink hover:bg-nequi-lilac"}">${blocked ? "Desbloquear cuenta" : "Bloquear cuenta"}</button>` : ""}
        ${canRequestClosure ? `<button type="button" id="request-closure" class="inline-flex min-h-10 items-center justify-center rounded-xl border border-nequi-border px-4 text-sm font-bold text-nequi-purple transition hover:border-nequi-pink hover:text-nequi-pink">Solicitar cierre</button>` : ""}
      </div>
    </div>
    ${blocked ? `<div class="history-feedback error mt-4" role="status">
      Esta cuenta está bloqueada: no permite depósitos, retiros ni transferencias.</div>` : ""}
    ${account.status === "close_requested" ? `<div class="history-feedback mt-4" role="status">Tu solicitud de cierre está pendiente de revisión. La cuenta no permite nuevas operaciones mientras se revisa.</div>` : ""}
    ${account.status === "closed" ? `<div class="history-feedback mt-4" role="status">Esta cuenta está cerrada y se conserva solo para consulta del historial.</div>` : ""}`;
  $("toggle-status")?.addEventListener("click", () => toggleStatus(account));
  $("request-closure")?.addEventListener("click", () => requestClosure(account));

  try {
    const transactions = sortByDate(await getTransactions({ accountId: account.id }));
    $("detail-transactions").innerHTML = transactionsTable(transactions, accounts);
  } catch (error) {
    showError(error.message);
  }
}

async function requestClosure(account) {
  if (Number(account.balance) !== 0) {
    await Swal.fire({ icon: "info", title: "Saldo pendiente", text: `Para solicitar el cierre, primero deja el saldo en cero. Saldo actual: ${formatMoney(account.balance)}.`, confirmButtonColor: "#da0081" });
    return;
  }
  if (!await verifyActiveUser(userId)) return;
  try {
    const existingRequests = await getCloseRequests({ accountId: account.id, status: "pending" });
    if (existingRequests.length) {
      await Swal.fire({ icon: "info", title: "Solicitud en revisión", text: "Ya existe una solicitud pendiente para esta cuenta.", confirmButtonColor: "#da0081" });
      return;
    }
  } catch (error) {
    showError("No se pudo consultar si ya existe una solicitud pendiente");
    return;
  }
  const result = await Swal.fire({
    icon: "warning", title: "¿Solicitar cierre de cuenta?",
    text: "La cuenta quedará sin operaciones mientras un administrador revisa la solicitud. Tu historial se conservará.",
    showCancelButton: true, confirmButtonText: "Enviar solicitud", cancelButtonText: "Cancelar", confirmButtonColor: "#da0081"
  });
  if (!result.isConfirmed) return;

  try {
    const freshAccount = await getAccountById(account.id);
    if (String(freshAccount.userId) !== String(userId) || !["active", "blocked"].includes(freshAccount.status)) {
      throw new Error("La cuenta ya cambió de estado y no se puede solicitar su cierre.");
    }
    if (Number(freshAccount.balance) !== 0) {
      throw new Error(`El saldo cambió. Debes dejarlo en cero antes de continuar: ${formatMoney(freshAccount.balance)}.`);
    }
    await updateAccount(account.id, { status: "close_requested" });
    try {
      await createCloseRequest({ accountId: account.id, userId, status: "pending", previousStatus: freshAccount.status, requestedAt: new Date().toISOString() });
    } catch (error) {
      await updateAccount(account.id, { status: freshAccount.status }).catch((rollbackError) => console.error("No se pudo restablecer el estado de la cuenta:", rollbackError));
      throw error;
    }
    account.status = "close_requested";
    await render();
    notifySuccess("Solicitud de cierre enviada para revisión.");
  } catch (error) {
    console.error("No se pudo enviar la solicitud de cierre:", error);
    showError("No se pudo enviar la solicitud de cierre");
  }
}

// Bloquear o desbloquear, siempre con confirmación
async function toggleStatus(account) {
  const blocking = account.status !== "blocked";

  const result = await Swal.fire({
    icon: "warning",
    title: blocking ? "¿Bloquear esta cuenta?" : "¿Desbloquear esta cuenta?",
    text: blocking
      ? "No podrás hacer operaciones con ella hasta desbloquearla."
      : "La cuenta volverá a permitir operaciones.",
    showCancelButton: true,
    confirmButtonText: blocking ? "Sí, bloquear" : "Sí, desbloquear",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#da0081",
  });
  if (!result.isConfirmed) return; // canceló: no se cambia nada
  if (!await verifyActiveUser(userId)) return;

  try {
    const newStatus = blocking ? "blocked" : "active";
    await updateAccount(account.id, { status: newStatus });
    account.status = newStatus; // actualizamos también lo que está en pantalla
    await render();
    animate($("detail-card"), blocking ? "headShake" : "pulse");
    notifySuccess(blocking ? "Cuenta bloqueada." : "Cuenta desbloqueada.");
  } catch (error) {
    showError(error.message);
  }
}

// Abrir una cuenta nueva
// Crea una cuenta activa con saldo inicial cero y un número libre de diez dígitos.
async function openAccount() {
  const result = await Swal.fire({
    title: "Abrir cuenta nueva",
    input: "select",
    inputOptions: ACCOUNT_TYPES,
    inputPlaceholder: "Elige el tipo de cuenta",
    showCancelButton: true,
    confirmButtonText: "Abrir cuenta",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#da0081",
    inputValidator: (value) => (value ? undefined : "Elige un tipo de cuenta"),
  });
  if (!result.isConfirmed) return;
  if (!await verifyActiveUser(userId)) return;

  try {
    const number = generateNumber(await getAccounts());
    const created = await createAccount({
      userId: userId,
      number: number,
      type: result.value,
      balance: 0,
      status: "active",
      createdAt: new Date().toISOString(),
    });
    accounts.push(created);
    await render();
    notifySuccess(`Cuenta creada. Tu número de cuenta es ${number}.`);
  } catch (error) {
    showError(error.message);
  }
}

async function init() {
  if (!userId) return;
  try {
    const user = await verifyActiveUser(userId);
    if (!user) return;
    accounts = await getAccountsByUser(userId);
    await render();
    $("new-account").addEventListener("click", openAccount);
    window.addEventListener("hashchange", render); // cambia la vista al cambiar el #
  } catch (error) {
    $("accounts").innerHTML = "";
    showError(error.message);
  }
}

init();
