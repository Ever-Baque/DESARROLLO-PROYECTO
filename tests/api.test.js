const request = require("supertest");
const { abrirBaseDeDatos } = require("../src/db");
const { crearCuentasIniciales } = require("../src/cuentas-iniciales");
const { crearApp } = require("../src/app");

// Valores ficticios que solo existen en la base en memoria de las pruebas.
const config = {
  jwtSecret: "secreto-exclusivo-para-las-pruebas-automatizadas",
  jwtExpiraEn: "1h",
  admin: { email: "admin@pruebas.test", password: "clave-admin-pruebas" },
  demo: { email: "usuario@pruebas.test", password: "clave-usuario-pruebas" }
};
const gasto = { tipo: "gasto", cuenta: "banco", categoria_id: 2, monto: 12.5, fecha: "2026-12-27", descripcion: "Almuerzo" };

let db, app, tokenUsuario, tokenAdmin;
const conToken = (peticion, token) => peticion.set("Authorization", `Bearer ${token}`);
const iniciarSesion = async (cuenta) => (await request(app).post("/api/auth/login").send(cuenta)).body.token;

beforeAll(async () => {
  db = abrirBaseDeDatos(":memory:"); // base nueva en cada ejecución
  crearCuentasIniciales(db, config);
  app = crearApp(db, config);
  tokenUsuario = await iniciarSesion(config.demo);
  tokenAdmin = await iniciarSesion(config.admin);
});

afterAll(() => db.close());

describe("Autenticación", () => {
  test("el registro crea un usuario (201) sin devolver la contraseña ni aceptar el rol", async () => {
    const res = await request(app)
      .post("/api/auth/registro")
      .send({ nombre: "Ana Prueba", email: "ana@pruebas.test", password: "clave-de-ana-123", rol: "administrador" });

    expect(res.status).toBe(201);
    expect(res.body.rol).toBe("usuario");
    expect(res.body).not.toHaveProperty("password");
    expect(res.body).not.toHaveProperty("password_hash");
  });

  test("un correo repetido responde 409", async () => {
    const res = await request(app)
      .post("/api/auth/registro")
      .send({ nombre: "Otra persona", email: config.demo.email, password: "clave-repetida-1" });

    expect(res.status).toBe(409);
  });
});

describe("Acceso por rol", () => {
  test("crear un movimiento sin token responde 401", async () => {
    const res = await request(app).post("/api/movimientos").send(gasto);

    expect(res.status).toBe(401);
  });

  test("un usuario que intenta crear una categoría recibe 403", async () => {
    const res = await conToken(request(app).post("/api/categorias"), tokenUsuario).send({ nombre: "Mascotas" });

    expect(res.status).toBe(403);
  });

  test("el administrador crea la categoría (201) y si la repite recibe 409", async () => {
    const crear = () => conToken(request(app).post("/api/categorias"), tokenAdmin).send({ nombre: "Mascotas" });

    expect((await crear()).status).toBe(201);
    expect((await crear()).status).toBe(409);
  });
});

describe("Movimientos", () => {
  test("un monto inválido responde 400", async () => {
    const res = await conToken(request(app).post("/api/movimientos"), tokenUsuario).send({ ...gasto, monto: 0 });

    expect(res.status).toBe(400);
  });

  test("un movimiento que no existe responde 404", async () => {
    const res = await conToken(request(app).get("/api/movimientos/9999"), tokenUsuario);

    expect(res.status).toBe(404);
  });

  test("el usuario crea, edita y elimina un movimiento", async () => {
    // Arrange: un movimiento ya registrado
    const creado = await conToken(request(app).post("/api/movimientos"), tokenUsuario).send(gasto);
    const ruta = `/api/movimientos/${creado.body.id}`;

    // Act: se edita su monto
    const editado = await conToken(request(app).put(ruta), tokenUsuario).send({ ...gasto, monto: 20 });

    // Assert: el cambio quedó guardado
    expect(creado.status).toBe(201);
    expect(editado.status).toBe(200);
    expect(editado.body.monto).toBe(20);
    expect((await conToken(request(app).delete(ruta), tokenUsuario)).status).toBe(204);
  });

  test("un usuario no puede ver el movimiento de otro (404)", async () => {
    const propio = await conToken(request(app).post("/api/movimientos"), tokenUsuario).send(gasto);
    await request(app)
      .post("/api/auth/registro")
      .send({ nombre: "Luis Prueba", email: "luis@pruebas.test", password: "clave-de-luis-123" });
    const tokenLuis = await iniciarSesion({ email: "luis@pruebas.test", password: "clave-de-luis-123" });

    const res = await conToken(request(app).get(`/api/movimientos/${propio.body.id}`), tokenLuis);

    expect(res.status).toBe(404);
  });

  test("una ruta de API inexistente responde 404 en JSON", async () => {
    const res = await request(app).get("/api/no-existe");

    expect(res.status).toBe(404);
    expect(res.body.error).toBeDefined();
  });
});
