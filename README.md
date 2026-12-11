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
- Levantar la web y la API simulada local: `npm run dev`.
- Abrir `http://localhost:8080`.

La web queda en el puerto 8080 y la API simulada en el puerto 3000. JSON Server usa la versión fija `0.17.4` en `api/package.json`, porque la guía requiere mantener estable el comportamiento de sus filtros.

## Módulos opcionales

- **Gráfica de ingresos y gastos:** Chart.js `4.6.3`, cargado desde jsDelivr en el dashboard. Agrupa movimientos de los últimos seis meses en ingresos y gastos. Day.js `1.11.23` normaliza fechas de filtros, reportes, edad y gráfica usando la configuración local en español.
- **Exportación del extracto:** el historial descarga PDF con jsPDF `2.5.2`, CSV UTF-8 y Excel `.xlsx` con SheetJS `0.20.3`, respetando los filtros activos.
- **Avisos y confirmaciones:** SweetAlert2 `11.26.26` mantiene confirmaciones y errores que requieren atención; Notyf `3.10.0` muestra resultados breves como cambios guardados, acciones completadas y archivos descargados.
- **Iconos y transiciones:** los iconos de Lucide `1.90.0` se sirven desde un sprite SVG local para evitar una descarga grande de JavaScript. Animate.css `4.1.1` aplica entradas suaves en las vistas de la aplicación; el landing limita el movimiento al celular y a las barras de su gráfica. Ambos respetan `prefers-reduced-motion`.
- **Simulador de crédito y CDT:** calcula cuota fija con tasa efectiva anual y rendimiento compuesto por días; es ilustrativo y no persiste datos.
- **Bolsillos y metas:** JSON Server persiste el objetivo, el avance registrado, el usuario y la fecha opcional. Los aportes son de demostración y no debitan cuentas ni generan transacciones.
- **Pago de servicios:** el catálogo vive en `services` dentro de `db.json`. Un pago reduce una cuenta activa y crea un egreso `service_payment`; como JSON Server no soporta transacciones atómicas, el frontend intenta restaurar el saldo si falla la creación del movimiento.
- **Panel de administración:** el usuario con rol `admin` puede listar y buscar clientes, bloquearlos o desbloquearlos, y consultar todas las transacciones. El panel actualiza sus datos automáticamente cada cinco segundos.
- **Acceso de demostración:** el rol se valida desde el frontend y JSON Server no ofrece autorización de servidor; usa únicamente los datos ficticios incluidos.
- **Modo oscuro:** el control está disponible en las pantallas de la aplicación y de acceso. La preferencia se guarda en `localStorage` y usa los mismos tokens semánticos de Tailwind con valores adaptados al tema.

## Publicar la API en Railway

GitHub Pages solo sirve el frontend estático; necesita una API pública para leer y guardar datos. Railway aloja esa API para que las personas que visitan GitHub Pages no tengan que iniciar el servidor en sus equipos. El backend continúa usando JSON Server, acorde con el alcance académico.

1. En Railway, conecta el repositorio y selecciona la rama integrada que quieras desplegar (recomendado: `main`).
2. En el servicio, abre **Settings → Build → Root Directory** y establece `/api`.
3. Deja que Railway detecte la instalación de dependencias. Usa `npm start` como Start Command.
4. En **Settings → Networking → Public Networking**, genera un dominio público. El dominio configurado para este proyecto es `https://bancaweb-production.up.railway.app`.
5. `js/config.js` selecciona `http://localhost:3000` en desarrollo local y `https://bancaweb-production.up.railway.app` en el frontend desplegado.
6. Confirma y publica los cambios del frontend. GitHub Pages servirá las páginas estáticas y estas consultarán la API alojada en Railway.

Railway asigna el puerto mediante `PORT`; `api/server.js` lo lee y escucha en `0.0.0.0`. Si necesitas que los cambios al JSON sobrevivan a redeploys, adjunta un Volume al servicio con un punto de montaje. El servidor usa `RAILWAY_VOLUME_MOUNT_PATH` cuando existe y copia allí la semilla la primera vez. Sin Volume, el almacenamiento del contenedor puede reiniciarse al desplegar de nuevo.

La API demo no tiene autenticación de servidor y JSON Server permite operaciones de escritura; solo se debe exponer información ficticia. No usar datos personales ni bancarios reales.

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

