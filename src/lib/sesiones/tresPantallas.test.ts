import { test } from "node:test";
import assert from "node:assert/strict";
import { GUIONES, LISTA_GUIONES, enTresPantallas, escenasVisibles, partesDe, plantilla } from "./index.ts";
import { escenaDeTurno, etiquetaSiguiente, marcasAlTerminar, turnosDe } from "./tresPantallas.ts";
import { tipoNutricion } from "./aCasa.ts";
import type { Escena, Guion, Respuestas } from "./tipos.ts";

const guiones = LISTA_GUIONES.filter((g) => !g.codigo.startsWith("BIE"));
const armar = (g: Guion, r: Respuestas = {}, dobleTarea = false) => {
  const es = escenasVisibles(g, r, { dobleTarea }).filter((e) => e.tipo !== "video");
  return { es, out: enTresPantallas(es) };
};
const plana = (es: Escena[]): Escena[] => es.flatMap((e) => (e.tipo === "grupo" ? plana(e.partes) : [e]));
const forma = (e: Escena) => (e.tipo === "grupo" ? e.forma : e.tipo);
// Todo lo que se puede elegir, elegido (la primera opción o la dada).
const elegido = (g: Guion): Respuestas => Object.fromEntries(g.escenas.flatMap((e) => (e.tipo === "elegir" ? [[e.clave, e.opciones[0].id]] : [])));

test("tres pantallas: una para alistarse, una para cerrar, y nada se pierde ni cambia de orden", () => {
  for (const g of guiones)
    for (const doble of [false, true])
      for (const r of [{}, elegido(g)]) {
        const { es, out } = armar(g, r, doble);
        assert.equal(out.filter((e) => forma(e) === "alistarse").length, partesDe(es).includes("antes") ? 1 : 0, `${g.codigo}: alistarse`);
        assert.equal(forma(out.at(-1)!), "cierre", `${g.codigo}: cierre`);
        assert.equal(out.filter((e) => forma(e) === "cierre").length, 1);
        assert.ok(!out.some((e) => e.tipo === "umbral"), `${g.codigo}: umbral`);
        assert.deepEqual(plana(out).map((e) => e.tipo), es.map((e) => e.tipo), `${g.codigo}: mismas escenas, mismo orden`);
        assert.deepEqual(partesDe(out), [...partesDe(out)].sort((a, b) => ["antes", "durante", "despues"].indexOf(a) - ["antes", "durante", "despues"].indexOf(b)));
      }
});

test("tres pantallas: las de conversar, armar, cocinar y vida diaria son exactamente tres", () => {
  const mas: string[] = [];
  for (const g of guiones) {
    const n = armar(g, elegido(g)).out.length;
    if (/^(PRE|VID)/.test(g.codigo)) assert.equal(n, 3, g.codigo);
    else if (/^(COG|REM|SEN)/.test(g.codigo) && n !== 3) mas.push(g.codigo);
  }
  // COG-004 tiene dos mazos de cartas escritos a mano: uno por pantalla.
  assert.deepEqual(mas, ["COG-004"]);
});

test("turnos: todo el texto de las escenas está en algún turno", () => {
  for (const g of guiones)
    for (const e of armar(g, elegido(g)).out) {
      if (e.tipo !== "grupo" || e.forma !== "juntos") continue;
      const { tema, turnos } = turnosDe(e.partes);
      assert.ok(turnos.length > 0, `${g.codigo}: sin turnos`);
      const todo = JSON.stringify([tema, turnos]);
      for (const p of e.partes) {
        const textos = p.tipo === "decir" ? [p.frase] : p.tipo === "consigna" ? [p.texto] : p.tipo === "cartas" ? p.cartas.map((c) => c.texto) : p.tipo === "leer" ? [p.texto] : "titulo" in p ? [p.titulo] : [];
        for (const t of textos) assert.ok(todo.includes(JSON.stringify(t)), `${g.codigo}: se perdió «${t}»`);
      }
      for (const t of turnos) assert.ok(escenaDeTurno(t));
    }
});

test("turnos: lo que se lee no queda a la vista con la pregunta", () => {
  for (const g of guiones)
    for (const e of armar(g, elegido(g)).out) {
      if (e.tipo !== "grupo" || e.forma !== "juntos") continue;
      for (const t of turnosDe(e.partes).turnos) if (t.foco?.tipo === "leer") assert.equal(t.pregunta, undefined, g.codigo);
    }
});

test("turnos: el último dice «Terminamos»; entre preguntas, «Otra pregunta»", () => {
  const q = (frase: string) => ({ intro: [], pregunta: { titulo: "", frase, otras: [] } });
  assert.equal(etiquetaSiguiente(q("¿A?"), undefined), "Terminamos");
  assert.equal(etiquetaSiguiente(q("¿A?"), q("¿B?")), "Otra pregunta");
  assert.equal(etiquetaSiguiente(q("Vamos."), q("¿B?")), "Lo que sigue");
});

test("misión: «Sí, la hicimos» marca la de hoy, una sola vez", () => {
  assert.deepEqual(marcasAlTerminar([true, false, false], true, false), [true, true, false]);
  assert.deepEqual(marcasAlTerminar([true, false, false], true, true), [true, false, false]);
  assert.deepEqual(marcasAlTerminar([true, false], false, false), [true, false]);
  assert.deepEqual(marcasAlTerminar([true, true], true, false), [true, true]);
  assert.deepEqual(marcasAlTerminar([], true, false), []);
});

test("nutrición: solo lo que se cocina dice «cocinás»", () => {
  for (const g of guiones.filter((x) => x.codigo.startsWith("PRE"))) {
    const t = JSON.stringify([g.mapa, g.escenas.find((e) => e.tipo === "antes")]);
    if (tipoNutricion(g.codigo) === "cocinar") assert.match(t, /Cocinás/, g.codigo);
    else assert.doesNotMatch(t, /[Cc]ocin(ás|ar)/, g.codigo);
  }
  assert.equal(tipoNutricion("PRE-027"), "mesa");
  assert.equal(tipoNutricion("COG-001"), null);
});

test("lo elegido se usa: la ruta de MOV-006 y las opciones de COG-012", () => {
  const ruta = GUIONES["MOV-006"].escenas.find((e) => e.tipo === "decir" && e.frase.includes("{ruta}"));
  assert.ok(ruta?.tipo === "decir");
  assert.equal(plantilla(ruta.frase, GUIONES["MOV-006"], { ruta: ["sillon", "ventana", "cocina"] }), "Andá al sillón y luego a la ventana y luego a la cocina.");
  assert.equal(plantilla(ruta.frase, GUIONES["MOV-006"], {}), "Andá a la mesa y luego a la puerta.");
  const cog = GUIONES["COG-012"];
  const q = cog.escenas.find((e) => e.tipo === "decir" && e.pista);
  assert.ok(q?.tipo === "decir");
  assert.match(plantilla(q.pista!, cog, { situacion: "medico" }), /medicinas o una olla/);
  assert.match(plantilla(q.pista!, cog, { situacion: "lluvia" }), /sombrilla/);
});
