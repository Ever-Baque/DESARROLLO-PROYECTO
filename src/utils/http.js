// Respuestas de error con el mismo formato en toda la API.
function responderError(res, estado, mensaje, detalles) {
  return res.status(estado).json(detalles ? { error: mensaje, detalles } : { error: mensaje });
}

// Convierte el parámetro :id en un entero positivo; cualquier otra cosa es null.
function leerId(valor) {
  return /^[1-9]\d{0,14}$/.test(valor) ? Number(valor) : null;
}

module.exports = { responderError, leerId };
