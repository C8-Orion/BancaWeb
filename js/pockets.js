// Módulo opcional: metas persistidas por usuario, sin mover dinero de las cuentas.
import { createPocket, getPockets, updatePocket } from "./api.js";
import { getUserId, verifyActiveUser } from "./account-helpers.js";
import { bindThousandsInput, formatDate, formatMoney, parseMoneyInput } from "./utils.js";
import { notifySuccess } from "./notifications.js";

const userId = getUserId();
const form = document.querySelector("#pocket-form");
const list = document.querySelector("#pocket-list");
const count = document.querySelector("#pocket-count");
let pockets = [];

// Igual que en Operaciones, los pesos se ven con puntos y se guardan como enteros.
bindThousandsInput(form.elements.targetAmount, 12);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

// Dibuja metas, fechas y porcentaje de avance; los aportes se enlazan después del render.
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
    const due = pocket.dueDate
      ? formatDate(pocket.dueDate, { dateStyle: "long" })
      : "Sin fecha límite";
    return `<article class="rounded-card border border-nequi-border bg-nequi-surface p-5 shadow-sm">
      <div class="flex items-start justify-between gap-3"><div><h3 class="m-0 text-base font-bold text-nequi-purple">${escapeHTML(pocket.name)}</h3><p class="mt-1 text-xs text-nequi-muted">${escapeHTML(due)}</p></div><span class="rounded-full bg-nequi-lilac px-2.5 py-1 text-xs font-bold text-nequi-purple">${progress}%</span></div>
      <div class="mt-5 flex items-end justify-between gap-3"><strong class="text-lg text-nequi-purple">${formatMoney(saved)}</strong><span class="text-xs text-nequi-muted">de ${formatMoney(target)}</span></div>
      <div class="mt-2 h-2 overflow-hidden rounded-full bg-nequi-page"><div class="h-full rounded-full bg-nequi-pink transition-all" style="width:${progress}%"></div></div>
      <form class="contribution-form mt-5 flex gap-2" data-pocket-id="${escapeHTML(pocket.id)}"><label class="sr-only" for="contribution-${escapeHTML(pocket.id)}">Aporte para ${escapeHTML(pocket.name)}</label><input class="min-h-10 min-w-0 flex-1 rounded-lg border border-nequi-border bg-white px-3 text-sm focus:border-nequi-pink focus:outline-none" id="contribution-${escapeHTML(pocket.id)}" name="amount" type="text" inputmode="numeric" autocomplete="off" placeholder="Aporte en COP" required><button class="rounded-lg bg-nequi-purple px-3 text-xs font-bold text-white hover:bg-[#35006d]" type="submit">Aportar</button></form>
    </article>`;
  }).join("");

  list.querySelectorAll('.contribution-form input[name="amount"]').forEach((input) => bindThousandsInput(input, 12));
}

// Consulta únicamente las metas del cliente actual.
async function load() {
  if (!userId) return;
  try {
    if (!await verifyActiveUser(userId)) return;
    pockets = await getPockets({ userId });
    pockets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    render();
  } catch (error) {
    console.error("No se pudieron cargar las metas:", error);
    count.textContent = "No se pudieron cargar las metas";
    list.innerHTML = `<p class="text-sm text-red-700" role="alert">No se pudo conectar con el servicio. Intenta recargar la página.</p>`;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const targetAmount = parseMoneyInput(form.elements.targetAmount.value);
  if (targetAmount < 10000 || targetAmount > 2000000000) {
    await window.Swal?.fire({ icon: "warning", title: "Revisa el objetivo", text: "El monto objetivo debe estar entre $ 10.000 y $ 2.000.000.000.", confirmButtonColor: "#da0081" });
    return;
  }
  if (!await verifyActiveUser(userId)) return;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const pocket = await createPocket({
      userId,
      name: form.elements.name.value.trim(),
      targetAmount,
      savedAmount: 0,
      dueDate: form.elements.dueDate.value || null,
      createdAt: new Date().toISOString()
    });
    pockets.unshift(pocket);
    form.reset();
    render();
    notifySuccess("Meta de ahorro creada.");
  } catch (error) {
    console.error(error);
    window.Swal?.fire({ icon: "error", title: "No se pudo crear la meta", text: "Revisa la conexión e inténtalo de nuevo.", confirmButtonColor: "#da0081" });
  } finally {
    button.disabled = false;
  }
});

list.addEventListener("submit", async (event) => {
  const contributionForm = event.target.closest(".contribution-form");
  if (!contributionForm) return;
  event.preventDefault();
  if (!contributionForm.reportValidity()) return;
  const pocket = pockets.find((item) => String(item.id) === contributionForm.dataset.pocketId);
  const amount = parseMoneyInput(contributionForm.elements.amount.value);
  if (!pocket || !Number.isFinite(amount) || amount < 1000) return;
  if (amount > 2000000000) {
    await window.Swal?.fire({ icon: "warning", title: "Monto fuera del límite", text: "El aporte máximo es de $ 2.000.000.000.", confirmButtonColor: "#da0081" });
    return;
  }
  const remaining = Number(pocket.targetAmount) - Number(pocket.savedAmount);
  if (amount > remaining) {
    await window.Swal?.fire({ icon: "info", title: "Ajusta el aporte", text: `A tu meta le faltan ${formatMoney(remaining)}.`, confirmButtonColor: "#da0081" });
    return;
  }
  if (!await verifyActiveUser(userId)) return;
  const button = contributionForm.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const savedAmount = Number(pocket.savedAmount) + amount;
    const updated = await updatePocket(pocket.id, { savedAmount });
    pockets = pockets.map((item) => String(item.id) === String(updated.id) ? updated : item);
    render();
    notifySuccess("Aporte guardado en tu meta.");
  } catch (error) {
    console.error(error);
    window.Swal?.fire({ icon: "error", title: "No se pudo guardar el aporte", text: "Revisa la conexión e inténtalo de nuevo.", confirmButtonColor: "#da0081" });
    button.disabled = false;
  }
});

load();
