// Traigo las funciones que necesito de otros archivos
import { createTransaction, deleteTransaction, getAccountById, getAccountByNumber, getAccountsByUser, getUserById, updateAccount } from "./api.js";
import { bindThousandsInput, formatDate, formatMoney, isValidAmount, parseMoneyInput, readSession } from "./utils.js";
import { ACCOUNT_TYPES, verifyActiveUser } from "./account-helpers.js";

// Guardo las partes de la página que voy a usar
const menu = document.getElementById("operation-menu");
const screen = document.getElementById("operation-screen");
const backBtn = document.getElementById("back-btn");
const operationTitle = document.getElementById("operation-title");
const form = document.getElementById("operation-form");
const sourceLabel = document.getElementById("source-label");
const sourceAccount = document.getElementById("source-account");
const amountInput = document.getElementById("amount");
const withdrawMethod = document.getElementById("withdraw-method");
const targetNumber = document.getElementById("target-number");
const transferMessage = document.getElementById("transfer-message");
const targetAccount = document.getElementById("target-account");
const sourceChip = document.getElementById("source-chip");
const targetChip = document.getElementById("target-chip");
const targetOwner = document.getElementById("target-owner");
const submitBtn = document.getElementById("submit-btn");
const amountError = document.getElementById("amount-error");
const targetNumberError = document.getElementById("target-number-error");

// Nombre que ve el usuario para cada operación (las claves son los data-op de las tarjetas)
const operationNames = {
    deposit: "Meter plata",
    withdrawal: "Sacar plata",
    transfer_third: "Enviar a otra persona",
    transfer_own: "Pasar entre mis cuentas",
};

// Qué bloque extra muestra cada operación (Meter plata no tiene bloque extra)
const operationFields = {
    withdrawal: { block: "withdraw-fields", required: [] },
    transfer_third: { block: "third-fields", required: [targetNumber] },
    transfer_own: { block: "own-fields", required: [targetAccount] },
};

// Mismo color de botón en todas las alertas
const PINK = "#da0081";

// Si la persona pidió menos movimiento en su sistema, no animo nada
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Ícono de carga (gira con la clase animate-spin de Tailwind)
const SPINNER = '<svg class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" opacity=".25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

// Reviso quién inició sesión; el guard revisa que hay alguien
const session = readSession();
let activeAccounts = []; // cuentas activas del usuario (se recargan después de cada operación)
let currentOp = null; // operación abierta ahora mismo

// Pido las cuentas del usuario y me quedo solo con las activas
async function loadAccounts() {
    const accounts = await getAccountsByUser(session.id);
    activeAccounts = accounts.filter(account => account.status === "active");
    fillSelect(sourceAccount, activeAccounts);
    fillSelect(targetAccount, activeAccounts);
    refreshChips();
}

// Las cuentas no se ven como select: muestro una tarjetica con la elegida (tipo, número y saldo)
function refreshChips() {
    [[sourceChip, sourceAccount], [targetChip, targetAccount]].forEach(([chip, select]) => {
        const account = activeAccounts.find(item => String(item.id) === select.value);
        if (!account) return;
        chip.firstElementChild.innerHTML = `<b>${ACCOUNT_TYPES[account.type]} · ${account.number}</b><span class="text-nequi-muted">Saldo ${formatMoney(account.balance)}</span>`;
    });
}

// Al tocar "Cambiar" sale un SweetAlert con las cuentas y la actual ya marcada
async function pickAccount(select, title) {
    const options = Object.fromEntries(activeAccounts.map(account => [account.id, `${ACCOUNT_TYPES[account.type]} · ${account.number} (${formatMoney(account.balance)})`]));
    const { value } = await Swal.fire({ title, input: "select", inputOptions: options, inputValue: select.value, showCancelButton: true, confirmButtonText: "Elegir", cancelButtonText: "Cancelar", confirmButtonColor: PINK });
    if (!value) return;
    select.value = value;
    // Entre mis cuentas no puede quedar la misma de los dos lados
    if (currentOp === "transfer_own" && sourceAccount.value === targetAccount.value) {
        const other = select === sourceAccount ? targetAccount : sourceAccount;
        other.value = activeAccounts.find(account => String(account.id) !== value).id;
    }
    refreshChips();
    pulse(select === sourceAccount ? sourceChip : targetChip);
}

sourceChip.addEventListener("click", () => pickAccount(sourceAccount, sourceLabel.textContent));
targetChip.addEventListener("click", () => pickAccount(targetAccount, "¿A qué cuenta llega?"));

