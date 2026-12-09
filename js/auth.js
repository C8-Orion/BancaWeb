import { getUsers, createUser } from "./api.js";
import { calculateAge, readSession, saveSession, clearSession, requireSession } from "./utils.js";

// Prueba de humo de BAN-10: se elimina cuando entre la lógica real en BAN-13.
console.info("[auth] módulo cargado", { sesion: readSession() });