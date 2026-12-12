// Configuración compartida por toda la aplicación.
// Cambiar la dirección del backend solo aquí conserva aisladas las pantallas.
const LOCAL_API_URL = "http://localhost:3000";
const RAILWAY_API_URL = "https://bancaweb-production.up.railway.app";
const isLocalFrontend = ["localhost", "127.0.0.1"].includes(window.location.hostname);

export const API_URL = isLocalFrontend ? LOCAL_API_URL : RAILWAY_API_URL;
export const SESSION_KEY = "bancaweb-session";
export const CURRENCY = "COP";
export const LOCALE = "es-CO";
