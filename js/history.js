// M5 — Historial privado: filtros combinables, paginación y extractos.
import { getAccountsByUser, getTransactionsByUser } from "./api.js";
import { verifyActiveUser } from "./account-helpers.js";
import { formatDate, formatMoney, readSession } from "./utils.js";
import { notifyError, notifySuccess } from "./notifications.js";

const PAGE_SIZE = 10;
const TYPE_LABELS = {
  deposit: "Depósito",
  withdrawal: "Retiro",
  transfer_in: "Transferencia recibida",
  transfer_out: "Transferencia enviada",
  service_payment: "Pago de servicio",
  other: "Movimiento"
};

const session = readSession();
const form = document.querySelector("#history-filters");
const accountFilter = document.querySelector("#account-filter");
const typeFilter = document.querySelector("#type-filter");
const fromFilter = document.querySelector("#date-from");
const toFilter = document.querySelector("#date-to");
const rowsElement = document.querySelector("#history-rows");
const feedbackElement = document.querySelector("#history-feedback");
const tableWrap = document.querySelector("#history-table-wrap");
const countElement = document.querySelector("#result-count");
const pageSummary = document.querySelector("#page-summary");
const previousButton = document.querySelector("#previous-page");
const nextButton = document.querySelector("#next-page");
const clearButton = document.querySelector("#clear-filters");
const exportButton = document.querySelector("#export-csv");
const exportPdfButton = document.querySelector("#export-pdf");
const exportXlsxButton = document.querySelector("#export-xlsx");

const localToday = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
fromFilter.max = localToday;
toFilter.max = localToday;

let accounts = [];
let transactions = [];
let filteredTransactions = [];
let currentPage = 1;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function normalizedType(transaction) {
  const type = String(transaction.type || "").toLowerCase();
  if (["transfer_in", "transfer_out", "service_payment"].includes(type)) return type;

  // Compatibilidad con movimientos semilla que describen transferencias
  // como depósitos/retiros mientras el módulo de operaciones adopta el contrato.
  const description = String(transaction.description || "").toLowerCase();
  if (type === "deposit" && /transferencia\s+(recibida|de|desde)/i.test(description)) return "transfer_in";
  if (type === "withdrawal" && /transferencia\s+(a|enviada|realizada)/i.test(description)) return "transfer_out";
  if (type === "deposit" || type === "withdrawal") return type;
  return "other";
}

function accountForTransaction(transaction) {
  return accounts.find((account) => String(account.id) === String(transaction.accountId));
}

function accountLabel(account) {
  const kind = account.type === "checking" ? "Corriente" : "Ahorros";
  return `${kind} · ••${String(account.number).slice(-4)}`;
}

function populateAccountFilter() {
  const options = accounts.map((account) =>
    `<option value="${escapeHTML(account.id)}">${escapeHTML(accountLabel(account))}</option>`
  ).join("");
  accountFilter.insertAdjacentHTML("beforeend", options);
  accountFilter.disabled = accounts.length === 0;
}

function showFeedback(message, { error = false } = {}) {
  feedbackElement.textContent = message;
  feedbackElement.className = error
    ? "rounded-xl bg-red-50 px-4 py-5 text-center text-sm text-red-700"
    : "rounded-xl bg-nequi-page px-4 py-5 text-center text-sm text-nequi-muted";
  feedbackElement.hidden = false;
}

function clearFeedback() {
  feedbackElement.hidden = true;
  feedbackElement.textContent = "";
}

function transactionMatchesFilters(transaction) {
  const selectedAccount = accountFilter.value;
  const selectedType = typeFilter.value;
  const fromValue = fromFilter.value;
  const toValue = toFilter.value;
  const transactionDate = window.dayjs?.(transaction.date);
  if (transactionDate && !transactionDate.isValid()) return false;
  const nativeTransactionDate = transactionDate ? null : new Date(transaction.date);
  if (nativeTransactionDate && Number.isNaN(nativeTransactionDate.getTime())) return false;

  if (selectedAccount && String(transaction.accountId) !== selectedAccount) return false;
  if (selectedType && normalizedType(transaction) !== selectedType) return false;
  if (fromValue && transactionDate && transactionDate.isBefore(window.dayjs(fromValue).startOf("day"))) return false;
  if (toValue && transactionDate && transactionDate.isAfter(window.dayjs(toValue).endOf("day"))) return false;
  if (fromValue && nativeTransactionDate && nativeTransactionDate < new Date(`${fromValue}T00:00:00`)) return false;
  if (toValue && nativeTransactionDate && nativeTransactionDate > new Date(`${toValue}T23:59:59.999`)) return false;
  return true;
}

