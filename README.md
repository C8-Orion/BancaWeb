# BancaWeb — Somos Orion

Prototipo académico de banca digital con una experiencia web inspirada en la organización móvil de Nequi. BancaWeb es un proyecto independiente; no es un producto, canal ni sitio oficial de Nequi. Todos los usuarios, cuentas, operaciones y valores son ficticios. **No ingreses datos reales.**

- Repositorio: [C8-Orion/BancaWeb](https://github.com/C8-Orion/BancaWeb)
- Demo web: [c8-orion.github.io/BancaWeb](https://c8-orion.github.io/BancaWeb/)
- API de demostración: `https://bancaweb-production.up.railway.app`

## Equipo y módulos

| Integrante | Módulos | Rama de trabajo |
|---|---|---|
| David | M1 Autenticación y M6 Perfil | `feature/autenticacion-usuarios` |
| Arley | M2 Dashboard y M3 Cuentas | `feature/dashboard-cuentas` |
| Emanuel | M4 Operaciones y transacciones | `feature/operaciones-transacciones` |
| Yerson | M5 Historial e integración | `feature/historial-reportes` |
| Equipo | Módulos opcionales e integración | `optional/modulos-opcionales` |

## Requisitos

- Node.js y npm.
- Navegador moderno con soporte para módulos ES.
- Conexión a internet para las bibliotecas que se cargan desde CDN.

## Instalación y ejecución local

Desde la raíz del repositorio:

```bash
npm install
npm --prefix api install
npm run build:css
npm run dev
```

Abre `http://localhost:8080`. El comando `npm run dev` inicia la web en el puerto `8080` y JSON Server en el `3000`.

Para ejecutar cada proceso por separado:

```bash
npm run serve:web
npm run serve:api
```

La API de desarrollo usa `api/db.json` y puede modificarlo al realizar registros u operaciones. Para volver a la semilla original, detén los servidores y restaura el archivo con Git:

```bash
git restore api/db.json
```

Ese comando descarta cambios locales hechos en la base de demostración; conserva primero cualquier dato que necesites.

### Scripts disponibles

| Comando | Para qué sirve |
|---|---|
| `npm run dev` | Inicia juntos el sitio local y JSON Server de desarrollo. |
| `npm run serve:web` | Sirve los archivos estáticos en el puerto 8080. |
| `npm run serve:api` | Inicia JSON Server en el puerto 3000 con `api/db.json`. |
| `npm run build:css` | Genera el CSS de Tailwind en `css/tailwind-built.css`. |
| `npm --prefix api start` | Inicia el servidor API pensado para Railway y usa `PORT`. |

Las dependencias directas están fijadas en los `package.json` y sus archivos de bloqueo. JSON Server es `0.17.4`; se conserva esa versión para que los filtros REST mantengan el comportamiento esperado.

## Inicio de sesión de demostración

El acceso utiliza **correo y PIN de cuatro dígitos**. Los registros ficticios locales usan:

| Perfil | Correo | PIN | Uso |
|---|---|---:|---|
| Cliente | `laura@demo.com` | `1234` | Dashboard, cuentas, movimientos, operaciones, historial y perfil. |
| Cliente | `mateo@demo.com` | `1234` | Tiene una cuenta bloqueada para revisar las restricciones. |
| Administrador | `admin@bancaweb.demo` | `5678` | Panel de administración. |
| Registro menor de edad | `menor@demo.com` | `1234` | Solo sirve para demostrar el caso de edad mínima; no se crea mediante el registro público. |

El API local agrega al administrador si no existe. Si la base persistente contiene la contraseña larga anterior `Admin1234*`, el inicio de `api/server.js` la migra una sola vez al PIN documentado `5678`. Los datos de una base persistente externa no se reemplazan por la semilla local.

## Funcionalidad

### Módulos requeridos

- **M1 — Autenticación:** registro con nombre, documento, fecha de nacimiento, correo, teléfono y PIN; valida campos, mayoría de edad y duplicados. Los menores reciben una indicación para acercarse a la oficina más cercana y no se envía una petición de registro. El inicio valida contra la API y dirige según el rol. El cierre de sesión solicita confirmación.
- **M2 — Dashboard:** saldo total, cuentas propias, últimos cinco movimientos, accesos rápidos y gráfica mensual de ingresos y egresos.
- **M3 — Cuentas:** listado, apertura de cuentas de ahorros o corriente, número generado automáticamente, consulta de detalle, bloqueo/desbloqueo y solicitud de cierre con aprobación administrativa. El cierre requiere saldo cero y conserva el historial.
- **M4 — Operaciones:** depósitos, retiros, transferencias entre cuentas propias y transferencias a terceros. Valida montos, saldo, cuentas y bloqueos; pide confirmación y presenta comprobante.
- **M5 — Historial:** movimientos de las cuentas del cliente autenticado; filtros combinables por cuenta, tipo y fechas; máximo diez movimientos por página; importes en COP; exportación a PDF, CSV y XLSX.
- **M6 — Perfil:** consulta y edición de nombre, fecha de nacimiento, correo y teléfono (la fecha no puede ser futura ni dejar al titular como menor de edad). El documento no se edita. El cambio de PIN valida el PIN actual, el formato y la confirmación.

### Módulos opcionales

- **Administración:** listado y búsqueda de clientes, bloqueo/desbloqueo, revisión de solicitudes de cierre y consulta global de movimientos con filtros.
- **Pagos de servicios:** catálogo en la API, descuento de cuenta activa y registro de egreso.
- **Bolsillos y metas:** objetivos por usuario con fecha futura; los aportes descuentan una cuenta activa, los retiros devuelven dinero a una cuenta y ambos registran movimiento. Al borrar una meta, su saldo se devuelve antes de eliminarla.
- **Simulador de crédito y CDT:** estimaciones ilustrativas calculadas en el navegador; no se guardan.
- **Modo oscuro:** preferencia guardada en `localStorage`.

## Arquitectura y organización

```text
api/
  db.json                 Semilla con usuarios, cuentas, transacciones, metas y catálogo
  server.js               Servidor Node para Railway y semilla del administrador
css/
  styles.css              Tokens de marca, componentes propios y reglas responsive
  tailwind.css            Entrada de Tailwind y estilos base de la aplicación
  tailwind-built.css      CSS generado que consumen las páginas publicadas
js/
  api.js                  Única capa de peticiones HTTP
  config.js               URL de API, sesión y formato regional
  utils.js                Sesión, edad, fechas e importes compartidos
  auth.js                 Validación, registro e inicio de sesión
  guard.js                Control de acceso por sesión y rol en la interfaz
  account-helpers.js      Funciones compartidas de cuentas y usuarios
  account-detail.js       Redirección de compatibilidad al detalle actual
  dashboard.js            Resumen y gráfica
  accounts.js             Lista, apertura, detalle y estado de las cuentas
  transactions.js         Validaciones, saldos, movimientos y comprobantes
  history.js              Filtros, paginación y exportación
  profile.js              Perfil y cambio de PIN
  admin.js                Panel administrativo
  services.js             Pago simulado de servicios
  pockets.js              Metas de ahorro
  simulator.js            Cálculos ilustrativos de crédito y CDT
pages/                    Vistas HTML de los módulos
assets/lucide.svg         Sprite local de iconos Lucide
index.html                Landing público
```

El HTML aporta la estructura semántica. TailwindCSS es el sistema principal de utilidades para layout, espaciado, color y adaptación de pantalla. `css/styles.css` define tokens de marca y componentes específicos que complementan Tailwind. Los comentarios del CSS agrupan sus reglas por responsabilidad.

Después de agregar clases Tailwind, ejecuta `npm run build:css`. `tailwind-built.css` es un artefacto generado que debe mantenerse junto con las páginas estáticas para que GitHub Pages pueda cargarlas. No se edita manualmente: los cambios se hacen en `css/tailwind.css`, `tailwind.config.cjs` o en las clases HTML y luego se recompila.

## Stack tecnológico

| Área | Herramienta | Uso en el proyecto |
|---|---|---|
| Estructura | HTML5 semántico | Formularios, navegación, tablas, secciones y contenido accesible. |
| Estilos | TailwindCSS 3.4.17 y CSS | Diseño responsive, tokens de marca, tema y componentes compartidos. |
| Lógica | JavaScript ES Modules | Módulos nativos, `async`/`await` y consumo de la API. No se usan React, Vue ni Angular. |
| API simulada | JSON Server 0.17.4 | Recursos REST basados en `api/db.json`. |
| Confirmaciones | SweetAlert2 11.26.26 | Confirmar acciones y presentar errores o resultados importantes. |
| Animaciones | Animate.css 4.1.1 | Entrada y feedback visual; el movimiento se reduce si el sistema lo solicita. |
| Gráficas | Chart.js 4.6.3 | Ingresos y egresos por mes en el dashboard. |
| Fechas | Day.js 1.11.23 | Fechas locales, edad, rangos de filtros y periodos de la gráfica. |
| Iconos | Lucide 1.90.0 | Sprite SVG local para evitar una biblioteca de iconos pesada en ejecución. |
| Avisos | Notyf 3.10.0 | Notificaciones breves; hay una región accesible de respaldo. |
| Exportación | jsPDF 2.5.2 y SheetJS 0.20.3 | Extractos PDF, CSV y XLSX. |
| Control de versiones | Git y GitHub | Ramas de trabajo e integración del equipo. |
| Gestión | Jira Software | Tablero, épicas y sprints del equipo. |

Las bibliotecas de interfaz se cargan desde CDN con versiones fijadas en el HTML de las vistas que las usan.

## Fechas e importes

- El formato regional compartido es `es-CO` y la moneda es COP.
- Los saldos y operaciones se muestran con separador colombiano de miles y sin decimales.
- Los campos de dinero aplican puntos mientras se escribe y eliminan esos separadores antes de calcular o guardar.
- Las fechas de movimiento se guardan en ISO 8601; las fechas de nacimiento y meta se almacenan como `YYYY-MM-DD`.
- `js/utils.js` centraliza `formatDate`, `formatMoney`, `formatThousands`, `parseMoneyInput` y `bindThousandsInput`.
- Todas las páginas usan el idioma `es-CO`; los controles de fecha mantienen el selector nativo del navegador, con estilos y foco unificados.

## Modelo de datos

| Recurso | Campos principales | Propósito |
|---|---|---|
| `users` | `id`, `name`, `document`, `birthDate`, `email`, `phone`, `password`, `role`, `status`, `createdAt` | Clientes y administrador de demostración. `password` contiene el PIN ficticio de cuatro cifras en esta versión. |
| `accounts` | `id`, `userId`, `number`, `type`, `balance`, `status`, `createdAt` | Cuentas propias, tipo `savings`/`checking`, saldo entero en COP y estado. |
| `transactions` | `id`, `accountId`, `type`, `amount`, `description`, `targetAccount`, `balanceAfter`, `date` | Depósitos, retiros, transferencias y pagos. Transferencias generan asiento de origen y destino. |
| `services` | `id`, `name`, `category`, `referenceLabel` | Catálogo de servicios ficticios. |
| `pockets` | `id`, `userId`, `name`, `targetAmount`, `savedAmount`, `dueDate`, `createdAt` | Metas con saldo separado, fondeado y retirado desde cuentas propias. La fecha objetivo, si se indica, debe ser futura. |
| `closeRequests` | `id`, `accountId`, `userId`, `status`, `previousStatus`, `requestedAt`, `resolvedAt` | Solicitudes de cierre pendientes, aprobadas o rechazadas; el administrador cierra cuentas sin borrar su historial. |

Los tipos actuales de movimiento son `deposit`, `withdrawal`, `transfer_in`, `transfer_out` y `service_payment`. Los importes de movimientos se guardan positivos; el tipo define si se trata de ingreso o egreso. La apertura de una cuenta puede tener un asiento semilla por valor cero.

La semilla incluye cuatro usuarios, cinco cuentas y 22 transacciones. Cumple los mínimos del proyecto (tres usuarios, cinco cuentas y quince transacciones) e incluye movimientos suficientes para recorrer la paginación.

## Cómo se conectan las vistas con la API

La URL se decide en `js/config.js`: `localhost` y `127.0.0.1` usan `http://localhost:3000`; el sitio publicado usa la URL de Railway. `js/api.js` es la única capa con `fetch`; las páginas importan sus funciones. Para cambiar de backend, modifica únicamente la URL correspondiente en `js/config.js`.

Funciones como `getAccountsByUser(userId)` y `getTransactionsByUser(userId)` resuelven los recursos relacionados. Las vistas de cliente usan esas funciones para limitar la presentación a las cuentas de su sesión. El panel de administración carga clientes y movimientos globales.

### Límite de consistencia de JSON Server

JSON Server no soporta transacciones atómicas. Una transferencia actualiza las cuentas y registra los movimientos con peticiones separadas. `transactions.js`, `services.js` y `pockets.js` intentan compensar cambios previos si una petición posterior falla. Esta estrategia reduce inconsistencias para una demo; no reemplaza una transacción de base de datos real.

## Seguridad y límites académicos

Este repositorio es demostrativo, no una banca real. JSON Server no aplica permisos de servidor y el PIN se almacena en texto plano. La protección de sesión y rol ocurre en el navegador, por lo que puede modificarse desde las herramientas de desarrollo. Railway expone la API de demo y puede aceptar escrituras. **Usa solo la semilla ficticia; nunca cargues datos personales o bancarios reales.**

El bloqueo de cuenta y usuario sirve para presentar el flujo académico. Un backend productivo debe autenticar y autorizar cada operación, guardar credenciales con hashing, auditar movimientos y aplicar atomicidad en el servidor.

## Publicar en GitHub Pages y Railway

### Frontend en GitHub Pages

1. El repositorio debe publicar la rama configurada en **Settings → Pages**.
2. Ejecuta `npm run build:css` y sube `css/tailwind-built.css` junto con las páginas.
3. Las rutas de navegación son relativas al repositorio para que funcionen bajo `/BancaWeb/`.
4. La página usa la API de Railway seleccionada por `js/config.js` al no estar en `localhost`.

### API en Railway

1. Conecta el repositorio en Railway y elige la rama integrada que se quiera desplegar.
2. En el servicio configura **Root Directory** como `/api`.
3. Deja que Railway instale dependencias y usa `npm start` como Start Command; no repitas el comando de inicio como Build Command.
4. En **Networking** genera un dominio público y guarda la URL en `RAILWAY_API_URL` dentro de `js/config.js`.
5. Railway proporciona `PORT`; `api/server.js` escucha en ese puerto y en `0.0.0.0`.
6. Si se configura un Volume, el servidor guarda `db.json` en `RAILWAY_VOLUME_MOUNT_PATH` y copia allí la semilla solo la primera vez. Sin volumen, los datos del contenedor pueden perderse al volver a desplegar.

Si el panel de Railway muestra servicio activo pero el navegador da error, revisa **Deploy Logs** y confirma que el dominio público apunta al puerto del proceso. Tras cambiar la URL del frontend, recompila CSS si también cambiaste clases Tailwind y vuelve a publicar GitHub Pages.

## Validación local recomendada

Desde la raíz:

```bash
npm run build:css
node --check js/auth.js
node --check js/transactions.js
node --check js/history.js
node --check js/admin.js
npm ls --depth=0
npm --prefix api ls --depth=0
```

Luego inicia `npm run dev` y revisa manualmente los flujos principales: registro válido y menor de edad, inicio/cierre de sesión, bloqueo de cuenta, depósito, retiro, ambas transferencias, filtros y paginación del historial, exportaciones, edición del perfil, bloqueo de usuario y pagos. Esta revisión manual es necesaria para validar el comportamiento visual y las interacciones en navegador.

## Problemas frecuentes

- **`EADDRINUSE` en 8080 o 3000:** ya hay un servidor usando el puerto. Detén la terminal anterior con `Ctrl+C` o identifica el proceso antes de iniciar otra instancia.
- **`tailwindcss: not found` o `concurrently: not found`:** instala dependencias en la raíz con `npm install`; para JSON Server ejecuta también `npm --prefix api install`.
- **La página abre pero no carga datos:** verifica `http://localhost:3000/users` en local o la URL de API en Railway, y revisa que `API_URL` apunte al entorno correcto.
- **Los cambios de estilo no aparecen:** corre `npm run build:css`, confirma que `tailwind-built.css` está cargado después de generarse y recarga sin caché.
- **La cuenta de demostración no inicia:** confirma correo y PIN en `api/db.json`; al cambiar la semilla hay que reiniciar JSON Server. Una base persistente de Railway conserva sus propios datos.

## Identidad visual

La referencia es una experiencia financiera móvil adaptada a web: navegación corta, saldos visibles y movimientos fáciles de recorrer. La paleta vive en `tailwind.config.cjs` (`nequi.*`) y en los tokens de `css/styles.css`:

| Token | Color | Uso |
|---|---|---|
| Morado | `#200043` | Marca y navegación. |
| Fucsia | `#da0081` | Acciones principales y énfasis. |
| Lila | `#f3eafa` | Superficies suaves y selección. |
| Coral | `#ff5277` | Acentos puntuales. |
| Tipografía | Inter / sistema | Inter si está disponible; fallback del sistema para una carga ligera. |

El símbolo propio `b` y el texto BancaWeb forman el logotipo del prototipo. No se reutiliza el logotipo oficial de Nequi. El diseño adapta la navegación a pantallas pequeñas y contempla `prefers-reduced-motion`.

## Ramas y trabajo en equipo

Las ramas por integrante se integran mediante Pull Request hacia `main`. Antes de empezar una tarea sobre una rama ya creada:

```bash
git fetch origin
git switch nombre-de-rama
git merge origin/main
```

Usa commits pequeños con Conventional Commits; conserva el tipo (`feat`, `fix`, `docs`, `style`, `refactor`, `chore`) y redacta la descripción en español. Evita compartir cambios de contratos de `db.json`, estilos globales o `js/api.js` sin avisar al equipo.

## Entregables de seguimiento

El código y la semilla se encuentran en GitHub. El proyecto y las capturas de Jira, el video de demo y la retrospectiva son entregables del equipo que se gestionan fuera de este repositorio; deben agregarse a la entrega del curso cuando estén disponibles. No se afirma en este README que existan capturas o video que no estén versionados aquí.
