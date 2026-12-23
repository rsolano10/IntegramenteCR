import { test } from "node:test";
import assert from "node:assert/strict";
import { adaptarTextura, diasIngestaBaja, dietaBloquea, dietasCubiertas, escribirTextura, interpretarMna, leerTextura, listaCompras, metaVasos, perdidaPeso, prellenarMna, tocaMedir } from "./nutricion";
import { INSTRUMENTOS, formatoPuntaje, tendencia } from "./instrumentos";
import { evaluarAsignacion } from "./reglasRecursos";
import { escenasVisibles, GUIONES } from "./sesiones";

const m = (fecha: string, peso_kg: number | null, pantorrilla_cm: number | null = null) => ({ fecha, peso_kg, pantorrilla_cm });

test("pérdida de peso: 5 % en un mes avisa", () => {
  const r = perdidaPeso([m("2026-11-01", 60), m("2026-12-01", 56.5)]);
  assert.equal(r.mes, 5.8);
  assert.equal(r.alerta, "mes");
});

test("pérdida de peso: menos de 5 % en un mes no avisa; 10 % en seis meses sí", () => {
  assert.equal(perdidaPeso([m("2026-11-01", 60), m("2026-12-01", 58)]).alerta, null);
  const r = perdidaPeso([m("2026-06-15", 70), m("2026-11-01", 64), m("2026-12-01", 62.5)]);
  assert.equal(r.alerta, "seis_meses");
  assert.equal(r.seisMeses, 10.7);
});

test("pérdida de peso: sin referencia no hay alerta, y una sola medida tampoco", () => {
  assert.deepEqual(perdidaPeso([m("2026-12-01", 60)]), { mes: null, seisMeses: null, alerta: null });
  assert.equal(perdidaPeso([m("2026-11-25", 60), m("2026-12-01", 50)]).alerta, null); // 6 días: no es un mes
});

test("toca medir: sin medidas o a los 30 días", () => {
  assert.equal(tocaMedir([], "2026-12-23"), true);
  assert.equal(tocaMedir([m("2026-12-01", 60)], "2026-12-23"), false);
  assert.equal(tocaMedir([m("2026-11-23", 60)], "2026-12-23"), true);
});

test("MNA-SF: prellenado desde el cuestionario, la etapa y la pantorrilla", () => {
  const p = prellenarMna(
    { cambio_apetito: "disminuido_poco", perdida_peso_no_intencional: "si_poco", movilidad_dentro_casa: "sin_ayuda", movilidad_fuera_casa: "no_sale" },
    [m("2026-12-01", null, 30)],
    "leve",
    "2026-12-23",
  );
  assert.deepEqual(p.respuestas, { A: "1", B: "2", C: "1", E: "1", F: "0" });
  assert.deepEqual(p.faltan, ["D"]); // el estrés agudo siempre lo pregunta la clínica
});

test("MNA-SF: el peso de las medidas manda sobre el cuestionario", () => {
  const p = prellenarMna({ perdida_peso_no_intencional: "no" }, [m("2026-10-01", 64), m("2026-12-15", 60)], "dcl", "2026-12-23");
  assert.equal(p.respuestas.B, "0"); // 4 kg
  assert.equal(p.respuestas.E, "2"); // deterioro cognitivo leve no es demencia
});

test("MNA-SF: puntaje e interpretación", () => {
  const mna = INSTRUMENTOS.mna_sf;
  assert.equal(mna.puntuar({ A: "2", B: "3", C: "2", D: "2", E: "2" }), null);
  const r = mna.puntuar({ A: "2", B: "3", C: "2", D: "2", E: "2", F: "3" })!;
  assert.equal(r.puntaje, 14);
  assert.equal(r.alerta, false);
  assert.equal(mna.puntuar({ A: "1", B: "1", C: "1", D: "2", E: "1", F: "3" })!.puntaje, 9);
  assert.equal(interpretarMna(9).nivel, "riesgo");
  assert.equal(interpretarMna(7).nivel, "desnutricion");
  assert.equal(formatoPuntaje("mna_sf", 9), "9/14");
  assert.equal(tendencia("mna_sf", 12, 9), "peor");
});

