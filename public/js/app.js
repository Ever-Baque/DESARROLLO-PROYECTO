// ========================================================
// 1. UTILIDADES
// ========================================================
const $ = (id) => document.getElementById(id);

// Crea un elemento y coloca el texto con textContent (nunca innerHTML con datos del usuario).
function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function mostrarError(id, mensaje) {
  const el = $(id);
  el.textContent = mensaje;
  el.hidden = !mensaje;
}

// Fecha local en formato AAAA-MM-DD (toISOString() daría la fecha UTC, un día adelantada de noche).
function fechaLocal(d = new Date()) {
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

const dinero = (n) => `$${n.toFixed(2)}`;
const paginaDeInicio = (rol) => (rol === "administrador" ? "admin.html" : "index.html");

// ========================================================
// 2. SESIÓN Y MENÚ SEGÚN EL ROL
// ========================================================
function prepararSesion(pagina) {
  const sesion = Api.sesion();
  if (!sesion) {
    location.replace("login.html");
    return false;
  }
  const { rol, nombre } = sesion.usuario;
  const paginaDeAdmin = pagina === "admin";
  if (paginaDeAdmin !== (rol === "administrador")) {
    location.replace(paginaDeInicio(rol));
    return false;
  }
  document.querySelectorAll("[data-rol]").forEach((el) => {
    el.hidden = el.dataset.rol !== rol;
  });
  $("usuario-sesion").textContent = `${nombre} · ${rol}`;
  $("btn-salir").addEventListener("click", () => {
    Api.borrarSesion();
    location.replace("login.html");
  });
  return true;
}

// ========================================================
// 3. INICIAR SESIÓN Y REGISTRO
// ========================================================
function paginaLogin() {
  const formulario = $("formulario-login");
  let registrando = false;

  $("btn-cambiar-modo").addEventListener("click", () => {
    registrando = !registrando;
    $("grupo-nombre").hidden = !registrando;
    $("btn-entrar").textContent = registrando ? "Crear cuenta" : "Entrar";
    $("subtitulo-login").textContent = registrando ? "Crea tu cuenta" : "Inicia sesión para ver tus cuentas";
    $("btn-cambiar-modo").textContent = registrando ? "Ya tengo cuenta" : "¿No tienes cuenta? Regístrate";
    mostrarError("error-login", "");
  });

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    mostrarError("error-login", "");
    const credenciales = { email: $("email").value, password: $("password").value };
    try {
      if (registrando) await Api.post("/auth/registro", { nombre: $("nombre").value, ...credenciales });
      const datos = await Api.post("/auth/login", credenciales);
      Api.guardarSesion(datos);
      location.replace(paginaDeInicio(datos.usuario.rol));
    } catch (error) {
      mostrarError("error-login", error.message);
    }
  });
}

// ========================================================
// 4. INICIO: SALDOS
// ========================================================
function calcularTotales(movimientos) {
  // Se suma en centavos para evitar errores de decimales (0.1 + 0.2).
  const t = { banco: 0, efectivo: 0, ingresos: 0, gastos: 0 };
  movimientos.forEach((m) => {
    const centavos = Math.round(m.monto * 100);
    const signo = m.tipo === "ingreso" ? 1 : -1;
    t[m.cuenta] += signo * centavos;
    t[m.tipo === "ingreso" ? "ingresos" : "gastos"] += centavos;
  });
  return {
    saldoBanco: t.banco / 100,
    saldoEfectivo: t.efectivo / 100,
    balanceTotal: (t.banco + t.efectivo) / 100,
    totalIngresos: t.ingresos / 100,
    totalGastos: t.gastos / 100
  };
}

async function paginaInicio() {
  const totales = calcularTotales(await Api.get("/movimientos"));
  $("balance-total").textContent = dinero(totales.balanceTotal);
  $("saldo-banco").textContent = dinero(totales.saldoBanco);
  $("saldo-efectivo").textContent = dinero(totales.saldoEfectivo);
  $("total-ingresos").textContent = `📈 +${dinero(totales.totalIngresos)}`;
  $("total-gastos").textContent = `📉 -${dinero(totales.totalGastos)}`;
}

