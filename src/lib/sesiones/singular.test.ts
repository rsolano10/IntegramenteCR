import { test } from "node:test";
import assert from "node:assert/strict";
import { LISTA_GUIONES, aTenerAMano } from "./index";
import { enSingular, guionEnSingular } from "./singular";

test("enSingular: tras «no» y «que», nunca el imperativo", () => {
  assert.equal(enSingular("Si duele, no lo hagan."), "Si duele, no lo hagás.");
  assert.equal(enSingular("No caminen ni suelten el apoyo"), "No caminés ni soltés el apoyo");
  assert.equal(enSingular("Hagan una pausa"), "Hacé una pausa");
});

test("los avisos de seguridad y lo de tener a mano le hablan a quien los lee", () => {
  const otraPersona = /(^|[^\p{L}])(su|sus|paren|déjenlo|usen|consulten|cambien|pidan|agreguen|háganlo|si le|se atraganta|tose|se siente|tu familiar|no l[oa]s? hacé)(?!\p{L})/iu;
  for (const g of LISTA_GUIONES) {
    const s = guionEnSingular(g);
    for (const t of [s.cuidado, ...aTenerAMano(s).map((i) => i.texto)]) if (t) assert.doesNotMatch(t, otraPersona, `${g.codigo}: ${t}`);
  }
});

test("gerontogimnasia 36 a 55: los cuidados y la elección de la forma, de vos", () => {
  for (const g of LISTA_GUIONES.filter((x) => x.codigo >= "GER-036" && x.codigo <= "GER-055")) {
    const s = guionEnSingular(g);
    const elegir = s.escenas.filter((e) => e.tipo === "elegir").flatMap((e) => [e.titulo, e.tipo === "elegir" ? (e.nota ?? "") : ""]);
    for (const t of [s.cuidado ?? "", s.frase, ...elegir]) assert.doesNotMatch(t, /(^|[^\p{L}])(le|les|se ha|usa|camina|hacen|pongan|insistan|que no (la|pise))(?!\p{L})/iu, `${g.codigo}: ${t}`);
  }
});