// Mientras escribe el monto le pongo los puntos de miles (50000 -> 50.000) para que se lea como plata
bindThousandsInput(amountInput, 12);

// Saco el número limpio del monto (sin puntos)
function readAmount() {
    return parseMoneyInput(amountInput.value);
}

// Como en Nequi: al completar los 10 dígitos busco la cuenta y muestro a nombre de quién está
let ownerLookup = 0; // para ignorar respuestas viejas si sigue escribiendo
targetNumber.addEventListener("input", async () => {
    targetNumber.value = targetNumber.value.replace(/\D/g, "");
    targetOwner.textContent = "";
    if (targetNumber.value.length !== 10) return;
    const lookup = ++ownerLookup;
    targetOwner.className = "min-h-5 text-sm font-semibold text-nequi-muted";
    targetOwner.textContent = "Buscando…";
    try {
        const account = await getAccountByNumber(targetNumber.value);
        const owner = account ? await getUserById(account.userId) : null;
        if (lookup !== ownerLookup) return;
        if (!owner) {
            targetOwner.className = "min-h-5 text-sm font-semibold text-nequi-danger";
            targetOwner.textContent = "No encontramos esa cuenta.";
            shake(targetOwner);
            return;
        }
        targetOwner.className = "min-h-5 text-sm font-semibold text-nequi-success";
        targetOwner.textContent = `✓ A nombre de ${shortName(owner.name)} · ${ACCOUNT_TYPES[account.type]}`;
        pulse(targetOwner);
    } catch (error) {
        if (lookup === ownerLookup) targetOwner.textContent = "";
        console.error("No se pudo buscar la cuenta destino:", error);
    }
});

// Muestro solo el nombre y la inicial del apellido (Laura G.) para no regalar datos completos
function shortName(fullName) {
    const [first, last] = fullName.trim().split(/\s+/);
    return last ? `${first} ${last[0]}.` : first;
}

// Llena un select con las cuentas que le pase (tipo, número y saldo)
function fillSelect(select, accounts) {
    select.replaceChildren();
    accounts.forEach(account => {
        const option = document.createElement("option");
        option.value = account.id;
        option.textContent = `${ACCOUNT_TYPES[account.type]} - ${account.number} (${formatMoney(account.balance)})`;
        select.appendChild(option);
    });
}

// Muestra solo el bloque de la operación elegida y ajusta textos y campos obligatorios
function showOperation(op) {
    currentOp = op;
    operationTitle.textContent = operationNames[op];
    sourceLabel.textContent = op === "deposit" ? "¿A qué cuenta llega?" : "¿De qué cuenta sale?";
    submitBtn.textContent = buttonText(op);

    // Escondo todos los bloques y les quito el required, luego prendo solo el que toca
    Object.values(operationFields).forEach(({ block, required }) => {
        document.getElementById(block).hidden = true;
        required.forEach(field => (field.required = false));
    });
    const fields = operationFields[op];
    if (fields) {
        const block = document.getElementById(fields.block);
        block.hidden = false;
        if (!reduceMotion.matches) block.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
        fields.required.forEach(field => (field.required = true));
    }

    // Entre mis cuentas: dejo elegida por defecto una cuenta distinta a la de origen
    if (op === "transfer_own" && activeAccounts.length > 1) {
        targetAccount.value = activeAccounts.find(account => String(account.id) !== sourceAccount.value).id;
    }
    refreshChips();
}

// Vuelve al menú y deja el formulario limpio
function showMenu() {
    form.reset();
    clearFieldErrors();
    targetOwner.textContent = "";
    currentOp = null;
    menu.hidden = false;
    screen.hidden = true;
    operationTitle.textContent = "";
    showCards();
}

// Las tarjetas del menú entran una detrás de otra (efecto cascada)
function showCards() {
    if (reduceMotion.matches) return;
    [...menu.children].forEach((card, index) => {
        card.animate(
            [{ opacity: 0, transform: "translateY(12px) scale(0.98)" }, { opacity: 1, transform: "none" }],
            { duration: 320, delay: index * 60, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" }
        );
    });
}

// Un "pulso" corto para que se note que algo cambió (la cuenta elegida o el nombre del destino)
function pulse(element) {
    if (reduceMotion.matches) return;
    element.animate([{ transform: "scale(0.97)", opacity: 0.6 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "ease-out" });
}

// Sacudida suave cuando falta algo o hay un error en el formulario
function shake(element) {
    if (reduceMotion.matches) return;
    element.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }],
        { duration: 320, easing: "ease-in-out" }
    );
}

