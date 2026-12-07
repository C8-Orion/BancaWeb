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

const router = jsonServer.router(databasePath);
server.use(jsonServer.defaults());
server.use(router);

const port = Number(process.env.PORT) || 3000;
server.listen(port, "0.0.0.0", () => {
  console.log(`BancaWeb API escuchando en el puerto ${port}`);
});
