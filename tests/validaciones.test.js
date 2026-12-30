const { validarMovimiento } = require("../src/utils/validaciones");

describe("Pruebas unitarias: validaciones", () => {
  test("validarMovimiento rechaza un monto negativo y una fecha inexistente", () => {
    const resultado = validarMovimiento({
      tipo: "gasto", cuenta: "banco", categoria_id: 1, monto: -5, fecha: "2026-02-30"
    });

    expect(resultado.errores).toHaveLength(2);
  });

  test("validarMovimiento convierte el monto a centavos", () => {
    const resultado = validarMovimiento({ tipo: "ingreso", cuenta: "efectivo", monto: 25.5, fecha: "2026-12-27" });

    expect(resultado.datos.montoCentavos).toBe(2550);
    expect(resultado.datos.categoriaId).toBeNull();
  });

  test("validarMovimiento rechaza montos con más de dos decimales", () => {
    const resultado = validarMovimiento({
      tipo: "ingreso", cuenta: "efectivo", monto: 10.001, fecha: "2026-12-27"
    });

    expect(resultado.errores).toContain("monto admite máximo dos decimales");
  });
});
