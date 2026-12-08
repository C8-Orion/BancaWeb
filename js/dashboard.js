import { getUserById, getAccountsByUser, getTransactionsByUser } from "./api.js";
import { getUserId, formatMoney, accountCard, transactionsTable, showError } from "./account-helpers.js";

const $ = (id) => document.getElementById(id);

async function init() {
  const userId = getUserId();
  if (!userId) return; // sin sesión: ya se redirigió al login

  try {
    // 1. Pedimos los datos al servidor (getTransactionsByUser ya los trae ordenados)
    const user = await getUserById(userId);
    const accounts = await getAccountsByUser(userId);
    const transactions = await getTransactionsByUser(userId);

    // 2. Saldo total: suma de los saldos de todas las cuentas
    let total = 0;
    for (const account of accounts) {
      total += Number(account.balance);
    }

    // 3. Mostramos todo en la página
    $("greeting").textContent = "Hola, " + user.name.split(" ")[0];
    $("total-balance").textContent = formatMoney(total);
    $("account-count").textContent = "En " + accounts.length + (accounts.length === 1 ? " cuenta" : " cuentas");

    if (accounts.length > 0) {
      $("accounts").innerHTML = accounts.map(accountCard).join("");
    } else {
      $("accounts").innerHTML = `<div class="history-feedback">
        Aún no tienes cuentas. <a class="text-link" href="./accounts.html">Abre la primera</a>.</div>`;
    }

    // Solo los 5 movimientos más recientes
    $("recent").innerHTML = transactionsTable(transactions.slice(0, 5), accounts);
  } catch (error) {
    $("accounts").innerHTML = "";
    $("recent").innerHTML = "";
    showError(error.message);
  }
}

init();
