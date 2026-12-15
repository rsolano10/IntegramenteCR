import { test } from "node:test";
import assert from "node:assert/strict";
import { GUIONES, agruparEscenas, avanceDeParte, conUmbral, mapaDe, palabras, parteEn, partesDe } from "./index.ts";

const guiones = Object.entries(GUIONES);

test("partes: toda actividad tiene durante y termina en después", () => {
  for (const [codigo, g] of guiones) {
    const partes = partesDe(g.escenas);
    assert.ok(partes.includes("durante"), `${codigo}: sin «durante»`);
    assert.equal(partes.at(-1), "despues", `${codigo}: no termina en «después»`);
    // Las partes van en orden y sin volver atrás.
    const orden = ["antes", "durante", "despues"];
    for (let i = 1; i < partes.length; i++) assert.ok(orden.indexOf(partes[i]) >= orden.indexOf(partes[i - 1]), `${codigo}: las partes vuelven atrás en ${i}`);
  }
});

test("partes: el umbral va solo si hubo «antes», justo al empezar «durante»", () => {
  for (const [codigo, g] of guiones) {
    const es = agruparEscenas(g.escenas);
    const con = conUmbral(es);
    const k = con.findIndex((e) => e.tipo === "umbral");
    if (partesDe(es)[0] === "antes") {
      assert.ok(k > 0, `${codigo}: le falta el umbral`);
      assert.equal(parteEn(con, k - 1), "antes");
      assert.equal(parteEn(con, k), "durante");
      assert.equal(con.length, es.length + 1);
    } else {
      assert.equal(k, -1, `${codigo}: umbral de más`);
    }
  }
});

test("partes: el avance cuenta pantallas dentro de la parte", () => {
  const con = conUmbral(agruparEscenas(GUIONES["GER-001"].escenas));
  assert.deepEqual(avanceDeParte(con, -1), { parte: "antes", n: 0, de: avanceDeParte(con, 0).de });
  const ultima = avanceDeParte(con, con.length - 1);
  assert.equal(ultima.parte, "despues");
  assert.equal(ultima.n, ultima.de);
});

test("mapa: tres entradas para toda actividad, cortas y con su momento", () => {
  for (const [codigo, g] of guiones) {
    const mapa = mapaDe(g);
    assert.deepEqual(mapa.map((x) => x.parte), ["antes", "durante", "despues"], codigo);
    for (const x of mapa) {
      assert.ok(palabras(x.texto) <= 18, `${codigo} ${x.parte}: «${x.texto}»`);
      assert.ok(["vos", "mesa", "pantalla"].includes(x.momento));
    }
  }
  // Lo escrito en el guion manda sobre el resumen automático.
  assert.match(mapaDe(GUIONES["GER-001"])[1].texto, /cuenta en voz alta/);
  assert.match(mapaDe(GUIONES["GER-002"])[0].texto, /cuándo parar/);
  assert.match(mapaDe(GUIONES["COG-001"])[1].texto, /onversan/);
});
