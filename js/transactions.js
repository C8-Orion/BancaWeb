// Traigo las funciones que necesito de otros archivos
import { getAccountsByUser } from "./api.js";
import { readSession } from "./utils.js";
import { ACCOUNT_TYPES } from "./account-helpers.js";

// Guardo las partes de la página que voy a usar
const menu = document.getElementById("operation-menu");
const screen = document.getElementById("operation-screen");
const backBtn = document.getElementById("back-btn");
const operationTitle = document.getElementById("operation-title");
const sourceAccount = document.getElementById("source-account");

// Nombre que ve el usuario para cada operación (las claves son los data-op de las tarjetas)
const operationNames = {
    deposit: "Meter plata",
    withdrawal: "Sacar plata",
    transfer_third: "Enviar a otra persona",
    transfer_own: "Pasar entre mis cuentas",
};

// Reviso quién inició sesión; el guard revisa que hay alguien
const session = readSession();
// Pido las cuentas del usuario y me quedo solo con las activas
async function loadAccounts() {
    const accounts = await getAccountsByUser(session.id);
    const activeAccounts = accounts.filter(account => account.status === "active");
    activeAccounts.forEach(account => {
        const option = document.createElement("option");
        option.value = account.id;
        option.textContent = `${ACCOUNT_TYPES[account.type]} - ${account.number}`;
        sourceAccount.appendChild(option);
    })
}
loadAccounts();

// Cuando tocan una tarjeta, escondo el menú y muestro la operación
// (escucho el menú completo y busco qué botón tocaron)
menu.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const op = button.dataset.op;
    menu.hidden = true;
    screen.hidden = false;
    operationTitle.textContent = operationNames[op];
});

// El botón Volver hace lo contrario: muestra el menú otra vez
backBtn.addEventListener("click", () => {
    menu.hidden = false;
    screen.hidden = true;
    operationTitle.textContent = "";
});
