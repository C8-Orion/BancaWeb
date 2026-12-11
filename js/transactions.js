// Traigo las funciones que necesito de otros archivos
import { getAccountsByUser } from "./api.js";
import { requireSession} from "./utils.js"

// Guardo las partes de la página que voy a usar
const menu = document.getElementById("operation-menu");
const screen = document.getElementById("operation-screen");
const backBtn = document.getElementById("back-btn");
const operationTitle = document.getElementById("operation-title");

// Reviso quién inició sesión; si nadie, lo manda al login
const session = requireSession(); 
// Pido las cuentas del usuario y me quedo solo con las activas
async function loadAccounts() {
    const accounts = await getAccountsByUser(session.id);
    const activeAccounts = accounts.filter(account => account.status === "active");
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
    operationTitle.textContent = op
});

// El botón Volver hace lo contrario: muestra el menú otra vez
backBtn.addEventListener("click", () => {
    menu.hidden = false;
    screen.hidden = true;
    operationTitle.textContent = "";
});
