const fs = require("node:fs");
const path = require("node:path");
const jsonServer = require("json-server");

const server = jsonServer.create();
const volumePath = process.env.RAILWAY_VOLUME_MOUNT_PATH;
const seedPath = path.join(__dirname, "db.json");
const databasePath = volumePath
  ? path.join(volumePath, "db.json")
  : seedPath;

if (volumePath && !fs.existsSync(databasePath)) {
  fs.mkdirSync(volumePath, { recursive: true });
  fs.copyFileSync(seedPath, databasePath);
}

// Migra la base antes de crear el router para que JSON Server registre la ruta nueva.
const database = JSON.parse(fs.readFileSync(databasePath, "utf8"));
if (!Object.prototype.hasOwnProperty.call(database, "closeRequests")) {
  database.closeRequests = [];
  fs.writeFileSync(databasePath, `${JSON.stringify(database, null, 2)}\n`);
}
const router = jsonServer.router(databasePath);
const adminEmail = "admin@bancaweb.demo";
const adminUser = {
  name: "Administración BancaWeb",
  document: "9000000000",
  birthDate: "1990-01-01",
  email: adminEmail,
  phone: "3000000000",
  // El formulario actual valida un PIN de cuatro dígitos para todos los roles.
  password: "5678",
  role: "admin",
  status: "active",
  createdAt: "2026-12-10T00:00:00.000Z"
};
const seededAdmin = router.db.get("users").find({ email: adminEmail }).value();
if (!seededAdmin) {
  const users = router.db.get("users").value() || [];
  const nextId = users.reduce((maximum, user) => Math.max(maximum, Number(user.id) || 0), 0) + 1;
  router.db.get("users").push({ ...adminUser, id: nextId }).write();
} else if (seededAdmin.password === "Admin1234*") {
  // Migra una sola vez la clave larga de la primera versión al PIN documentado.
  router.db.get("users").find({ email: adminEmail }).assign({ password: adminUser.password }).write();
}

server.use(jsonServer.defaults());
server.use(router);

const port = Number(process.env.PORT) || 3000;
server.listen(port, "0.0.0.0", () => {
  console.log(`BancaWeb API escuchando en el puerto ${port}`);
});