// Entrada suave: aparece y se desliza un poco (1 = desde la derecha, -1 = desde la izquierda)
function slideIn(element, direction) {
    if (reduceMotion.matches) return;
    element.animate(
        [{ opacity: 0, transform: `translateX(${24 * direction}px)` }, { opacity: 1, transform: "none" }],
        { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
    );
}

// Prende o apaga el estado "cargando" del botón mientras se guarda
function setLoading(isLoading) {
    submitBtn.disabled = isLoading;
    submitBtn.setAttribute("aria-busy", String(isLoading));
    if (isLoading) {
        submitBtn.innerHTML = `${SPINNER}<span>Procesando…</span>`;
    } else {
        submitBtn.textContent = buttonText(currentOp);
    }
}

// Texto del botón según la operación
function buttonText(op) {
    return op === "deposit" || op === "withdrawal" ? operationNames[op] : "Enviar";
}

// Cuando tocan una tarjeta, escondo el menú y muestro la operación
// (escucho el menú completo y busco qué botón tocaron)
menu.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const op = button.dataset.op;

    // Sin cuentas activas no se puede operar; entre mis cuentas necesita al menos dos
    if (activeAccounts.length === 0) {
        Swal.fire({ icon: "info", title: "No tienes cuentas activas", text: "Abre una cuenta para poder hacer operaciones.", confirmButtonColor: PINK });
        return;
    }
    if (op === "transfer_own" && activeAccounts.length < 2) {
        Swal.fire({ icon: "info", title: "Solo tienes una cuenta", text: "Para pasar plata entre tus cuentas necesitas al menos dos.", confirmButtonColor: PINK });
        return;
    }

    menu.hidden = true;
    screen.hidden = false;
    showOperation(op);
    slideIn(screen, 1);
    amountInput.focus();
});

// El botón Volver hace lo contrario: muestra el menú otra vez
backBtn.addEventListener("click", showMenu);

// Revisa que la operación se pueda hacer; si algo falla devuelve el mensaje de error
async function validate(source, amount) {
    // El usuario puede haber sido bloqueado desde otra sesión mientras esta página seguía abierta.
    if (!await verifyActiveUser(session.id)) return { error: "La sesión ya no está activa." };
    if (!isValidAmount(amount)) return { error: "Escribe un monto mayor a 0." };

    // Traigo la cuenta fresca de la API: el saldo pudo cambiar desde que cargó la página
    const freshSource = await getAccountById(source.id);
    if (freshSource.status !== "active") return { error: "Esta cuenta está bloqueada y no puede hacer operaciones." };
    if (currentOp !== "deposit" && amount > Number(freshSource.balance)) {
        return { error: `Saldo insuficiente. Tienes ${formatMoney(freshSource.balance)} disponibles.` };
    }

    let target = null;
    if (currentOp === "transfer_third") {
        target = await getAccountByNumber(targetNumber.value.trim());
        if (!target) return { error: "No encontramos una cuenta con ese número." };
    }
    if (currentOp === "transfer_own") {
        target = await getAccountById(targetAccount.value);
    }
    if (target) {
        if (String(target.id) === String(freshSource.id)) return { error: "La cuenta de destino tiene que ser distinta a la de origen." };
        if (currentOp === "transfer_third" && String(target.userId) === String(session.id)) {
            return { error: "Esa cuenta también es tuya. Usa “Pasar entre mis cuentas” para transferir a una cuenta propia." };
        }
        if (target.status !== "active") return { error: "La cuenta de destino está bloqueada y no puede recibir plata." };
    }
    return { source: freshSource, target };
}

// Avisos propios en lugar del globo nativo del navegador ("Please fill out this field"):
// cada operación dice exactamente qué falta, igual que en el registro y el login.
const AMOUNT_REQUIRED_MESSAGES = {
    deposit: "Ingresa cuánta plata quieres meter.",
    withdrawal: "Ingresa cuánta plata quieres sacar.",
    transfer_third: "Ingresa cuánta plata quieres enviar.",
    transfer_own: "Ingresa cuánta plata quieres pasar.",
};

// Muestra (o limpia, con "") el aviso de un campo: texto debajo, borde rojo y aria-invalid
function showFieldError(field, errorElement, message) {
    errorElement.textContent = message;
    errorElement.hidden = !message;
    field.setAttribute("aria-invalid", message ? "true" : "false");
    field.style.borderColor = message ? "var(--danger)" : "";
}

