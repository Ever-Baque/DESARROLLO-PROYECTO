// Conexión a SQLite y esquema de la base de datos.
const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT    NOT NULL CHECK (length(trim(nombre)) BETWEEN 2 AND 60),
  email         TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,
  rol           TEXT    NOT NULL DEFAULT 'usuario'
                        CHECK (rol IN ('usuario', 'administrador')),
  creado_en     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categorias (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre      TEXT    NOT NULL UNIQUE COLLATE NOCASE
                      CHECK (length(trim(nombre)) BETWEEN 2 AND 30),
  icono       TEXT    NOT NULL DEFAULT '💰',
  descripcion TEXT    NOT NULL DEFAULT '' CHECK (length(descripcion) <= 80)
);

CREATE TABLE IF NOT EXISTS movimientos (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id     INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  categoria_id   INTEGER REFERENCES categorias (id) ON DELETE RESTRICT,
  tipo           TEXT    NOT NULL CHECK (tipo IN ('ingreso', 'gasto')),
  cuenta         TEXT    NOT NULL CHECK (cuenta IN ('banco', 'efectivo')),
  monto_centavos INTEGER NOT NULL CHECK (monto_centavos > 0),
  fecha          TEXT    NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  descripcion    TEXT    NOT NULL DEFAULT '' CHECK (length(descripcion) <= 120),
  CHECK ((tipo = 'gasto'   AND categoria_id IS NOT NULL) OR
         (tipo = 'ingreso' AND categoria_id IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_movimientos_usuario_fecha
  ON movimientos (usuario_id, fecha DESC, id DESC);
`;

const CATEGORIAS_INICIALES = [
  ["Otros", "🤑", "Pagos sin motivo asignado"],
  ["Comida", "🍔", "Restaurantes, alimentos y súper"],
  ["Servicios", "💡", "Luz, agua, internet, suscripciones"],
  ["Salud", "💊", "Farmacia, citas y bienestar"],
  ["Entretenimiento", "🎮", "Cine, juegos y salidas"],
  ["Transporte", "🚗", "Gasolina, pasajes y viajes"]
];

function abrirBaseDeDatos(ruta) {
  if (ruta !== ":memory:") fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const db = new Database(ruta);
  db.pragma("foreign_keys = ON");
  db.exec(ESQUEMA);

  // Las categorías iniciales solo se insertan si la tabla está vacía.
  if (db.prepare("SELECT COUNT(*) AS total FROM categorias").get().total === 0) {
    const insertar = db.prepare("INSERT INTO categorias (nombre, icono, descripcion) VALUES (?, ?, ?)");
    CATEGORIAS_INICIALES.forEach((fila) => insertar.run(...fila));
  }
  return db;
}

module.exports = { abrirBaseDeDatos };
