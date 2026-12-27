// Construye la aplicación Express. No abre el puerto: así Supertest puede probarla.
const path = require("path");
const express = require("express");
const compression = require("compression");
const { crearVerificarToken, permitirRoles } = require("./middleware/auth");
const { responderError } = require("./utils/http");
const rutasAuth = require("./routes/auth.routes");
const rutasMovimientos = require("./routes/movimientos.routes");
const rutasCategorias = require("./routes/categorias.routes");
const rutasUsuarios = require("./routes/usuarios.routes");

function crearApp(db, config) {
  const app = express();
  app.disable("x-powered-by");

  app.use(compression()); // gzip/brotli en respuestas de más de 1 KB
  app.use(express.json({ limit: "10kb" }));
  app.use(express.static(path.join(__dirname, "..", "public")));

  const verificarToken = crearVerificarToken(db, config);

  app.get("/api/salud", (req, res) => res.json({ estado: "ok" }));
  app.use("/api/auth", rutasAuth(db, config, verificarToken));
  app.use("/api/movimientos", rutasMovimientos(db, verificarToken, permitirRoles));
  app.use("/api/categorias", rutasCategorias(db, verificarToken, permitirRoles));
  app.use("/api/usuarios", rutasUsuarios(db, verificarToken, permitirRoles));

  // Rutas de API que no existen: 404 en JSON.
  app.use("/api", (req, res) => responderError(res, 404, "Ruta no encontrada"));

  // Manejo central de errores (por ejemplo, un JSON mal escrito).
  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") return responderError(res, 400, "El cuerpo no es un JSON válido");
    if (error.type === "entity.too.large") return responderError(res, 413, "El cuerpo es demasiado grande");
    console.error(error);
    return responderError(res, 500, "Error interno del servidor");
  });

  return app;
}

module.exports = { crearApp };
