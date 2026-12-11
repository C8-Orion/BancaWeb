// js/pin-input.js
// Entrada de PIN de 4 casillas (estilo Nequi): cada casilla recibe un dígito, el foco avanza solo,
// pegar un PIN reparte los dígitos y, al completarse, se emite el evento "pin-complete".
//
// HTML esperado (ver registro.html y login.html):
//   <div data-pin-group>
//     <input type="hidden" name="password">                    <- guarda el PIN completo; es el que lee el formulario
//     <input data-pin-digit data-pin-for="password" ...> x4    <- casillas visibles
//   </div>

export const PIN_LENGTH = 4;

const onlyDigits = (text) => text.replace(/\D/g, ""); // quita todo lo que no sea número

// Activa todos los grupos de PIN que haya en la página
export function initPinInputs(root = document) {
  root.querySelectorAll("[data-pin-group]").forEach(setupPinGroup);
}

// Vacía las casillas y deja el cursor en la primera (p. ej. tras un PIN incorrecto)
export function resetPin(form, fieldName) {
  const hidden = form.elements[fieldName];
  const group = hidden.closest("[data-pin-group]");
  group.querySelectorAll("[data-pin-digit]").forEach((box) => { box.value = ""; });
  hidden.value = "";
  group.querySelector("[data-pin-digit]").focus();
}

function setupPinGroup(group) {
  const boxes = [...group.querySelectorAll("[data-pin-digit]")];
  const hidden = group.querySelector('input[type="hidden"]');

  // Junta las casillas en el campo oculto. Avisa a la validación en vivo y,
  // cuando el PIN pasa de incompleto a completo, emite "pin-complete" (una sola vez).
  function sync() {
    const wasComplete = hidden.value.length === PIN_LENGTH;
    hidden.value = boxes.map((box) => box.value).join("");
    hidden.dispatchEvent(new Event("input", { bubbles: true }));
    if (hidden.value.length === PIN_LENGTH && !wasComplete) {
      group.dispatchEvent(new CustomEvent("pin-complete", { bubbles: true }));
    }
  }

  // Reparte dígitos desde la casilla "start" y mueve el foco a la siguiente libre
  function fillFrom(start, digits) {
    digits.slice(0, boxes.length - start).split("").forEach((digit, offset) => {
      boxes[start + offset].value = digit;
    });
    boxes[Math.min(start + digits.length, boxes.length - 1)].focus();
    sync();
  }

  boxes.forEach((box, index) => {
    // Al entrar en una casilla se selecciona su contenido: escribir lo reemplaza
    box.addEventListener("focus", () => box.select());

    // Escribir (o autocompletar): solo cuentan los números; el foco avanza solo
    box.addEventListener("input", () => {
      const digits = onlyDigits(box.value);
      box.value = "";
      if (digits) fillFrom(index, digits);
      else sync(); // se escribió algo que no es número: la casilla queda vacía
    });

    box.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && !box.value && index > 0) {
        // Borrar en una casilla vacía retrocede y borra la anterior
        event.preventDefault();
        boxes[index - 1].value = "";
        boxes[index - 1].focus();
        sync();
      } else if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        boxes[index - 1].focus();
      } else if (event.key === "ArrowRight" && index < boxes.length - 1) {
        event.preventDefault();
        boxes[index + 1].focus();
      }
    });

    // Pegar: un PIN completo pegado en cualquier casilla se reparte desde la primera
    box.addEventListener("paste", (event) => {
      event.preventDefault();
      const digits = onlyDigits(event.clipboardData.getData("text"));
      if (digits) fillFrom(digits.length >= boxes.length ? 0 : index, digits);
    });
  });
}