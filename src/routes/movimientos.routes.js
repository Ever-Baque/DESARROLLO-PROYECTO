// CRUD de la entidad principal. Cada usuario solo ve y modifica SUS movimientos.
const express = require("express");
const { validarMovimiento } = require("../utils/validaciones");
const { responderError, leerId } = require("../utils/http");

const SELECT = `
  SELECT m.id, m.tipo, m.cuenta, m.monto_centavos / 100.0 AS monto, m.fecha,
         m.descripcion, m.categoria_id, c.nombre AS categoria, c.icono AS categoria_icono
  FROM movimientos m
  LEFT JOIN categorias c ON c.id = m.categoria_id`;

function rutasMovimientos(db, verificarToken, permitirRoles) {
  const router = express.Router();
  router.use(verificarToken, permitirRoles("usuario"));

  const buscarPropio = db.prepare(`${SELECT} WHERE m.id = ? AND m.usuario_id = ?`);
  const existeCategoria = db.prepare("SELECT id FROM categorias WHERE id = ?");

  // Valida el cuerpo y responde 400 si algo falla.
  function leerCuerpo(req, res) {
    const { datos, errores } = validarMovimiento(req.body);
    if (errores) {
      responderError(res, 400, "Datos inválidos", errores);
      return null;
    }
    if (datos.categoriaId !== null && !existeCategoria.get(datos.categoriaId)) {
      responderError(res, 400, "Datos inválidos", ["la categoría indicada no existe"]);
      return null;
    }
    return datos;
  }

  router.get("/", (req, res) => {
    const filas = db
      .prepare(`${SELECT} WHERE m.usuario_id = ? ORDER BY m.fecha DESC, m.id DESC`)
      .all(req.usuario.id);
    res.json(filas);
  });

  router.get("/:id", (req, res) => {
    const fila = buscarPropio.get(leerId(req.params.id), req.usuario.id);
    if (!fila) return responderError(res, 404, "Movimiento no encontrado");
    return res.json(fila);
  });

  router.post("/", (req, res) => {
    const d = leerCuerpo(req, res);
    if (!d) return;
    const r = db
      .prepare(
        `INSERT INTO movimientos (usuario_id, categoria_id, tipo, cuenta, monto_centavos, fecha, descripcion)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(req.usuario.id, d.categoriaId, d.tipo, d.cuenta, d.montoCentavos, d.fecha, d.descripcion);
    res.status(201).json(buscarPropio.get(r.lastInsertRowid, req.usuario.id));
  });

  router.put("/:id", (req, res) => {
    const d = leerCuerpo(req, res);
    if (!d) return;
    const id = leerId(req.params.id);
    const r = db
      .prepare(
        `UPDATE movimientos
         SET categoria_id = ?, tipo = ?, cuenta = ?, monto_centavos = ?, fecha = ?, descripcion = ?
         WHERE id = ? AND usuario_id = ?`
      )
      .run(d.categoriaId, d.tipo, d.cuenta, d.montoCentavos, d.fecha, d.descripcion, id, req.usuario.id);
    // changes = 0 significa que no existe (o es de otro usuario).
    if (r.changes === 0) return responderError(res, 404, "Movimiento no encontrado");
    res.json(buscarPropio.get(id, req.usuario.id));
  });

  router.delete("/:id", (req, res) => {
    const r = db
      .prepare("DELETE FROM movimientos WHERE id = ? AND usuario_id = ?")
      .run(leerId(req.params.id), req.usuario.id);
    if (r.changes === 0) return responderError(res, 404, "Movimiento no encontrado");
    return res.status(204).end();
  });

  // "Borrar todo": únicamente los movimientos del usuario autenticado.
  router.delete("/", (req, res) => {
    db.prepare("DELETE FROM movimientos WHERE usuario_id = ?").run(req.usuario.id);
    res.status(204).end();
  });

  return router;
}

module.exports = rutasMovimientos;
