// Funciones puras de validación. Devuelven { datos } o { errores }.
const TIPOS = ["ingreso", "gasto"];
const CUENTAS = ["banco", "efectivo"];
const MONTO_MAXIMO = 1000000000;

const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");

// "2026-02-30" tiene el formato correcto pero no existe en el calendario.
function esFechaValida(fecha) {
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const d = new Date(fecha + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(fecha);
}

function validarMovimiento(cuerpo = {}) {
  const errores = [];
  const { tipo, cuenta, monto, fecha } = cuerpo;
  const descripcion = texto(cuerpo.descripcion);
  let categoriaId = null;
  let montoCentavos = null;

  if (!TIPOS.includes(tipo)) errores.push("tipo debe ser 'ingreso' o 'gasto'");
  if (!CUENTAS.includes(cuenta)) errores.push("cuenta debe ser 'banco' o 'efectivo'");
  if (typeof monto !== "number" || !Number.isFinite(monto) || Math.round(monto * 100) < 1 || monto > MONTO_MAXIMO) {
    errores.push("monto debe ser un número mayor que 0");
  } else {
    montoCentavos = Math.round(monto * 100);
    if (Math.abs(monto * 100 - montoCentavos) > 0.000001) {
      errores.push("monto admite máximo dos decimales");
    }
  }
  if (!esFechaValida(fecha)) errores.push("fecha debe ser válida y tener el formato AAAA-MM-DD");
  if (descripcion.length > 120) errores.push("descripcion admite máximo 120 caracteres");
  if (tipo === "gasto") {
    categoriaId = cuerpo.categoria_id;
    if (!Number.isInteger(categoriaId) || categoriaId < 1) errores.push("categoria_id es obligatorio en un gasto");
  }

  if (errores.length) return { errores };
  return {
    datos: { tipo, cuenta, categoriaId, fecha, descripcion, montoCentavos }
  };
}

function validarCategoria(cuerpo = {}) {
  const errores = [];
  const nombre = texto(cuerpo.nombre);
  const icono = texto(cuerpo.icono) || "💰";
  const descripcion = texto(cuerpo.descripcion);
  if (nombre.length < 2 || nombre.length > 30) errores.push("nombre debe tener entre 2 y 30 caracteres");
  if (icono.length > 8) errores.push("icono debe ser un solo emoji");
  if (descripcion.length > 80) errores.push("descripcion admite máximo 80 caracteres");
  return errores.length ? { errores } : { datos: { nombre, icono, descripcion } };
}

// bcrypt solo procesa los primeros 72 bytes: por eso existe un máximo.
const passwordValida = (p) => typeof p === "string" && p.length >= 8 && Buffer.byteLength(p) <= 72;

function validarRegistro(cuerpo = {}) {
  const errores = [];
  const nombre = texto(cuerpo.nombre);
  const email = texto(cuerpo.email).toLowerCase();
  if (nombre.length < 2 || nombre.length > 60) errores.push("nombre debe tener entre 2 y 60 caracteres");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) errores.push("email no es válido");
  if (!passwordValida(cuerpo.password)) errores.push("password debe tener entre 8 y 72 caracteres");
  return errores.length ? { errores } : { datos: { nombre, email, password: cuerpo.password } };
}

module.exports = { esFechaValida, validarMovimiento, validarCategoria, validarRegistro, passwordValida };
