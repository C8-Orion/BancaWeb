# BancaWeb · Somos Orion

Prototipo académico de banca digital con una experiencia web inspirada en la organización móvil de Nequi. Es un ejercicio independiente, no es un producto ni un canal oficial de Nequi. No ingresar datos bancarios reales; todos los datos incluidos son ficticios.

## Integrantes y módulos

| Integrante | Alcance | Rama |
|---|---|---|
| David | M1 Autenticación y M6 Perfil | `feature/autenticacion-usuarios` |
| Arley | M2 Dashboard y M3 Cuentas | `feature/dashboard-cuentas` |
| Emanuel | M4 Operaciones y transacciones | `feature/operaciones-transacciones` |
| Yerson | M5 Historial e integración | `feature/historial-reportes` |

## Requisitos y arranque

- Node.js y npm instalados.
- Terminal 1, en la raíz del repositorio: `npm install`.
- Terminal 2, en la raíz del repositorio: `npm --prefix api install`.
- Generar el CSS de utilidades: `npm run build:css`.
- Levantar la web y JSON Server: `npm run dev`.
- Abrir `http://localhost:8080`.

La web queda en el puerto 8080 y la API simulada en el puerto 3000. JSON Server usa la versión fija `0.17.4` en `api/package.json`, porque la guía requiere mantener estable el comportamiento de sus filtros.

## Estructura compartida

```text
api/db.json             Datos ficticios de prueba
css/styles.css          Tokens de marca y componentes base responsive
css/tailwind.css        Entrada de TailwindCSS
js/config.js            URL del backend, sesión y formato regional
js/api.js               Todas las peticiones HTTP al backend
js/utils.js             Sesión, edad, montos y fechas
pages/                  Vistas de cada módulo
```

Tailwind está configurado en `tailwind.config.cjs`. Los colores `nequi.purple`, `nequi.pink`, `nequi.lilac` y `nequi.coral` son referencias de marca para el prototipo. Los estilos propios y tokens compartidos están en `css/styles.css`.

## Contrato de datos

- **`users`**: `id`, `name`, `document`, `birthDate` (`YYYY-MM-DD`), `email`, `phone`, `password`, `role`, `createdAt`. IDs numéricos. El usuario demo menor de edad existe solo para probar la validación; el flujo de registro no debe crear usuarios menores.
- **`accounts`**: `id`, `userId`, `number`, `type` (`savings` o `checking`), `balance` (número en COP), `status` (`active` o `blocked`), `createdAt`.
- **`transactions`**: `id`, `accountId`, `type` (`deposit`, `withdrawal`, `transfer_in`, `transfer_out`), `amount` (positivo en COP; apertura en cero solo para el asiento semilla de apertura), `description`, `targetAccount` (número de cuenta o `null`), `balanceAfter`, `date` (ISO 8601).

Cada cuenta pertenece a un usuario mediante `userId`. Los movimientos se consultan por `accountId`; para el historial de un usuario se obtienen sus cuentas y luego los movimientos de esas cuentas. `js/api.js` centraliza las funciones de lectura y escritura para que las vistas no usen `fetch` directamente.

Demo de ingreso: `laura@demo.com` / `Demo1234*`. El historial de la cuenta de ahorros de Laura tiene más de 10 movimientos ficticios para poder recorrer y revisar la paginación. Para validar el bloqueo de cuenta se puede usar `mateo@demo.com` / `Demo1234*` (tiene una cuenta bloqueada). El registro menor corresponde a `menor@demo.com`.

## Convenciones de integración

1. Cada persona trabaja en su rama asignada. Después de que el equipo integre y publique esta base en `main`, incorporar sus cambios con `git fetch origin`, `git switch feature/nombre-rama` y `git merge origin/main`.
2. Respetar el contrato de `db.json` descrito arriba. Si se agrega o cambia un campo/colección, comunicarlo al equipo y documentarlo aquí.
3. No agregar `fetch` directamente en pantallas. Ampliar `js/api.js` con una función exportada reutilizable y reportar al equipo la firma acordada.
4. Usar `readSession()` / `saveSession()` / `clearSession()` de `js/utils.js`; guardar en sesión solo identidad necesaria, nunca la contraseña.
5. Mantener funciones comunes en `js/utils.js` y estilos de marca compartidos en `css/styles.css`. Avisar antes de cambiar un archivo compartido.
6. Hacer commits pequeños y descriptivos y abrir Pull Request hacia `main` para revisión e integración.

### Funciones API acordadas

`js/api.js` exporta `getUsers`, `getUserById`, `createUser`, `updateUser`, `getAccounts`, `getAccountById`, `getAccountByNumber`, `createAccount`, `updateAccount`, `getTransactions`, `createTransaction`, `getAccountsByUser` y `getTransactionsByUser`. Cada persona puede agregar métodos allí para evitar duplicar llamadas HTTP.

## Operaciones con varias peticiones

JSON Server no tiene transacciones atómicas. Una transferencia debe validar primero titularidad, estado y saldo; luego actualizar saldo de origen y destino y registrar los dos movimientos (`transfer_out` y `transfer_in`). Si alguna petición falla después de otra, el flujo debe intentar compensar los cambios ya aplicados y mostrar un error claro. Este límite es propio de la API simulada y se documenta para la demo.

## Cambiar de backend

Modificar únicamente `API_URL` en `js/config.js`. Las pantallas usan las funciones de `js/api.js`, por lo que no contienen direcciones del servidor.

## Guía visual

La referencia es la experiencia móvil de Nequi adaptada a web: navegación breve, acciones directas, saldos destacados y movimientos claros. El prototipo usa morado profundo (`#200043`), fucsia (`#da0081`), lila claro (`#f3eafa`) y coral (`#ff5277`), con tipografía de sistema para mantener una carga ligera. La interfaz debe seguir siendo usable desde 360 px hasta escritorio. No se copian credenciales, logos oficiales ni datos reales.

## Plan de ramas y sprints

- **Sprint 1:** configuración, identidad visual, API simulada y autenticación (M1).
- **Sprint 2:** Dashboard (M2), Cuentas (M3) y Operaciones (M4).
- **Sprint 3:** Historial (M5), Perfil (M6), pulido, documentación y entregables.

El equipo conserva las capturas de Jira por sprint, prepara la demo y redacta la retrospectiva como entregables separados.