function renderRow(transaction) {
  const type = normalizedType(transaction);
  const account = accountForTransaction(transaction);
  const isIncome = type === "deposit" || type === "transfer_in";
  const sign = isIncome ? "+" : "−";
  const typeClasses = isIncome
    ? "bg-emerald-50 text-emerald-700"
    : "bg-red-50 text-red-700";
  const label = TYPE_LABELS[type] || TYPE_LABELS.other;
  const description = transaction.description || label;
  const date = Number.isNaN(new Date(transaction.date).getTime())
    ? "Fecha no disponible"
    : formatDate(transaction.date, { dateStyle: "medium", timeStyle: "short" });
  const number = account?.number ? `••${String(account.number).slice(-4)}` : "Cuenta";

  return `<tr class="border-b border-nequi-border last:border-0">
    <td class="whitespace-nowrap px-2.5 py-3 text-xs text-nequi-muted">${escapeHTML(date)}</td>
    <td class="px-2.5 py-3"><span class="block text-xs font-bold text-nequi-ink">${escapeHTML(label)}</span><span class="mt-0.5 block max-w-64 truncate text-[11px] text-nequi-muted" title="${escapeHTML(description)}">${escapeHTML(description)}</span></td>
    <td class="whitespace-nowrap px-2.5 py-3 text-xs text-nequi-muted">${escapeHTML(number)}</td>
    <td class="px-2.5 py-3"><span class="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${typeClasses}">${escapeHTML(label)}</span></td>
    <td class="whitespace-nowrap px-2.5 py-3 text-right text-xs font-bold ${isIncome ? "text-emerald-700" : "text-red-700"}">${sign}${escapeHTML(formatMoney(transaction.amount))}</td>
  </tr>`;
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function exportFilteredTransactions() {
  const headers = ["Fecha", "Tipo", "Descripción", "Cuenta", "Dirección", "Monto COP"];
  const rows = filteredTransactions.map((transaction) => {
    const type = normalizedType(transaction);
    const account = accountForTransaction(transaction);
    const date = new Date(transaction.date);
    const isIncome = type === "deposit" || type === "transfer_in";
    return [
      Number.isNaN(date.getTime()) ? "" : date.toISOString(),
      TYPE_LABELS[type] || TYPE_LABELS.other,
      transaction.description || TYPE_LABELS[type] || TYPE_LABELS.other,
      account?.number || "",
      isIncome ? "Ingreso" : "Gasto",
      Number(transaction.amount) || 0
    ];
  });
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bancaweb-movimientos-${window.dayjs?.().format("YYYY-MM-DD") || new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  notifySuccess(`Se descargó el CSV con ${rows.length} movimientos.`);
}

function safeSpreadsheetText(value) {
  const text = String(value ?? "");
  return /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
}

function exportFilteredTransactionsXlsx() {
  const XLSX = window.XLSX;
  if (!XLSX) {
    notifyError("No se pudo cargar la exportación Excel. Recarga e inténtalo de nuevo.");
    return;
  }

  const rows = filteredTransactions.map((transaction) => {
    const type = normalizedType(transaction);
    const account = accountForTransaction(transaction);
    const isIncome = type === "deposit" || type === "transfer_in";
    return [
      pdfDate(transaction.date),
      TYPE_LABELS[type] || TYPE_LABELS.other,
      safeSpreadsheetText(transaction.description || TYPE_LABELS[type] || TYPE_LABELS.other),
      account?.number || "",
      isIncome ? "Ingreso" : "Egreso",
      Number(transaction.amount) || 0
    ];
  });
  const worksheet = XLSX.utils.aoa_to_sheet([
    ["Fecha", "Movimiento", "Descripción", "Cuenta", "Dirección", "Monto (COP)"],
    ...rows
  ]);
  worksheet["!cols"] = [{ wch: 22 }, { wch: 25 }, { wch: 42 }, { wch: 16 }, { wch: 14 }, { wch: 18 }];
  worksheet["!autofilter"] = { ref: worksheet["!ref"] };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Movimientos");
  XLSX.writeFile(workbook, `bancaweb-extracto-${window.dayjs?.().format("YYYY-MM-DD") || new Date().toISOString().slice(0, 10)}.xlsx`);
  notifySuccess(`Se descargó el Excel con ${rows.length} movimientos.`);
}

function pdfDate(value) {
  const date = window.dayjs?.(value);
  if (date) return date.isValid() ? formatDate(value, { dateStyle: "medium", timeStyle: "short" }) : "Fecha no disponible";
  const nativeDate = new Date(value);
  return Number.isNaN(nativeDate.getTime())
    ? "Fecha no disponible"
    : formatDate(value, { dateStyle: "medium", timeStyle: "short" });
}

function exportFilteredTransactionsPdf() {
  const JsPDF = window.jspdf?.jsPDF;
  if (!JsPDF) {
    showFeedback("No se pudo preparar el PDF. Recarga la página e inténtalo de nuevo.", { error: true });
    return;
  }

  const documentPdf = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = documentPdf.internal.pageSize.getWidth();
  const pageHeight = documentPdf.internal.pageSize.getHeight();
  const margin = 14;
  const columns = [
    { title: "Fecha", x: margin, width: 39 },
    { title: "Movimiento", x: 55, width: 35 },
    { title: "Descripción", x: 93, width: 105 },
    { title: "Cuenta", x: 201, width: 29 },
    { title: "Dirección", x: 232, width: 24 },
    { title: "Monto (COP)", x: 258, width: pageWidth - margin - 258 }
  ];
  const activeFilters = [];
  if (accountFilter.value) {
    const account = accounts.find((item) => String(item.id) === accountFilter.value);
    if (account) activeFilters.push(`Cuenta: ${accountLabel(account)}`);
  }
  if (typeFilter.value) activeFilters.push(`Tipo: ${TYPE_LABELS[typeFilter.value] || typeFilter.value}`);
  if (fromFilter.value) activeFilters.push(`Desde: ${fromFilter.value}`);
  if (toFilter.value) activeFilters.push(`Hasta: ${toFilter.value}`);

  const drawTableHeader = (y) => {
    documentPdf.setFillColor(245, 240, 248);
    documentPdf.rect(margin, y - 5, pageWidth - margin * 2, 9, "F");
    documentPdf.setFont("helvetica", "bold");
    documentPdf.setFontSize(8);
    documentPdf.setTextColor(64, 35, 82);
    columns.forEach((column) => documentPdf.text(column.title, column.x, y));
    documentPdf.setFont("helvetica", "normal");
    return y + 8;
  };
  const drawPageHeading = (continued = false) => {
    documentPdf.setTextColor(45, 0, 78);
    documentPdf.setFont("helvetica", "bold");
    documentPdf.setFontSize(18);
    documentPdf.text(continued ? "Extracto de movimientos (continuación)" : "Extracto de movimientos", margin, 17);
    documentPdf.setFont("helvetica", "normal");
    documentPdf.setFontSize(9);
    documentPdf.setTextColor(100, 92, 108);
    documentPdf.text(`Generado: ${formatDate(new Date(), { dateStyle: "long" })}`, margin, 24);
    documentPdf.text(`Registros: ${filteredTransactions.length}`, margin, 30);
    if (!continued) {
      const filterText = activeFilters.length ? activeFilters.join(" · ") : "Filtros: ninguno";
      const filterLines = documentPdf.splitTextToSize(filterText, pageWidth - margin * 2);
      documentPdf.text(filterLines, margin, 36);
      return 42 + (filterLines.length - 1) * 4;
    }
    return 26;
  };

  let y = drawTableHeader(drawPageHeading());
  filteredTransactions.forEach((transaction) => {
    const type = normalizedType(transaction);
    const account = accountForTransaction(transaction);
    const income = type === "deposit" || type === "transfer_in";
    const description = transaction.description || TYPE_LABELS[type] || TYPE_LABELS.other;
    const values = [
      pdfDate(transaction.date),
      TYPE_LABELS[type] || TYPE_LABELS.other,
      description,
      account?.number ? `••${String(account.number).slice(-4)}` : "Cuenta",
      income ? "Ingreso" : "Egreso",
      formatMoney(transaction.amount)
    ];
    const wrapped = values.map((value, index) => documentPdf.splitTextToSize(String(value), columns[index].width - 2));
    const rowHeight = Math.max(7, ...wrapped.map((lines) => lines.length * 4)) + 2;
    if (y + rowHeight > pageHeight - 14) {
      documentPdf.addPage();
      y = drawTableHeader(drawPageHeading(true));
    }

    documentPdf.setFontSize(8);
    documentPdf.setTextColor(45, 38, 51);
    wrapped.forEach((lines, index) => {
      if (index === 5) {
        documentPdf.text(lines, columns[index].x + columns[index].width, y, { align: "right" });
      } else {
        documentPdf.text(lines, columns[index].x, y);
      }
    });
    documentPdf.setDrawColor(231, 224, 235);
    documentPdf.line(margin, y + rowHeight - 3, pageWidth - margin, y + rowHeight - 3);
    y += rowHeight;
  });

  documentPdf.save(`bancaweb-extracto-${window.dayjs?.().format("YYYY-MM-DD") || new Date().toISOString().slice(0, 10)}.pdf`);
  notifySuccess(`Se descargó el PDF con ${filteredTransactions.length} movimientos.`);
}

// Renderiza una página de hasta PAGE_SIZE movimientos y actualiza sus controles.
function renderPage() {
  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageRows = filteredTransactions.slice(start, start + PAGE_SIZE);

  rowsElement.innerHTML = pageRows.map(renderRow).join("");
  countElement.textContent = filteredTransactions.length === 1
    ? "1 movimiento"
    : `${filteredTransactions.length} movimientos`;
  pageSummary.textContent = `Página ${currentPage} de ${totalPages}`;
  previousButton.disabled = currentPage <= 1;
  nextButton.disabled = currentPage >= totalPages;
  exportButton.disabled = filteredTransactions.length === 0;
  exportPdfButton.disabled = filteredTransactions.length === 0;
  exportXlsxButton.disabled = filteredTransactions.length === 0;
  tableWrap.hidden = filteredTransactions.length === 0;

  if (filteredTransactions.length === 0) {
    showFeedback(transactions.length
      ? "No encontramos movimientos con esos filtros. Prueba con otros criterios."
      : "Todavía no tienes movimientos registrados en tus cuentas.");
  } else {
    clearFeedback();
  }
}

function applyFilters() {
  if (fromFilter.value && toFilter.value && fromFilter.value > toFilter.value) {
    filteredTransactions = [];
    currentPage = 1;
    rowsElement.innerHTML = "";
    countElement.textContent = "Rango de fechas inválido";
    pageSummary.textContent = "Página 1 de 1";
    previousButton.disabled = true;
    nextButton.disabled = true;
    exportButton.disabled = true;
    exportPdfButton.disabled = true;
    exportXlsxButton.disabled = true;
    tableWrap.hidden = true;
    showFeedback("La fecha inicial debe ser anterior o igual a la fecha final.", { error: true });
    return;
  }

  filteredTransactions = transactions.filter(transactionMatchesFilters);
  currentPage = 1;
  renderPage();
}

// Carga cuentas y movimientos del usuario de la sesión, nunca del conjunto global.
async function loadHistory() {
  if (!session?.id) {
    window.location.replace("./login.html");
    return;
  }

  try {
    if (!await verifyActiveUser(session.id)) return;
    [accounts, transactions] = await Promise.all([
      getAccountsByUser(session.id),
      getTransactionsByUser(session.id)
    ]);
    populateAccountFilter();
    applyFilters();
  } catch (error) {
    console.error("No se pudo cargar el historial:", error);
    countElement.textContent = "No se pudieron cargar los movimientos";
    tableWrap.hidden = true;
    showFeedback("No pudimos conectar con el servicio. Intenta recargar la página.", { error: true });
  }
}

form.addEventListener("change", applyFilters);
clearButton.addEventListener("click", () => {
  form.reset();
  currentPage = 1;
  applyFilters();
});
previousButton.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage -= 1;
    renderPage();
  }
});
nextButton.addEventListener("click", () => {
  const totalPages = Math.ceil(filteredTransactions.length / PAGE_SIZE);
  if (currentPage < totalPages) {
    currentPage += 1;
    renderPage();
  }
});
exportButton.addEventListener("click", exportFilteredTransactions);
exportPdfButton.addEventListener("click", exportFilteredTransactionsPdf);
exportXlsxButton.addEventListener("click", exportFilteredTransactionsXlsx);

loadHistory();
