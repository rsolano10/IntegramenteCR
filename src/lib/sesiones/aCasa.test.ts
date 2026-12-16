import { test } from "node:test";
import assert from "node:assert/strict";
import { GUIONES, GUIONES_ORIGINALES, LISTA_GUIONES, aTenerAMano, mapaDe, palabras, partesDe } from "./index.ts";
import { yaEnCasa } from "./aCasa.ts";
import { INVITACIONES } from "./invitaciones.ts";
import type { Escena } from "./tipos.ts";

const guiones = Object.values(GUIONES);
const plana = (es: Escena[]): Escena[] => es.flatMap((e) => (e.tipo === "grupo" ? plana(e.partes) : [e]));

test("casa: toda escena tiene parte y momento, y las partes van en orden", () => {
  const orden = ["antes", "durante", "despues"];
  for (const g of guiones) {
    for (const e of plana(g.escenas)) if (e.tipo !== "cierre") assert.ok(e.momento, `${g.codigo} ${e.tipo}: sin momento`);
    const p = partesDe(g.escenas);
    for (let i = 1; i < p.length; i++) assert.ok(orden.indexOf(p[i]) >= orden.indexOf(p[i - 1]), `${g.codigo}: partes fuera de orden`);
    assert.ok(p.includes("durante"), `${g.codigo}: sin durante`);
  }
});

test("casa: nada que tocar con el teléfono en la mesa", () => {
  for (const g of guiones) for (const e of plana(g.escenas)) if (e.momento === "mesa") assert.ok(["manosLibres", "descanso", "musica"].includes(e.tipo), `${g.codigo}: ${e.tipo} en la mesa pide tocar`);
});

test("casa: no se pierde ningún texto validado al migrar", () => {
  for (const o of GUIONES_ORIGINALES) {
    if (yaEnCasa(o)) continue;
    const todo = JSON.stringify(GUIONES[o.codigo].escenas);
    for (const e of o.escenas) {
      if (e.tipo === "decir") assert.ok(todo.includes(JSON.stringify(e.frase)), `${o.codigo}: se perdió «${e.frase}»`);
      if (e.tipo === "consigna") assert.ok(todo.includes(e.texto.slice(0, 30)), `${o.codigo}: se perdió «${e.texto}»`);
      if (e.tipo === "preparar") for (const it of e.items) assert.ok(todo.includes(JSON.stringify(it.texto)), `${o.codigo}: se perdió «${it.texto}»`);
    }
  }
});

test("casa: una escena «antes» en toda actividad con algo que preparar", () => {
  for (const g of guiones) {
    if (g.codigo.startsWith("BIE")) continue;
    assert.equal(plana(g.escenas).filter((e) => e.tipo === "antes").length, 1, `${g.codigo}: una sola «antes»`);
  }
});

test("casa: mapa escrito e invitación en todas, cortos", () => {
  for (const g of guiones) {
    assert.ok(g.mapa?.antes && g.mapa.durante && g.mapa.despues, `${g.codigo}: mapa`);
    assert.ok(g.invitacion?.endsWith("?"), `${g.codigo}: invitación como pregunta`);
    assert.ok(palabras(g.invitacion!) <= 14, `${g.codigo}: invitación larga`);
    for (const x of mapaDe(g)) assert.ok(palabras(x.texto) <= 18, `${g.codigo}: «${x.texto}»`);
  }
  for (const [c, t] of Object.entries(INVITACIONES)) assert.doesNotMatch(t, /\b(él|ella|solo|sola)\b/i, `${c}: género`);
});

// ─── Evaluación como familia (2026-12-16) ───
import { A_MANO } from "./aMano.ts";
import { sinRegistro, type EntradaMapa } from "./partes.ts";

test("aCasa: lo que pide la ficha está en «a tener a mano»", () => {
  for (const codigo of Object.keys(A_MANO)) {
    const g = GUIONES[codigo];
    if (!g || yaEnCasa(GUIONES_ORIGINALES.find((x) => x.codigo === codigo)!)) continue;
    assert.ok(aTenerAMano(g).length > 0, `${codigo}: lista a la vista`);
  }
  assert.deepEqual(aTenerAMano(GUIONES["SEN-007"]).map((i) => i.icono), ["foto", "lluvia", "taza", "nariz"]);
});

test("aCasa: antes de llamar, todo es «solo vos»", () => {
  for (const g of LISTA_GUIONES) {
    const partes = partesDe(g.escenas);
    g.escenas.forEach((e, i) => {
      if (partes[i] === "antes" && e.momento) assert.equal(e.momento, "vos", `${g.codigo}: ${e.tipo} en antes`);
    });
  }
});

test("aCasa: en nutrición se elige antes de cocinar y la misión va al final", () => {
  for (const g of LISTA_GUIONES.filter((x) => x.codigo.startsWith("PRE"))) {
    for (const e of g.escenas) {
      if (e.tipo === "elegir" && !e.doble) assert.equal(e.parte, "antes", `${g.codigo}: «${e.titulo}» se elige antes`);
      if (e.tipo === "mision") assert.equal(e.parte, "despues", `${g.codigo}: la misión, al cerrar`);
    }
  }
});

test("aCasa: toda reminiscencia ofrece guardar en el álbum", () => {
  for (const g of LISTA_GUIONES.filter((x) => x.codigo.startsWith("REM"))) assert.ok(g.escenas.some((e) => e.tipo === "recuerdo"), g.codigo);
});

test("partes: sin registro, el mapa no promete marcar cómo salió", () => {
  const m = (texto: string): EntradaMapa[] => [{ parte: "despues", momento: "pantalla", texto }];
  assert.equal(sinRegistro(m("Marcan cómo salió, con un toque."))[0].texto, "Esta vez queda como práctica: no hace falta marcar nada.");
  assert.equal(sinRegistro(m("Repasan lo que armaron y marcan cómo salió."))[0].texto, "Repasan lo que armaron.");
  assert.equal(sinRegistro(m("Marcan cómo se siente y cómo salió."))[0].texto, "Marcan cómo se siente.");
  assert.equal(sinRegistro(m("Marcan cómo salió y las veces que lo hagan esta semana."))[0].texto, "Marcan las veces que lo hagan esta semana.");
  assert.equal(sinRegistro(m("Si quieren, guardan algo que contó."))[0].texto, "Si quieren, guardan algo que contó.");
});
