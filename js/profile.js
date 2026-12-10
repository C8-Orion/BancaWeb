import { getUserById, updateUser, getUsers } from "./api.js";
import { readSession, requireSession } from "./utils.js";

// Prueba de humo de BAN-10: se reemplaza en BAN-30.
console.info("[profile] módulo cargado");