// ========================================================
// 5. REGISTRAR Y EDITAR MOVIMIENTO
// ========================================================
async function paginaRegistrar() {
  const idEdicion = new URLSearchParams(location.search).get("id");
  const selectTipo = $("tipo");
  const selectCategoria = $("categoria");

  const ajustarCategoria = () => {
    $("grupo-categoria").hidden = selectTipo.value === "ingreso";
  };
  selectTipo.addEventListener("change", ajustarCategoria);

  const categorias = await Api.get("/categorias");
  categorias.forEach((c) => selectCategoria.add(new Option(`${c.icono} ${c.nombre}`, c.id)));
  $("fecha").value = fechaLocal();

  if (idEdicion) {
    const m = await Api.get(`/movimientos/${encodeURIComponent(idEdicion)}`);
    $("titulo-formulario").textContent = "Editar Movimiento";
    $("btn-agregar").textContent = "Guardar cambios";
    $("enlace-cancelar").hidden = false;
    selectTipo.value = m.tipo;
    $("cuenta").value = m.cuenta;
    if (m.categoria_id) selectCategoria.value = m.categoria_id;
    $("monto").value = m.monto.toFixed(2);
    $("fecha").value = m.fecha;
    $("descripcion").value = m.descripcion;
    ajustarCategoria();
  }

  $("formulario-transaccion").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    mostrarError("error-formulario", "");

    const movimiento = {
      tipo: selectTipo.value,
      cuenta: $("cuenta").value,
      categoria_id: selectTipo.value === "gasto" ? Number(selectCategoria.value) : null,
      monto: Number($("monto").value),
      fecha: $("fecha").value,
      descripcion: $("descripcion").value.trim()
    };
    if (!(movimiento.monto > 0)) {
      mostrarError("error-formulario", "Ingresa un monto mayor a 0, por ejemplo 12.50.");
      $("monto").focus();
      return;
    }

    const boton = $("btn-agregar");
    boton.disabled = true; // evita guardar dos veces con doble clic
    try {
      if (idEdicion) {
        await Api.put(`/movimientos/${encodeURIComponent(idEdicion)}`, movimiento);
        location.assign("historial.html");
        return;
      }
      await Api.post("/movimientos", movimiento);
      $("alerta-exito").style.display = "block";
      setTimeout(() => ($("alerta-exito").style.display = "none"), 3500);
      $("monto").value = "";
      $("descripcion").value = "";
      $("fecha").value = fechaLocal();
    } catch (error) {
      mostrarError("error-formulario", error.message);
    } finally {
      boton.disabled = false;
    }
  });
}

// ========================================================
// 6. MIS GASTOS
// ========================================================
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function fechaDentroDePeriodo(fechaStr, filtro, ahora = new Date()) {
  const fecha = new Date(`${fechaStr}T00:00:00`);
  const dias = (ahora - fecha) / 86400000;
  const limites = { semana: 7, mes: 30, "6meses": 180 };
  if (filtro === "ano") return fecha.getFullYear() === ahora.getFullYear();
  if (filtro === "mes") {
    return fecha.getFullYear() === ahora.getFullYear() && fecha.getMonth() === ahora.getMonth();
  }
  return dias >= 0 && dias <= limites[filtro];
}

function dibujarGrafico(gastos) {
  const anio = new Date().getFullYear();
  const porMes = new Array(12).fill(0);
  gastos.forEach((m) => {
    if (m.fecha.startsWith(`${anio}-`)) porMes[Number(m.fecha.slice(5, 7)) - 1] += m.monto;
  });
  const maximo = Math.max(...porMes);

  $("grafico-barras").replaceChildren(
    ...porMes.map((total, i) => {
      const columna = crear("li", "barra-columna");
      columna.title = `${MESES[i]} ${anio}: ${dinero(total)}`;
      columna.setAttribute("aria-label", columna.title);
      const barra = crear("div", "barra");
      barra.style.height = maximo ? `${(total / maximo) * 100}%` : "0";
      columna.appendChild(barra);
      return columna;
    })
  );
  $("eje-maximo").textContent = `$${Math.ceil(maximo)}`;
  $("eje-inicio").textContent = `Ene ${String(anio).slice(2)}`;
  $("eje-fin").textContent = `Dic ${String(anio).slice(2)}`;
}

