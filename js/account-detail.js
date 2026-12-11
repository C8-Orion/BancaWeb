// Conserva las URL antiguas y abre el detalle dentro de la vista actual de cuentas.
const accountId = new URLSearchParams(window.location.search).get("id") || window.location.hash.slice(1);
const destination = accountId
  ? `./accounts.html#${encodeURIComponent(accountId)}`
  : "./accounts.html";

window.location.replace(destination);