function clearFieldErrors() {
    showFieldError(amountInput, amountError, "");
    showFieldError(targetNumber, targetNumberError, "");
}

// Revisa los campos obligatorios con las reglas del propio navegador (required y pattern),
// pero mostrando nuestros mensajes. Devuelve true si todo está completo.
function validateFields() {
    clearFieldErrors();
    let firstInvalid = null;

    let amountMessage = "";
    if (amountInput.validity.valueMissing) {
        amountMessage = AMOUNT_REQUIRED_MESSAGES[currentOp] ?? "Ingresa cuánta plata quieres mover.";
    } else if (amountInput.validity.customError) {
        amountMessage = amountInput.validationMessage; // límite de dígitos que pone bindThousandsInput
    }
    if (amountMessage) {
        showFieldError(amountInput, amountError, amountMessage);
        firstInvalid = amountInput;
    }

    if (currentOp === "transfer_third") {
        let targetMessage = "";
        if (targetNumber.validity.valueMissing) targetMessage = "Ingresa el número de cuenta de destino.";
        else if (targetNumber.validity.patternMismatch) targetMessage = "El número de cuenta debe tener 10 dígitos.";
        if (targetMessage) {
            showFieldError(targetNumber, targetNumberError, targetMessage);
            if (!firstInvalid) firstInvalid = targetNumber;
        }
    }

    if (firstInvalid) {
        firstInvalid.focus();
        return false;
    }
    // Respaldo: cualquier otra regla del formulario sigue bloqueando como antes
    return form.checkValidity();
}

// Al escribir, el aviso de ese campo desaparece
amountInput.addEventListener("input", () => showFieldError(amountInput, amountError, ""));
targetNumber.addEventListener("input", () => showFieldError(targetNumber, targetNumberError, ""));

// Cuando envían el formulario: valido, pido confirmación, guardo y muestro el comprobante
form.addEventListener("submit", async (event) => {
    event.preventDefault(); // sin esto la página se recarga
    if (!validateFields()) {
        shake(form);
        return;
    }

    const amount = readAmount();
    const selected = activeAccounts.find(account => String(account.id) === sourceAccount.value);
    submitBtn.disabled = true;

    try {
        const { error, source, target } = await validate(selected, amount);
        if (error) {
            await Swal.fire({ icon: "warning", title: "Revisa los datos", text: error, confirmButtonColor: PINK });
            return;
        }

        const confirmed = await confirmOperation(source, target, amount);
        if (!confirmed) return;

        setLoading(true);
        const receipt = currentOp === "deposit" || currentOp === "withdrawal"
            ? await runSimpleOperation(source, amount)
            : await runTransfer(source, target, amount);

        setLoading(false); // ya terminó de guardar: el botón vuelve a la normalidad detrás del comprobante
        await showReceipt(receipt);
        showMenu();
        await loadAccounts(); // saldos nuevos en los selects
    } catch (error) {
        console.error("No se pudo completar la operación:", error);
        await Swal.fire({ icon: "error", title: "No se pudo completar la operación", text: "No se movió tu plata. Intenta de nuevo en un momento.", confirmButtonColor: PINK });
    } finally {
        setLoading(false);
    }
});

// Resumen antes de guardar: nada se mueve hasta que el usuario confirma
async function confirmOperation(source, target, amount) {
    const rows = [
        ["Operación", operationNames[currentOp]],
        ["Monto", formatMoney(amount)],
        [currentOp === "deposit" ? "A la cuenta" : "Desde", source.number],
    ];
    if (target) rows.push(["Para", target.number]);
    if (currentOp === "withdrawal") rows.push(["Dónde", withdrawMethod.selectedOptions[0].textContent]);

    const result = await Swal.fire({
        title: "¿Confirmas?",
        html: tableHtml(rows),
        showCancelButton: true,
        confirmButtonText: "Sí, confirmar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: PINK,
    });
    return result.isConfirmed;
}

// Meter o sacar plata: cambio el saldo y registro el movimiento; si el registro falla, devuelvo el saldo
async function runSimpleOperation(source, amount) {
    const previousBalance = Number(source.balance);
    const newBalance = currentOp === "deposit" ? previousBalance + amount : previousBalance - amount;
    const method = withdrawMethod.selectedOptions[0].textContent;
    const description = currentOp === "deposit" ? "Depósito" : `Retiro en ${method.toLowerCase()}`;
    const date = new Date().toISOString();

    await updateAccount(source.id, { balance: newBalance });
    try {
        await createTransaction({ accountId: source.id, type: currentOp, amount, description, targetAccount: null, balanceAfter: newBalance, date });
    } catch (error) {
        await withRetry(() => updateAccount(source.id, { balance: previousBalance })); // revierto el saldo
        throw error;
    }

    const receipt = { amount, date, rows: [["Cuenta", source.number], ["Saldo después", formatMoney(newBalance)]] };
    if (currentOp === "withdrawal") {
        receipt.rows.push(["Dónde", method], ["Código de retiro", withdrawalCode()]);
    }
    return receipt;
}

