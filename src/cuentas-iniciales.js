// Crea el primer administrador (y el usuario de prueba) a partir de variables de entorno.
// Se ejecuta en cada arranque porque el plan gratuito de Render no conserva la base de datos.
const bcrypt = require("bcrypt");
const { passwordValida } = require("./utils/validaciones");

function crearSiNoExiste(db, { email, password }, nombre, rol) {
  if (!email || !password) return false;
  if (!passwordValida(password)) {
    throw new Error(`La contraseña de ${rol} debe tener entre 8 y 72 caracteres`);
  }
  const correo = email.trim().toLowerCase();
  if (db.prepare("SELECT id FROM usuarios WHERE email = ?").get(correo)) return false;
  db.prepare("INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES (?, ?, ?, ?)")
    .run(nombre, correo, bcrypt.hashSync(password, 10), rol);
  return true;
}

function crearCuentasIniciales(db, config) {
  crearSiNoExiste(db, config.admin, "Administrador", "administrador");
  crearSiNoExiste(db, config.demo, "Usuario de prueba", "usuario");
}

module.exports = { crearCuentasIniciales };