function tarjetaCategoria(c, totalGastado) {
  let porcentaje = totalGastado > 0 ? Math.round((c.monto / totalGastado) * 100) : 0;
  const ancho = porcentaje;
  if (c.monto > 0 && porcentaje < 1) porcentaje = "<1";

  const tarjeta = crear("div", "tarjeta-categoria-gasto");
  const cuerpo = crear("div", "cuerpo-categoria");
  const encabezado = crear("div", "fila-encabezado-categoria");
  encabezado.append(crear("span", "nombre-categoria", c.nombre), crear("span", "monto-categoria", dinero(c.monto)));
  const fondo = crear("div", "barra-progreso-fondo");
  const relleno = crear("div", "barra-progreso-relleno");
  relleno.style.width = `${c.monto > 0 ? Math.max(ancho, 1) : 0}%`;
  fondo.appendChild(relleno);
  cuerpo.append(
    encabezado,
    crear("div", "descripcion-categoria", c.descripcion),
    fondo,
    crear("span", "porcentaje-texto", `${porcentaje}% del total gastado`)
  );
  tarjeta.append(crear("div", "icono-categoria-circulo", c.icono), cuerpo);
  return tarjeta;
}

async function paginaMisGastos() {
  const botones = document.querySelectorAll(".pildora-tiempo");
  let filtro = "ano";
  let categorias = [];
  let gastos = [];

  async function cargar() {
    const [listaCategorias, movimientos] = await Promise.all([Api.get("/categorias"), Api.get("/movimientos")]);
    categorias = listaCategorias;
    gastos = movimientos.filter((m) => m.tipo === "gasto");
    dibujarGrafico(gastos);
    renderizar();
  }

  function renderizar() {
    const delPeriodo = gastos.filter((m) => fechaDentroDePeriodo(m.fecha, filtro));
    const total = delPeriodo.reduce((suma, m) => suma + m.monto, 0);
    $("total-gastado-periodo").textContent = `$ ${total.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

    const lista = categorias
      .map((c) => ({
        ...c,
        monto: delPeriodo.filter((m) => m.categoria_id === c.id).reduce((s, m) => s + m.monto, 0)
      }))
      .sort((a, b) => b.monto - a.monto);
    $("lista-top-gastos").replaceChildren(...lista.map((c) => tarjetaCategoria(c, total)));
  }

  botones.forEach((boton) => {
    boton.addEventListener("click", () => {
      botones.forEach((b) => {
        b.classList.remove("activa");
        b.setAttribute("aria-pressed", "false");
        b.textContent = b.textContent.replace("✓ ", "");
      });
      boton.classList.add("activa");
      boton.setAttribute("aria-pressed", "true");
      boton.textContent = `✓ ${boton.textContent}`;
      filtro = boton.dataset.filtro;
      renderizar();
    });
  });
  $("btn-recargar").addEventListener("click", () => cargar().catch((e) => mostrarError("error-pagina", e.message)));

  await cargar();
}

// ========================================================
// 7. HISTORIAL
// ========================================================
function filaMovimiento(m) {
  const esIngreso = m.tipo === "ingreso";
  const li = crear("li", esIngreso ? "item-ingreso" : "item-gasto");

  const titulo = esIngreso
    ? `📈 ${m.descripcion || "Ingreso"}`
    : `📉 ${m.categoria_icono} ${m.categoria}`;
  const subtexto = crear("span", "item-subtexto");
  subtexto.appendChild(crear("span", "badge-cuenta", m.cuenta === "banco" ? "🏦 Banco" : "💵 Efectivo"));
  if (!esIngreso && m.descripcion) subtexto.appendChild(crear("span", "", `• ${m.descripcion}`));
  subtexto.appendChild(crear("span", "", `• ${m.fecha}`));
  const info = crear("div", "item-info");
  info.append(crear("span", "item-titulo", titulo), subtexto);

  const acciones = crear("div", "item-acciones");
  const editar = crear("a", "btn-editar", "✎");
  editar.href = `registrar_movimiento.html?id=${m.id}`;
  editar.setAttribute("aria-label", `Editar movimiento del ${m.fecha} por ${dinero(m.monto)}`);
  const eliminar = crear("button", "btn-eliminar", "✕");
  eliminar.type = "button";
  eliminar.dataset.id = m.id;
  eliminar.setAttribute("aria-label", `Eliminar movimiento del ${m.fecha} por ${dinero(m.monto)}`);
  acciones.append(
    crear("span", `badge ${esIngreso ? "badge-ingreso" : "badge-gasto"}`, `${esIngreso ? "+" : "-"}${dinero(m.monto)}`),
    editar,
    eliminar
  );

  li.append(info, acciones);
  return li;
}

async function paginaHistorial() {
  const lista = $("lista-historial");

  async function renderizar() {
    const movimientos = await Api.get("/movimientos");
    lista.replaceChildren(...movimientos.map(filaMovimiento));
    $("mensaje-vacio").style.display = movimientos.length ? "none" : "block";
    $("contador-movimientos").textContent =
      movimientos.length === 1 ? "1 movimiento registrado" : `${movimientos.length} movimientos registrados`;
  }

  lista.addEventListener("click", async (evento) => {
    const boton = evento.target.closest(".btn-eliminar");
    if (!boton) return;
    try {
      await Api.borrar(`/movimientos/${boton.dataset.id}`);
      await renderizar();
    } catch (error) {
      mostrarError("error-pagina", error.message);
    }
  });

  $("btn-limpiar-todo").addEventListener("click", async () => {
    if (!confirm("¿Estás seguro de que deseas borrar todos los movimientos?")) return;
    try {
      await Api.borrar("/movimientos");
      await renderizar();
    } catch (error) {
      mostrarError("error-pagina", error.message);
    }
  });

  await renderizar();
}

// ========================================================
// 8. ADMINISTRACIÓN (solo rol administrador)
// ========================================================
async function paginaAdmin() {
  let idEdicion = null;
  const formulario = $("formulario-categoria");

  function terminarEdicion() {
    idEdicion = null;
    formulario.reset();
    $("titulo-categoria").textContent = "Nueva categoría";
    $("btn-cancelar-categoria").hidden = true;
  }

  function filaCategoria(c) {
    const li = crear("li");
    const info = crear("div", "item-info");
    info.append(crear("span", "item-titulo", `${c.icono} ${c.nombre}`), crear("span", "item-subtexto", c.descripcion));
    const acciones = crear("div", "item-acciones");

    const editar = crear("button", "btn-editar", "✎");
    editar.type = "button";
    editar.setAttribute("aria-label", `Editar categoría ${c.nombre}`);
    editar.addEventListener("click", () => {
      idEdicion = c.id;
      $("cat-nombre").value = c.nombre;
      $("cat-icono").value = c.icono;
      $("cat-descripcion").value = c.descripcion;
      $("titulo-categoria").textContent = `Editar: ${c.nombre}`;
      $("btn-cancelar-categoria").hidden = false;
      $("cat-nombre").focus();
    });

    const eliminar = crear("button", "btn-eliminar", "✕");
    eliminar.type = "button";
    eliminar.setAttribute("aria-label", `Eliminar categoría ${c.nombre}`);
    eliminar.addEventListener("click", async () => {
      if (!confirm(`¿Eliminar la categoría "${c.nombre}"?`)) return;
      try {
        mostrarError("error-pagina", "");
        await Api.borrar(`/categorias/${c.id}`);
        terminarEdicion();
        await renderizar();
      } catch (error) {
        mostrarError("error-pagina", error.message);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    acciones.append(editar, eliminar);
    li.append(info, acciones);
    return li;
  }

  function filaUsuario(u) {
    const li = crear("li");
    const info = crear("div", "item-info");
    info.append(crear("span", "item-titulo", u.nombre), crear("span", "item-subtexto", u.email));
    li.append(info, crear("span", "badge-cuenta", u.rol));
    return li;
  }

  async function renderizar() {
    const [categorias, usuarios] = await Promise.all([Api.get("/categorias"), Api.get("/usuarios")]);
    $("lista-categorias").replaceChildren(...categorias.map(filaCategoria));
    $("lista-usuarios").replaceChildren(...usuarios.map(filaUsuario));
  }

  $("btn-cancelar-categoria").addEventListener("click", terminarEdicion);
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    mostrarError("error-categoria", "");
    const categoria = {
      nombre: $("cat-nombre").value,
      icono: $("cat-icono").value,
      descripcion: $("cat-descripcion").value
    };
    try {
      if (idEdicion) await Api.put(`/categorias/${idEdicion}`, categoria);
      else await Api.post("/categorias", categoria);
      terminarEdicion();
      await renderizar();
    } catch (error) {
      mostrarError("error-categoria", error.message);
    }
  });

  await renderizar();
}

// ========================================================
// 9. EJECUTAR AL CARGAR CUALQUIER PÁGINA
// ========================================================
const PAGINAS = {
  inicio: paginaInicio,
  registrar: paginaRegistrar,
  gastos: paginaMisGastos,
  historial: paginaHistorial,
  admin: paginaAdmin
};

document.addEventListener("DOMContentLoaded", () => {
  const pagina = document.body.dataset.pagina;
  if (pagina === "login") return paginaLogin();
  if (!prepararSesion(pagina)) return;
  PAGINAS[pagina]().catch((error) => mostrarError("error-pagina", error.message));
});
