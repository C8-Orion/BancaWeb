// Módulo opcional de simulación: calcula resultados en el navegador y no los persiste.
import { bindThousandsInput, parseMoneyInput } from "./utils.js";

const money = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

// Solo los valores en pesos usan separador de miles; tasas y plazos conservan decimales.
document.querySelectorAll('[data-money-input]').forEach((input) => bindThousandsInput(input, 12));

function readNumber(form, name) {
  return name === "amount"
    ? parseMoneyInput(form.elements[name].value)
    : Number(form.elements[name].value);
}

// Comparte límites claros para monto, tasa y duración antes de calcular.
function isValidRange(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function resultRow(label, value, emphasize = false) {
  return `<div class="flex items-center justify-between gap-4 border-b border-nequi-border py-2 last:border-0"><span class="text-xs text-nequi-muted">${label}</span><strong class="text-sm ${emphasize ? "text-nequi-purple" : "text-nequi-ink"}">${value}</strong></div>`;
}

document.querySelector("#loan-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const amount = readNumber(form, "amount");
  const annualRate = readNumber(form, "rate");
  const months = readNumber(form, "term");
  const result = document.querySelector("#loan-result");
  if (!isValidRange(amount, 10000, 2000000000) || !isValidRange(annualRate, 0, 100) || !isValidRange(months, 1, 360)) {
    result.innerHTML = `<p class="m-0 text-sm font-semibold text-red-700">Revisa el monto, la tasa y el plazo ingresados.</p>`;
    return;
  }

  const monthlyRate = (1 + annualRate / 100) ** (1 / 12) - 1;
  const payment = monthlyRate === 0
    ? amount / months
    : amount * monthlyRate / (1 - (1 + monthlyRate) ** -months);
  const totalPaid = payment * months;
  result.innerHTML = resultRow("Cuota mensual estimada", money.format(payment), true)
    + resultRow("Total pagado", money.format(totalPaid))
    + resultRow("Intereses estimados", money.format(totalPaid - amount));
});

document.querySelector("#cdt-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const amount = readNumber(form, "amount");
  const annualRate = readNumber(form, "rate");
  const days = readNumber(form, "days");
  const result = document.querySelector("#cdt-result");
  if (!isValidRange(amount, 10000, 2000000000) || !isValidRange(annualRate, 0, 100) || !isValidRange(days, 30, 1825)) {
    result.innerHTML = `<p class="m-0 text-sm font-semibold text-red-700">Revisa el monto, la tasa y el plazo ingresados.</p>`;
    return;
  }

  const finalAmount = amount * (1 + annualRate / 100) ** (days / 365);
  const earnings = finalAmount - amount;
  result.innerHTML = resultRow("Rendimiento bruto estimado", money.format(earnings), true)
    + resultRow("Valor al vencimiento", money.format(finalAmount))
    + resultRow("Rentabilidad del plazo", `${percent.format((earnings / amount) * 100)} %`);
});
