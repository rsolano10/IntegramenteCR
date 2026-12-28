import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { comparar, conPotasio, juzgarAzucar, juzgarSodio, unirLecturas, type Lectura, type ValoresEtiqueta } from "../../supabase/functions/_shared/etiqueta";
import { conCorreccion, fraseSodio, leido } from "./etiqueta";
import { bloqueo, textoPerfil } from "../../supabase/functions/_shared/perfilAlimentacion";

const v = (x: Partial<ValoresEtiqueta>): ValoresEtiqueta => ({ bebida: false, porcion: { cantidad: 30, unidad: "g" }, datos: {}, ingredientes: null, ...x });
const sodio = (porcion: number, cantidad = 30) => v({ porcion: { cantidad, unidad: "g" }, datos: { sodio_mg: { porcion } } });

describe("etiqueta: sal", () => {
  it("la porción chica no engaña", () => {
    assert.equal(juzgarSodio(sodio(240)).nivel, "mucha"); // 800 mg por 100 g
    assert.equal(juzgarSodio(sodio(900, 4)).nivel, "mucha"); // un cubito
  });
  it("respeta los bordes aprobados", () => {
    assert.equal(juzgarSodio(sodio(140, 100)).nivel, "poca");
    assert.equal(juzgarSodio(sodio(141, 100)).nivel, "algo");
    assert.equal(juzgarSodio(sodio(299, 100)).nivel, "algo");
    assert.equal(juzgarSodio(sodio(300, 100)).nivel, "mucha");
    assert.equal(juzgarSodio(sodio(460, 400)).nivel, "mucha");
    // Bajo por 100 g pero no por porción.
    assert.equal(juzgarSodio(sodio(300, 300)).nivel, "algo");
  });
  it("sin tamaño de porción, no dice poca", () => {
    assert.deepEqual(juzgarSodio(v({ porcion: null, datos: { sodio_mg: { porcion: 90 } } })), { nivel: null, motivo: "falta_porcion" });
    assert.equal(juzgarSodio(v({ porcion: null, datos: { sodio_mg: { porcion: 500 } } })).nivel, "mucha");
  });
  it("las bebidas van por porción, o por vaso", () => {
    assert.equal(juzgarSodio(v({ bebida: true, porcion: { cantidad: 240, unidad: "ml" }, datos: { sodio_mg: { porcion: 120 } } })).nivel, "poca");
    assert.equal(juzgarSodio(v({ bebida: true, porcion: null, datos: { sodio_mg: { cien: 250 } } })).nivel, "mucha");
  });
});

describe("etiqueta: azúcar", () => {
  it("con azúcar añadida usa la tabla", () => {
    const a = (g: number) => juzgarAzucar(v({ datos: { azucar_anadida_g: { porcion: g } } })).nivel;
    assert.deepEqual([a(2.5), a(5), a(10)], ["poca", "algo", "mucha"]);
  });
  it("si no la declara, nunca dice poca", () => {
    assert.equal(juzgarAzucar(v({})).motivo, "faltan_ingredientes");
    assert.deepEqual(juzgarAzucar(v({ ingredientes: ["Maíz", "Sal"] })), { nivel: null, motivo: "sin_azucar_a_la_vista" });
    assert.equal(juzgarAzucar(v({ ingredientes: ["Harina", "Azúcar", "Aceite"] })).nivel, "mucha");
    assert.equal(juzgarAzucar(v({ ingredientes: ["Tomate", "Agua", "Sal", "Azúcar"] })).nivel, "algo");
  });
  it("con solo la total, separa la propia de la leche", () => {
    const d = { azucar_total_g: { porcion: 12 } };
    assert.equal(juzgarAzucar(v({ datos: d })).motivo, "faltan_ingredientes");
    assert.deepEqual(juzgarAzucar(v({ datos: d, ingredientes: ["Leche descremada", "Vitamina D"] })), { nivel: null, motivo: "propia" });
    assert.equal(juzgarAzucar(v({ datos: d, ingredientes: ["Leche", "Jarabe de maíz"] })).nivel, "mucha");
    assert.equal(juzgarAzucar(v({ datos: { azucar_total_g: { porcion: 1 } } })).nivel, "poca");
  });
});

