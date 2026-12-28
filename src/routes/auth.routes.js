// Registro, inicio de sesión y perfil.
const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { validarRegistro } = require("../utils/validaciones");
const { responderError } = require("../utils/http");

const RONDAS = 10;

function rutasAuth(db, config, verificarToken) {
  const router = express.Router();

  // Hash de relleno: el login tarda lo mismo exista o no el correo.
  const hashRelleno = bcrypt.hashSync("relleno-sin-uso", RONDAS);

  router.post("/registro", async (req, res) => {
    const { datos, errores } = validarRegistro(req.body);
    if (errores) return responderError(res, 400, "Datos inválidos", errores);

    const hash = await bcrypt.hash(datos.password, RONDAS);
    try {
      // El rol nunca se lee del cuerpo: el registro público siempre crea un "usuario".
      const r = db
        .prepare("INSERT INTO usuarios (nombre, email, password_hash) VALUES (?, ?, ?)")
        .run(datos.nombre, datos.email, hash);
      return res
        .status(201)
        .json({ id: Number(r.lastInsertRowid), nombre: datos.nombre, email: datos.email, rol: "usuario" });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return responderError(res, 409, "Ya existe una cuenta con ese correo");
      }
      throw error;
    }
  });

  router.post("/login", async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !password) return responderError(res, 400, "Ingrese correo y contraseña");

    const usuario = db.prepare("SELECT * FROM usuarios WHERE email = ?").get(email);
    const coincide = await bcrypt.compare(password, usuario ? usuario.password_hash : hashRelleno);
    // Mismo mensaje en ambos casos para no revelar qué correos existen.
    if (!usuario || !coincide) return responderError(res, 401, "Correo o contraseña incorrectos");

    const token = jwt.sign({ email: usuario.email, rol: usuario.rol }, config.jwtSecret, {
      subject: String(usuario.id),
      expiresIn: config.jwtExpiraEn,
      algorithm: "HS256"
    });
    return res.json({
      token,
      usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol }
    });
  });

  router.get("/perfil", verificarToken, (req, res) => res.json(req.usuario));

  return router;
}

module.exports = rutasAuth;