// Transferencia en 4 pasos: saldo origen → saldo destino → transfer_out → transfer_in.
// Anoto cómo deshacer cada paso; si uno falla, deshago los anteriores en orden inverso.
async function runTransfer(source, target, amount) {
    const sourceAfter = Number(source.balance) - amount;
    const targetAfter = Number(target.balance) + amount;
    const message = transferMessage.value.trim();
    const date = new Date().toISOString();
    const undo = [];

    try {
        await updateAccount(source.id, { balance: sourceAfter });
        undo.push(() => updateAccount(source.id, { balance: source.balance }));

        await updateAccount(target.id, { balance: targetAfter });
        undo.push(() => updateAccount(target.id, { balance: target.balance }));

        const out = await createTransaction({
            accountId: source.id, type: "transfer_out", amount,
            description: message || `Envío a ${target.number}`,
            targetAccount: target.number, balanceAfter: sourceAfter, date,
        });
        undo.push(() => deleteTransaction(out.id));

        await createTransaction({
            accountId: target.id, type: "transfer_in", amount,
            description: message || `Recibido de ${source.number}`,
            targetAccount: source.number, balanceAfter: targetAfter, date,
        });
    } catch (error) {
        for (const step of undo.reverse()) {
            try {
                await withRetry(step);
            } catch (undoError) {
                console.error("No se pudo deshacer un paso de la transferencia:", undoError);
            }
        }
        throw error;
    }

    const rows = [["Desde", source.number], ["Para", target.number], ["Saldo después", formatMoney(sourceAfter)]];
    if (message) rows.push(["Mensaje", message]);
    return { amount, date, rows };
}

// Reintenta una acción hasta 3 veces con una pausa corta: si el servidor se cayó un instante,
// deshacer un paso no puede rendirse al primer intento
async function withRetry(action, tries = 3) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await action();
        } catch (error) {
            if (attempt >= tries) throw error;
            await new Promise(resolve => setTimeout(resolve, 700));
        }
    }
}

// Código de 6 dígitos para retirar en cajero o sucursal (simulado)
function withdrawalCode() {
    return String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
}

// Comprobante final con todos los datos de la operación
async function showReceipt({ amount, date, rows }) {
    await Swal.fire({
        icon: "success",
        title: "¡Listo!",
        html: `<p style="font-size:1.75rem;font-weight:800;color:#200043;margin:0 0 .25rem">${formatMoney(amount)}</p>`
            + `<p style="margin:0 0 1rem;color:#6b6b80">${escapeHtml(operationNames[currentOp])} · ${formatDate(date)}</p>`
            + tableHtml(rows),
        confirmButtonText: "Entendido",
        confirmButtonColor: PINK,
    });
}

// Tabla sencilla de "dato: valor" para las alertas
function tableHtml(rows) {
    const body = rows
        .map(([label, value]) => `<tr><td style="text-align:left;padding:.25rem .5rem;color:#6b6b80">${escapeHtml(label)}</td><td style="text-align:right;padding:.25rem .5rem;font-weight:700">${escapeHtml(value)}</td></tr>`)
        .join("");
    return `<table style="width:100%;font-size:.95rem">${body}</table>`;
}

// Evita que un mensaje escrito por el usuario se interprete como HTML
function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text);
    return div.innerHTML;
}

showCards(); // cascada también al abrir la página
loadAccounts().then(() => {
    const requestedOperation = new URLSearchParams(window.location.search).get("operation");
    const allowedOperations = new Set(["deposit", "withdrawal", "transfer_third", "transfer_own"]);
    if (allowedOperations.has(requestedOperation)) {
        menu.querySelector(`[data-op="${requestedOperation}"]`)?.click();
    }
}).catch(error => {
    console.error("No se pudieron cargar las cuentas:", error);
    Swal.fire({ icon: "error", title: "No se pudieron cargar tus cuentas", text: "Revisa tu conexión y recarga la página.", confirmButtonColor: PINK });
});
