// Autenticación (¿quién es?) y autorización (¿puede hacerlo?).
const jwt = require("jsonwebtoken");
const { responderError } = require("../utils/http");

function crearVerificarToken(db, config) {
  const buscar = db.prepare("SELECT id, nombre, email, rol FROM usuarios WHERE id = ? AND email = ?");

  return function verificarToken(req, res, next) {
    const [esquema, token] = (req.headers.authorization || "").split(" ");
    if (esquema !== "Bearer" || !token) {
      return responderError(res, 401, "Debe iniciar sesión");
    }
    try {
      const datos = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
      const usuario = buscar.get(datos.sub && Number(datos.sub), datos.email);
      if (!usuario) return responderError(res, 401, "La sesión ya no es válida");
      req.usuario = usuario;
      return next();
    } catch {
      return responderError(res, 401, "Token inválido o expirado");
    }
  };
}

function permitirRoles(...roles) {
  return function (req, res, next) {
    if (!roles.includes(req.usuario.rol)) {
      return responderError(res, 403, "Su rol no tiene permiso para esta acción");
    }
    return next();
  };
}

module.exports = { crearVerificarToken, permitirRoles };
