// Punto de entrada: lee .env, abre la base de datos y levanta el servidor.
require("dotenv").config({ quiet: true });
const { cargarConfig } = require("./src/config");
const { abrirBaseDeDatos } = require("./src/db");
const { crearCuentasIniciales } = require("./src/cuentas-iniciales");
const { crearApp } = require("./src/app");

const config = cargarConfig();
const db = abrirBaseDeDatos(config.rutaDb);
crearCuentasIniciales(db, config);

crearApp(db, config).listen(config.puerto, () => {
  console.log(`Mi Billetera disponible en http://localhost:${config.puerto}`);
});
