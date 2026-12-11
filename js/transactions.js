const menu = document.getElementById("operation-menu");
const screen = document.getElementById("operation-screen");
const backBtn = document.getElementById("back-btn");
const operationTitle = document.getElementById("operation-title");

menu.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const op = button.dataset.op;
    menu.hidden = true;
    screen.hidden = false;
    operationTitle.textContent = op
});
backBtn.addEventListener("click", () => {
    menu.hidden = false;
    screen.hidden = true;
    operationTitle.textContent = "";
});