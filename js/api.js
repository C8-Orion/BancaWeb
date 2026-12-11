import { API_URL } from "./config.js";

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

function queryString(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, value);
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export const getUsers = (filters) => request(`/users${queryString(filters)}`);
export const getUserById = (id) => request(`/users/${encodeURIComponent(id)}`);
export const createUser = (user) => request("/users", { method: "POST", body: JSON.stringify(user) });
export const updateUser = (id, changes) => request(`/users/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) });

export const getPockets = (filters) => request(`/pockets${queryString(filters)}`);
export const createPocket = (pocket) => request("/pockets", { method: "POST", body: JSON.stringify(pocket) });
export const updatePocket = (id, changes) => request(`/pockets/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) });
export const getServices = () => request("/services");

export const getAccounts = (filters) => request(`/accounts${queryString(filters)}`);
export const getAccountById = (id) => request(`/accounts/${encodeURIComponent(id)}`);
export const getAccountByNumber = async (number) => {
  const accounts = await getAccounts({ number });
  return accounts[0] ?? null;
};
export const createAccount = (account) => request("/accounts", { method: "POST", body: JSON.stringify(account) });
export const updateAccount = (id, changes) => request(`/accounts/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) });

export const getTransactions = (filters) => request(`/transactions${queryString(filters)}`);
export const createTransaction = (transaction) => request("/transactions", { method: "POST", body: JSON.stringify(transaction) });
export const deleteTransaction = (id) => request(`/transactions/${encodeURIComponent(id)}`, { method: "DELETE" });

export async function getAccountsByUser(userId) {
  return getAccounts({ userId });
}

export async function getTransactionsByUser(userId) {
  const accounts = await getAccountsByUser(userId);
  const transactionsByAccount = await Promise.all(accounts.map(({ id }) => getTransactions({ accountId: id })));
  return transactionsByAccount.flat().sort((a, b) => new Date(b.date) - new Date(a.date));
}
