// Categorías: cualquier usuario autenticado las lee; solo el administrador las modifica.
const express = require("express");
const { validarCategoria } = require("../utils/validaciones");
const { responderError, leerId } = require("../utils/http");

function rutasCategorias(db, verificarToken, permitirRoles) {
  const router = express.Router();
  router.use(verificarToken);
  const soloAdmin = permitirRoles("administrador");
  const buscar = db.prepare("SELECT id, nombre, icono, descripcion FROM categorias WHERE id = ?");

  function esDuplicado(error, res) {
    if (error.code !== "SQLITE_CONSTRAINT_UNIQUE") throw error;
    return responderError(res, 409, "Ya existe una categoría con ese nombre");
  }

  router.get("/", (req, res) => {
    res.json(db.prepare("SELECT id, nombre, icono, descripcion FROM categorias ORDER BY id").all());
  });

  router.get("/:id", (req, res) => {
    const fila = buscar.get(leerId(req.params.id));
    if (!fila) return responderError(res, 404, "Categoría no encontrada");
    return res.json(fila);
  });

  router.post("/", soloAdmin, (req, res) => {
    const { datos, errores } = validarCategoria(req.body);
    if (errores) return responderError(res, 400, "Datos inválidos", errores);
    try {
      const r = db
        .prepare("INSERT INTO categorias (nombre, icono, descripcion) VALUES (?, ?, ?)")
        .run(datos.nombre, datos.icono, datos.descripcion);
      return res.status(201).json(buscar.get(r.lastInsertRowid));
    } catch (error) {
      return esDuplicado(error, res);
    }
  });

  router.put("/:id", soloAdmin, (req, res) => {
    const { datos, errores } = validarCategoria(req.body);
    if (errores) return responderError(res, 400, "Datos inválidos", errores);
    const id = leerId(req.params.id);
    try {
      const r = db
        .prepare("UPDATE categorias SET nombre = ?, icono = ?, descripcion = ? WHERE id = ?")
        .run(datos.nombre, datos.icono, datos.descripcion, id);
      if (r.changes === 0) return responderError(res, 404, "Categoría no encontrada");
      return res.json(buscar.get(id));
    } catch (error) {
      return esDuplicado(error, res);
    }
  });

  router.delete("/:id", soloAdmin, (req, res) => {
    try {
      const r = db.prepare("DELETE FROM categorias WHERE id = ?").run(leerId(req.params.id));
      if (r.changes === 0) return responderError(res, 404, "Categoría no encontrada");
      return res.status(204).end();
    } catch (error) {
      // La clave foránea impide borrar una categoría que tiene movimientos.
      if (error.code !== "SQLITE_CONSTRAINT_FOREIGNKEY" && error.code !== "SQLITE_CONSTRAINT_TRIGGER") throw error;
      return responderError(res, 409, "No se puede eliminar: hay movimientos en esa categoría");
    }
  });

  return router;
}

module.exports = rutasCategorias;
