// Toda la configuración sale de variables de entorno: ningún secreto queda en el código.
const path = require("path");

function cargarConfig(env = process.env) {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new Error("Defina JWT_SECRET (mínimo 32 caracteres). Vea .env.example");
  }
  const puerto = Number(env.PORT);
  if (env.PORT && (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535)) {
    throw new Error("PORT debe ser un número entero entre 1 y 65535");
  }
  return {
    puerto: puerto || 3000,
    jwtSecret: env.JWT_SECRET,
    jwtExpiraEn: env.JWT_EXPIRA_EN || "2h",
    rutaDb: env.DB_PATH || path.join(__dirname, "..", "data", "billetera.db"),
    admin: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
    demo: { email: env.DEMO_EMAIL, password: env.DEMO_PASSWORD }
  };
}

module.exports = { cargarConfig };