test("ingesta: tres días con la mitad o menos dan señal", () => {
  const r = [
    { fecha: "2026-12-23", comida: "almuerzo" as const, porcion: 25 },
    { fecha: "2026-12-23", comida: "cena" as const, porcion: 50 },
    { fecha: "2026-12-22", comida: "almuerzo" as const, porcion: 50 },
    { fecha: "2026-12-22", comida: "cena" as const, porcion: 50 },
    { fecha: "2026-12-21", comida: "desayuno" as const, porcion: 0 }, // una sola comida: no cuenta
    { fecha: "2026-12-20", comida: "almuerzo" as const, porcion: 100 },
    { fecha: "2026-12-20", comida: "cena" as const, porcion: 0 },
    { fecha: "2026-12-10", comida: "almuerzo" as const, porcion: 0 }, // fuera de la semana
    { fecha: "2026-12-10", comida: "cena" as const, porcion: 0 },
  ];
  assert.equal(diasIngestaBaja(r, "2026-12-23"), 3);
});

test("agua: meta de 8 vasos, sin meta con restricción de líquidos", () => {
  assert.equal(metaVasos(null), 8);
  assert.equal(metaVasos({ restriccion_liquidos: true }), null);
  assert.equal(metaVasos(null, { indicaciones_alimentarias: ["restriccion_liquidos"] }), null);
});

test("textura IDDSI: se guarda y se lee; el texto libre anterior se conserva", () => {
  assert.equal(escribirTextura("5", "L2"), "5|L2");
  const t = leerTextura("5|L2");
  assert.equal(t.alimento?.corto, "Picado y húmedo");
  assert.equal(t.liquido?.corto, "Levemente espeso");
  assert.equal(leerTextura("papilla").libre, "papilla");
  assert.equal(adaptarTextura({ textura_prescrita: "7" }).length, 0);
  assert.equal(adaptarTextura({ textura_prescrita: "4|L3" }).length, 2);
});

test("recetas con textura: aparece «Su textura» antes del primer paso", () => {
  const g = GUIONES["PRE-001"];
  const sin = escenasVisibles(g, {}, { nutricion: null });
  const con = escenasVisibles(g, {}, { nutricion: { textura_prescrita: "5" } });
  assert.equal(con.length, sin.length + 1);
  const i = con.findIndex((e) => e.tipo === "cuidados" && e.titulo === "Su textura");
  assert.ok(i >= 0);
  assert.ok(["consigna", "pasos"].includes(con[i + 1].tipo));
});

test("dieta renal o restricción de líquidos: solo recetas revisadas y aptas", () => {
  const receta = { codigo: "PRE-003", modulo: "nutricion", niveles_cognitivos: null, niveles_motores: null, apto_dietas: ["renal"], apto_dietas_revisado: false };
  assert.ok(dietaBloquea(receta, { renal: true }));
  assert.equal(dietaBloquea({ ...receta, apto_dietas_revisado: true }, { renal: true }), null);
  assert.ok(dietaBloquea({ ...receta, apto_dietas_revisado: true }, { restriccion_liquidos: true }));
  // Los juegos en pantalla no son recetas.
  assert.equal(dietaBloquea({ ...receta, extras: { modo: "interactiva" } }, { renal: true }), null);
  // Sin indicaciones, nada cambia.
  assert.equal(dietaBloquea(receta, {}), null);
  const r = evaluarAsignacion(receta, { etapas: ["leve"], nutricion: { potasio: true } });
  assert.equal(r.permitido, false);
});

test("dietas cubiertas por una receta", () => {
  const c = dietasCubiertas({ modulo: "nutricion", apto_dietas: ["diabetes"] }, { diabetes: true, celiaquia: true });
  assert.deepEqual(c, { cubre: ["diabetes"], falta: ["sin_gluten"] });
});

test("lista de compras: junta sin repetir", () => {
  const l = listaCompras([
    { titulo: "Gallo pinto", ingredientes: ["Cebolla", "culantro", "chile dulce"] },
    { titulo: "Picadillo", ingredientes: ["cebolla", "papa."] },
  ]);
  assert.deepEqual(l.map((x) => x.item), ["Cebolla", "Culantro", "Chile dulce", "Papa"]);
  assert.deepEqual(l[0].para, ["Gallo pinto", "Picadillo"]);
});