describe("etiqueta: la lectura", () => {
  const l: Lectura = { es_etiqueta: true, bebida: false, producto: "Galletas", porcion_cantidad: 30, porcion_unidad: "g", sodio_porcion_mg: 240, carbohidratos_porcion_g: 20 };
  it("vale solo lo que coincide en las dos lecturas", () => {
    const ok = unirLecturas(l, { ...l });
    assert.deepEqual(ok.dudas, []);
    assert.equal(ok.valores.datos.sodio_mg?.porcion, 240);
    const no = unirLecturas(l, { ...l, sodio_porcion_mg: 340 });
    assert.deepEqual(no.dudas, ["sodio_mg"]);
    assert.equal(no.valores.datos.sodio_mg, undefined);
  });
  it("descarta columnas que se contradicen y números imposibles", () => {
    assert.deepEqual(unirLecturas({ ...l, sodio_100_mg: 240 }, { ...l, sodio_100_mg: 240 }).dudas, ["sodio_mg"]);
    const az = { ...l, azucar_total_100_g: 140 };
    assert.deepEqual(unirLecturas(az, az).dudas, ["azucar_total_g"]);
    const bien = { ...l, sodio_100_mg: 800 };
    assert.deepEqual(unirLecturas(bien, bien).dudas, []);
  });
  it("pasa la sal a sodio", () => {
    const s: Lectura = { es_etiqueta: true, bebida: false, sal_100_g: 1.2 };
    assert.equal(unirLecturas(s, s).valores.datos.sodio_mg?.cien, 480);
  });
  it("avisa del cloruro de potasio", () => {
    assert.ok(conPotasio(v({ ingredientes: ["Cloruro de sodio", "Cloruro de potasio"] })));
    assert.ok(!conPotasio(v({ ingredientes: ["Papas", "Sal"] }), "Papas light"));
  });
});

describe("etiqueta: comparar", () => {
  it("compara por 100 g, no por porción", () => {
    // 200 mg en 25 g es más salado que 240 mg en 50 g.
    assert.deepEqual(comparar(sodio(200, 25), sodio(240, 50)), { gana: "b", por: "sal", ojo: null, motivo: "ok" });
    assert.equal(comparar(sodio(200, 25), v({ porcion: null, datos: { sodio_mg: { porcion: 100 } } })).motivo, "sin_datos");
  });
  it("avisa si el de menos sal tiene más azúcar, y con diabetes va primero el azúcar", () => {
    const x = v({ datos: { sodio_mg: { cien: 100 }, azucar_total_g: { cien: 30 } } });
    const y = v({ datos: { sodio_mg: { cien: 400 }, azucar_total_g: { cien: 5 } } });
    assert.deepEqual(comparar(x, y), { gana: "a", por: "sal", ojo: "azucar", motivo: "ok" });
    assert.deepEqual(comparar(x, y, { diabetes: true }), { gana: "b", por: "azucar", ojo: "sal", motivo: "ok" });
  });
  it("con poca diferencia, son parecidos", () => assert.equal(comparar(sodio(100, 100), sodio(108, 100)).motivo, "parecidos"));
});

describe("lo que contó la familia y falta confirmar", () => {
  it("una alergia sin confirmar frena las ideas de comida", () => {
    assert.match(bloqueo({ por_confirmar: ["alergia"], alergia_contada: "fresa" }) ?? "", /alergia/);
    assert.match(textoPerfil({ flags: { por_confirmar: ["alergia"], alergia_contada: "fresa" }, answers: {} }), /sin confirmar \(nunca incluir\): fresa/);
  });
  it("baja en sal sin confirmar no frena, pero se respeta", () => {
    assert.equal(bloqueo({ sodio: true, por_confirmar: ["baja_sal"] }), null);
  });
});

describe("etiqueta: lo que lee la familia", () => {
  it("muestra el número como está impreso y lo corrige en su columna", () => {
    assert.equal(leido(sodio(240), "sodio_mg")?.texto, "240 mg de sodio en una porción de 30 g");
    assert.equal(leido(v({ bebida: true, porcion: null, datos: { azucar_total_g: { cien: 10.5 } } }), "azucar_total_g")?.texto, "10,5 g de azúcar en 100 ml");
    // 0,2 g de sal por 100 g, que por galleta se imprime «0 g».
    const redondeo = v({ porcion: null, datos: { sodio_mg: { porcion: 0, cien: 80 } } });
    assert.equal(leido(redondeo, "sodio_mg")?.texto, "80 mg de sodio en 100 g");
    assert.deepEqual(conCorreccion(redondeo, "sodio_mg", 90).datos.sodio_mg, { cien: 90 });
    const c = conCorreccion(v({ datos: { sodio_mg: { porcion: 24, cien: 80 } } }), "sodio_mg", 240);
    assert.deepEqual(c.datos.sodio_mg, { porcion: 240 });
    assert.equal(juzgarSodio(c).nivel, "mucha");
  });
  it("con dieta renal no recomienda, y con riesgo de desnutrición no pide comer menos", () => {
    const mucha = { nivel: "mucha", motivo: "ok" } as const;
    assert.equal(fraseSodio(mucha, { renal: true }).consejo, null);
    assert.equal(fraseSodio({ nivel: "poca", motivo: "ok" }, { potasio: true }).consejo, null);
    assert.doesNotMatch(fraseSodio(mucha, { desnutricion: true }).consejo ?? "", /de vez en cuando|menos cantidad/);
  });
});
