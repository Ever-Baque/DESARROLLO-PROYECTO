// Capa de acceso a la API: aquí están todos los fetch() de la aplicación.
const Api = (function () {
  const CLAVE = "billetera_sesion"; // solo guarda el token y el usuario, no los movimientos

  function sesion() {
    try {
      return JSON.parse(sessionStorage.getItem(CLAVE));
    } catch {
      return null;
    }
  }
  const guardarSesion = (datos) => sessionStorage.setItem(CLAVE, JSON.stringify(datos));
  const borrarSesion = () => sessionStorage.removeItem(CLAVE);

  async function pedir(metodo, ruta, cuerpo) {
    const cabeceras = {};
    const actual = sesion();
    if (actual) cabeceras.Authorization = `Bearer ${actual.token}`;
    if (cuerpo) cabeceras["Content-Type"] = "application/json";

    let respuesta;
    try {
      respuesta = await fetch(`/api${ruta}`, {
        method: metodo,
        headers: cabeceras,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined
      });
    } catch {
      throw new Error("No se pudo conectar con el servidor. Revisa tu conexión.");
    }

    if (respuesta.status === 204) return null;
    const datos = await respuesta.json().catch(() => ({}));
    if (respuesta.ok) return datos;

    // Sesión vencida: se vuelve a la pantalla de inicio de sesión.
    if (respuesta.status === 401 && actual) {
      borrarSesion();
      location.replace("login.html");
    }
    const detalle = datos.detalles ? `: ${datos.detalles.join(", ")}` : "";
    throw new Error((datos.error || "Ocurrió un error") + detalle);
  }

  return {
    sesion,
    guardarSesion,
    borrarSesion,
    get: (ruta) => pedir("GET", ruta),
    post: (ruta, cuerpo) => pedir("POST", ruta, cuerpo),
    put: (ruta, cuerpo) => pedir("PUT", ruta, cuerpo),
    borrar: (ruta) => pedir("DELETE", ruta)
  };
})();