TailwindCSS es el sistema principal para layout, espaciado, tipografía, color y estados responsive. La paleta compartida está en `tailwind.config.cjs` bajo `nequi.*`; utilízala con clases como `bg-nequi-purple`, `text-nequi-ink` y `border-nequi-border`. `css/styles.css` queda para variables de marca y detalles visuales propios que no encajan bien en utilidades.

Después de cambiar o agregar clases Tailwind, ejecuta `npm run build:css`. El CSS se genera minificado en `css/tailwind-built.css`; debe publicarse junto con el HTML para que GitHub Pages pueda cargar las utilidades. Las vistas cargan primero Tailwind y luego `styles.css` para que los ajustes específicos tengan prioridad. Las bibliotecas del frontend se fijan a versiones concretas en las etiquetas CDN de las páginas que las utilizan; hace falta conexión a internet para cargarlas.

## Contrato de datos

- **`users`**: `id`, `name`, `document`, `birthDate` (`YYYY-MM-DD`), `email`, `phone`, `password`, `role`, `createdAt` y `status` (`active` o `blocked`, opcional; si falta se muestra como activo). IDs numéricos. El usuario demo menor de edad existe solo para probar la validación; el flujo de registro no debe crear usuarios menores.
- **`pockets`**: `id`, `userId`, `name`, `targetAmount`, `savedAmount`, `dueDate` (fecha `YYYY-MM-DD` o `null`) y `createdAt`. Módulo opcional de seguimiento; no mueve saldos de `accounts`.
- **`services`**: `id`, `name`, `category`, `referenceLabel`. Catálogo ficticio para el pago de servicios.
- **`accounts`**: `id`, `userId`, `number`, `type` (`savings` o `checking`), `balance` (número en COP), `status` (`active` o `blocked`), `createdAt`.
- **`transactions`**: `id`, `accountId`, `type` (`deposit`, `withdrawal`, `transfer_in`, `transfer_out`, `service_payment`), `amount` (positivo en COP; apertura en cero solo para el asiento semilla de apertura), `description`, `targetAccount` (número de cuenta o `null`), `balanceAfter`, `date` (ISO 8601).

Cada cuenta pertenece a un usuario mediante `userId`. Los movimientos se consultan por `accountId`; para el historial de un usuario se obtienen sus cuentas y luego los movimientos de esas cuentas. `js/api.js` centraliza las funciones de lectura y escritura para que las vistas no usen `fetch` directamente.

Demo cliente: `laura@demo.com` / `Demo1234*`. Demo administrador: `admin@bancaweb.demo` / `Admin1234*`. El servidor agrega de forma idempotente la cuenta administradora al iniciar, también cuando el volumen de Railway ya contiene una base de datos. El historial de la cuenta de ahorros de Laura tiene más de 10 movimientos ficticios para poder recorrer y revisar la paginación. Para validar el bloqueo de cuenta se puede usar `mateo@demo.com` / `Demo1234*` (tiene una cuenta bloqueada). El registro menor corresponde a `menor@demo.com`.

## Convenciones de integración

1. Cada persona trabaja en su rama asignada. Después de que el equipo integre y publique esta base en `main`, incorporar sus cambios con `git fetch origin`, `git switch feature/nombre-rama` y `git merge origin/main`.
2. Respetar el contrato de `db.json` descrito arriba. Si se agrega o cambia un campo/colección, comunicarlo al equipo y documentarlo aquí.
3. No agregar `fetch` directamente en pantallas. Ampliar `js/api.js` con una función exportada reutilizable y reportar al equipo la firma acordada.
4. Usar `readSession()` / `saveSession()` / `clearSession()` de `js/utils.js`; guardar en sesión solo identidad necesaria, nunca la contraseña.
5. Mantener funciones comunes en `js/utils.js` y estilos de marca compartidos en `css/styles.css`. Avisar antes de cambiar un archivo compartido.
6. Hacer commits pequeños y descriptivos y abrir Pull Request hacia `main` para revisión e integración.

### Funciones API acordadas

`js/api.js` exporta `getUsers`, `getUserById`, `createUser`, `updateUser`, `getAccounts`, `getAccountById`, `getAccountByNumber`, `createAccount`, `updateAccount`, `getTransactions`, `createTransaction`, `deleteTransaction`, `getAccountsByUser` y `getTransactionsByUser`. Cada persona puede agregar métodos allí para evitar duplicar llamadas HTTP.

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
