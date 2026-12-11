// M2 — Resume las cuentas y actividad del cliente autenticado.
import { getAccountsByUser, getTransactionsByUser } from "./api.js";
import { getUserId, verifyActiveUser, formatMoney, accountCard, transactionsTable, showError } from "./account-helpers.js";

const $ = (id) => document.getElementById(id);

// Agrupa movimientos por mes y dibuja seis meses de ingresos frente a egresos.
function renderCashflowChart(transactions) {
  const canvas = $("cashflow-chart");
  if (!canvas || !window.Chart) return;

  const monthKeys = [];
  const monthLabels = [];
  const now = window.dayjs?.();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = now
      ? now.subtract(offset, "month").startOf("month")
      : new Date(new Date().getFullYear(), new Date().getMonth() - offset, 1);
    monthKeys.push(now
      ? date.format("YYYY-MM")
      : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
    monthLabels.push(now
      ? date.locale("es").format("MMM")
      : new Intl.DateTimeFormat("es-CO", { month: "short" }).format(date));
  }

  const income = Array(monthKeys.length).fill(0);
  const expenses = Array(monthKeys.length).fill(0);
  for (const transaction of transactions) {
    const date = window.dayjs?.(transaction.date);
    if (date && !date.isValid()) continue;
    const nativeDate = date ? null : new Date(transaction.date);
    if (nativeDate && Number.isNaN(nativeDate.getTime())) continue;
    const key = date
      ? date.format("YYYY-MM")
      : `${nativeDate.getFullYear()}-${String(nativeDate.getMonth() + 1).padStart(2, "0")}`;
    const index = monthKeys.indexOf(key);
    if (index < 0) continue;

    if (["deposit", "transfer_in"].includes(transaction.type)) income[index] += Number(transaction.amount) || 0;
    if (["withdrawal", "transfer_out", "service_payment"].includes(transaction.type)) expenses[index] += Number(transaction.amount) || 0;
  }

  const currency = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
  $("cashflow-summary").textContent = `Ingresos: ${currency.format(income.reduce((sum, amount) => sum + amount, 0))}. Gastos: ${currency.format(expenses.reduce((sum, amount) => sum + amount, 0))}.`;
  new window.Chart(canvas, {
    type: "bar",
    data: {
      labels: monthLabels,
      datasets: [
        { label: "Ingresos", data: income, backgroundColor: "#da0081", borderRadius: 7 },
        { label: "Gastos", data: expenses, backgroundColor: "#c9b5d8", borderRadius: 7 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8, color: "#766d7e" } },
        tooltip: { callbacks: { label: (context) => `${context.dataset.label}: ${currency.format(context.parsed.y)}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: "#766d7e" } },
        y: { beginAtZero: true, grid: { color: "#eee8f0" }, ticks: { color: "#766d7e", callback: (value) => currency.format(value) } }
      }
    }
  });
}

// Carga los datos personales y financieros; nunca consulta cuentas de otros usuarios.
async function init() {
  const userId = getUserId();
  if (!userId) return; // sin sesión: ya se redirigió al login

  try {
    // 1. Pedimos los datos al servidor (getTransactionsByUser ya los trae ordenados)
    const user = await verifyActiveUser(userId);
    if (!user) return;
    const accounts = await getAccountsByUser(userId);
    const transactions = await getTransactionsByUser(userId);
    renderCashflowChart(transactions);

    // 2. Saldo total: suma de los saldos de todas las cuentas
    let total = 0;
    for (const account of accounts) {
      total += Number(account.balance);
    }

    // 3. Mostramos todo en la página
    $("greeting").textContent = "Hola, " + user.name.split(" ")[0];
    $("admin-shortcut")?.classList.toggle("hidden", user.role !== "admin");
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
