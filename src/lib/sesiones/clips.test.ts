import { test } from "node:test";
import assert from "node:assert/strict";
import { CLIPS, SIN_VIDEO, avisoDe, clipDe, parDe, muestraVideo } from "./clips.ts";
import { GUIONES, LISTA_GUIONES, escenasVisibles, prepararEnUna } from "./index.ts";
import { lineaManosLibres } from "./manosLibres.ts";

const url = (c: string) => `https://x.supabase.co/storage/v1/object/public/media-resources/gerontogimnasia/${c.toLowerCase()}.mp4`;
const conVideo = LISTA_GUIONES.filter((g) => g.ejercicio && g.escenas.some((e) => e.tipo === "video"));

test("clips: todo ejercicio con video está marcado o va con dibujos, nunca las dos cosas", () => {
  assert.equal(conVideo.length, 49);
  for (const { codigo } of conVideo) assert.ok(codigo in CLIPS !== codigo in SIN_VIDEO, codigo);
});

test("clips: segundos en orden y una marca por cada fase", () => {
  for (const [codigo, c] of Object.entries(CLIPS)) {
    assert.ok(!!c.ciclo !== !!c.fases, `${codigo}: ciclo o fases`);
    for (const p of [...(c.ciclo ? [c.ciclo] : c.fases!.flat()), c.otra?.ciclo]) if (p) assert.ok(p[0] < p[1] && p[1] < 75, `${codigo}: ${p}`);
    const m = GUIONES[codigo].escenas.find((e) => e.tipo === "manosLibres");
    if (c.fases) {
      assert.ok(m?.tipo === "manosLibres", codigo);
      for (const l of c.fases) assert.equal(l.length, m.fases.length, `${codigo}: fases`);
    }
  }
});

test("clips: otro video no usa los segundos marcados, y los dudosos van con dibujos", () => {
  assert.ok(clipDe("GER-003", url("GER-003"), {}));
  assert.equal(clipDe("GER-003", "https://x/otro.mp4", {}), undefined);
  assert.equal(clipDe("GER-003", null, {}), undefined);
  // Los siete que se diferencian de la ficha: se ven, siempre con su aviso.
  for (const c of ["GER-004", "GER-005", "GER-007", "GER-009", "GER-012", "GER-025", "GER-028"]) assert.ok(clipDe(c, url(c), { forma: "pie" })?.aviso, c);
  // GER-025: nunca el pedazo con los ojos vendados (desde el segundo 19).
  assert.ok(CLIPS["GER-025"].ciclo![1] < 19);
  assert.equal(clipDe("GER-025", url("GER-025"), { forma: "sentado" }), null);
  assert.equal(clipDe("GER-017", url("GER-017"), { superficie: "suelo" }), null);
  assert.ok(clipDe("GER-017", url("GER-017"), { superficie: "cojin" }));
  // De pie y sentado son pedazos distintos; sin elegir, el principal.
  assert.deepEqual(clipDe("GER-045", url("GER-045"), {})?.ciclo, [14, 21.2]);
  assert.deepEqual(clipDe("GER-045", url("GER-045"), { forma: "pie" })?.ciclo, [14, 21.2]);
  assert.deepEqual(clipDe("GER-045", url("GER-045"), { forma: "sentado" })?.ciclo, [22, 27.6]);
  assert.deepEqual(parDe(CLIPS["GER-001"], 1, 1), [19, 21.6]);
  assert.equal(parDe(CLIPS["GER-006"], 1), null);
});

test("preparación: una sola pantalla antes del ejercicio, sin umbral ni textos perdidos", () => {
  for (const g of conVideo) {
    const es = escenasVisibles(g, {}, { dobleTarea: false });
    const ag = prepararEnUna(es);
    assert.ok(ag[0].tipo === "grupo" && ag[0].preparacion, g.codigo);
    assert.ok(!ag.some((e) => e.tipo === "umbral"), g.codigo);
    assert.ok(ag.length <= 4, `${g.codigo}: ${ag.length} pantallas`);
    const planas = ag.flatMap((e) => (e.tipo === "grupo" ? e.partes : [e])).map((e) => e.tipo);
    assert.deepEqual(planas, es.map((e) => e.tipo), g.codigo);
  }
});

test("series seguidas: sin contar «Uno», con el mínimo de la dosis y sus descansos", () => {
  const e = GUIONES["GER-015"].escenas.find((x) => x.tipo === "manosLibres");
  assert.ok(e?.tipo === "manosLibres");
  const l = lineaManosLibres(e);
  const fases = l.filter((t) => t.tipo === "fase");
  assert.equal(fases.length, 4, "2 series por 2 pies");
  assert.ok(fases.every((t) => t.segundos === 20 && !/^Uno/.test(t.voz!)));
  assert.equal(l.filter((t) => t.tipo === "descanso").length, 1);
});

test("«Con video» solo cuando hay un video para ver", () => {
  assert.equal(muestraVideo("GER-005", "gerontogimnasia/ger-005.mp4"), true);
  assert.equal(muestraVideo("GER-008", "gerontogimnasia/ger-008.mp4"), true);
  assert.equal(muestraVideo("GER-008", null), false);
});

test("el aviso sale con el video completo, aunque esa forma vaya con dibujos", () => {
  assert.match(avisoDe("GER-025", url("GER-025"), { forma: "sentado" })!, /ojos abiertos/);
  assert.match(avisoDe("GER-025", url("GER-025"), {})!, /ojos abiertos/);
  assert.match(avisoDe("GER-036", url("GER-036"), { forma: "sentado" })!, /con el pie/);
  assert.equal(avisoDe("GER-025", "https://x/otro.mp4", {}), undefined);
});
