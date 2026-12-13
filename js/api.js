// Capa única de acceso HTTP: las pantallas llaman estas funciones y no usan fetch.
import { API_URL } from "./config.js";

// Ejecuta una petición JSON, aplica encabezados comunes y convierte errores HTTP en excepciones.
async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers }
  });
  if (!response.ok) {
    const message = `Error ${response.status}: no se pudo completar la solicitud`;
    throw new Error(message);
  }
  if (response.status === 204) return null;
  return response.json();
}

// Convierte filtros opcionales en una consulta segura para JSON Server.
function queryString(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, value);
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

// Usuarios y sesión de demostración.
export const getUsers = (filters) => request(`/users${queryString(filters)}`);
export const getUserById = (id) => request(`/users/${encodeURIComponent(id)}`);
export const createUser = (user) => request("/users", { method: "POST", body: JSON.stringify(user) });
export const updateUser = (id, changes) => request(`/users/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) });

// Metas de ahorro y catálogo ficticio de servicios.
export const getPockets = (filters) => request(`/pockets${queryString(filters)}`);
export const createPocket = (pocket) => request("/pockets", { method: "POST", body: JSON.stringify(pocket) });
export const updatePocket = (id, changes) => request(`/pockets/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) });
export const deletePocket = (id) => request(`/pockets/${encodeURIComponent(id)}`, { method: "DELETE" });
export const getCloseRequests = (filters) => request(`/closeRequests${queryString(filters)}`);
export const createCloseRequest = (closeRequest) => request("/closeRequests", { method: "POST", body: JSON.stringify(closeRequest) });
export const updateCloseRequest = (id, changes) => request(`/closeRequests/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) });
export const deleteCloseRequest = (id) => request(`/closeRequests/${encodeURIComponent(id)}`, { method: "DELETE" });
export const getServices = () => request("/services");

// Cuentas propias y búsqueda de cuenta destino por número.
export const getAccounts = (filters) => request(`/accounts${queryString(filters)}`);
export const getAccountById = (id) => request(`/accounts/${encodeURIComponent(id)}`);
export const getAccountByNumber = async (number) => {
  const accounts = await getAccounts({ number });
  return accounts[0] ?? null;
};
export const createAccount = (account) => request("/accounts", { method: "POST", body: JSON.stringify(account) });
export const updateAccount = (id, changes) => request(`/accounts/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) });

// Movimientos; cada función se mantiene aquí para no duplicar rutas en las vistas.
export const getTransactions = (filters) => request(`/transactions${queryString(filters)}`);
export const createTransaction = (transaction) => request("/transactions", { method: "POST", body: JSON.stringify(transaction) });
export const deleteTransaction = (id) => request(`/transactions/${encodeURIComponent(id)}`, { method: "DELETE" });

export async function getAccountsByUser(userId) {
  // JSON Server filtra por userId y devuelve únicamente las cuentas del cliente.
  return getAccounts({ userId });
}

export async function getTransactionsByUser(userId) {
  // Primero resolvemos las cuentas y luego combinamos sus movimientos más recientes.
  const accounts = await getAccountsByUser(userId);
  const transactionsByAccount = await Promise.all(accounts.map(({ id }) => getTransactions({ accountId: id })));
  return transactionsByAccount.flat().sort((a, b) => new Date(b.date) - new Date(a.date));
}
