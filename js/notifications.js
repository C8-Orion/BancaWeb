// Avisos breves no bloqueantes: usa Notyf y ofrece un fallback accesible sin la CDN.
let notifier;

function getNotifier() {
  if (!notifier && window.Notyf) {
    notifier = new window.Notyf({
      duration: 3500,
      position: { x: "right", y: "top" },
      dismissible: true,
      ripple: false,
      types: [
        { type: "success", background: "#16865b", duration: 3000, dismissible: true },
        { type: "error", background: "#c23b52", duration: 5000, dismissible: true },
        { type: "info", background: "#4b2765", duration: 3500, dismissible: true }
      ]
    });
  }
  return notifier;
}

function notify(type, message) {
  const safeMessage = String(message ?? "").trim();
  if (!safeMessage) return;
  const current = getNotifier();
  if (current) {
    if (type === "info") current.open({ type, message: safeMessage });
    else current[type](safeMessage);
    return;
  }

  let liveRegion = document.querySelector("#app-live-notification");
  if (!liveRegion) {
    liveRegion = document.createElement("div");
    liveRegion.id = "app-live-notification";
    liveRegion.className = "app-live-notification";
    liveRegion.setAttribute("role", type === "error" ? "alert" : "status");
    liveRegion.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
    document.body.append(liveRegion);
  }
  liveRegion.textContent = safeMessage;
  liveRegion.dataset.type = type;
  liveRegion.hidden = false;
  window.clearTimeout(notify.timeout);
  notify.timeout = window.setTimeout(() => { liveRegion.hidden = true; }, 3500);
}

export const notifySuccess = (message) => notify("success", message);
export const notifyError = (message) => notify("error", message);
export const notifyInfo = (message) => notify("info", message);
