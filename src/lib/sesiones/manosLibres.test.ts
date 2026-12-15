import { test } from "node:test";
import assert from "node:assert/strict";
import { lineaManosLibres, lineaMusica, numeroEnPalabras, segundosRestantes, vocesDe } from "./manosLibres.ts";
import { GUIONES } from "./index.ts";

const ger = GUIONES["GER-001"].escenas.find((e) => e.tipo === "manosLibres");
const mus = GUIONES["MUS-004"].escenas.find((e) => e.tipo === "musica");

test("manos libres: cada repetición con sus fases, los dos lados y el final", () => {
  assert.ok(ger?.tipo === "manosLibres");
  const l = lineaManosLibres(ger);
  const fases = l.filter((t) => t.tipo === "fase");
  assert.equal(fases.length, 5 * 2 * 2, "5 veces, 2 fases, 2 lados");
  assert.equal(l[0].tipo, "inicio");
  assert.equal(l.at(-1)?.tipo, "fin");
  assert.equal(l.filter((t) => t.tipo === "cambio").length, 1);
  assert.equal(fases[0].voz, "Uno. Estirá la rodilla.");
  assert.equal(fases[1].voz, "Bajá despacio.");
  assert.match(l.find((t) => t.tipo === "cambio")!.voz!, /pierna izquierda/);
});

test("manos libres: más despacio alarga solo las fases, con la misma cantidad de tramos", () => {
  assert.ok(ger?.tipo === "manosLibres");
  const normal = lineaManosLibres(ger);
  const lento = lineaManosLibres(ger, true);
  assert.equal(lento.length, normal.length);
  assert.equal(lento.find((t) => t.tipo === "fase")!.segundos, 4.5);
  assert.equal(lento[0].segundos, normal[0].segundos);
  assert.ok(segundosRestantes(lento, 0, 0) > segundosRestantes(normal, 0, 0));
});

test("música: las partes, el juego del alto y pausas que no se adivinan", () => {
  assert.ok(mus?.tipo === "musica");
  let k = 0;
  const azar = () => [0, 1, 0.5][k++ % 3];
  const l = lineaMusica(mus, azar);
  assert.deepEqual(l.filter((t) => t.tipo === "parte").map((t) => t.parte), [0, 1]);
  const altos = l.filter((t) => t.tipo === "alto");
  assert.equal(altos.length, mus.altos);
  assert.ok(altos.every((t) => t.musica === false && t.segundos >= 3 && t.segundos <= 5));
  assert.ok(l.filter((t) => t.tipo === "suena").every((t) => t.musica && t.segundos >= 6 && t.segundos <= 12));
  assert.equal(l.at(-1)?.tipo, "fin");
});

test("voces: sin repetidas y con números en palabras", () => {
  assert.ok(ger?.tipo === "manosLibres");
  const v = vocesDe(lineaManosLibres(ger));
  assert.equal(new Set(v).size, v.length);
  assert.equal(numeroEnPalabras(5), "Cinco");
});

test("formato nuevo: los momentos del mapa y de cada pantalla", () => {
  for (const c of ["GER-001", "COG-004", "MUS-004"]) {
    const g = GUIONES[c];
    assert.ok(g.mapa?.antes && g.mapa.durante && g.mapa.despues, `${c}: tiene el mapa completo`);
    assert.ok(g.invitacion, `${c}: tiene invitación`);
    for (const e of g.escenas) if (e.tipo !== "cierre") assert.ok(e.momento, `${c} ${e.tipo}: sin momento`);
    assert.equal(g.escenas[g.escenas[0].tipo === "seguridad" ? 1 : 0].tipo, "antes", `${c}: empieza por «Antes de llamarle»`);
  }
});
