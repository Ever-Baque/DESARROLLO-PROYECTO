// Lista de usuarios para el administrador. No incluye contraseñas ni datos de dinero.
const express = require("express");

function rutasUsuarios(db, verificarToken, permitirRoles) {
  const router = express.Router();
  router.get("/", verificarToken, permitirRoles("administrador"), (req, res) => {
    res.json(db.prepare("SELECT id, nombre, email, rol, creado_en FROM usuarios ORDER BY id").all());
  });
  return router;
}

module.exports = rutasUsuarios;
