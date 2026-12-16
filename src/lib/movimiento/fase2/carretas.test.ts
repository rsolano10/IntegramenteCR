import { test } from "node:test";
import assert from "node:assert/strict";
import { crearCarretas, pasosValidos, PASOS, type JuegoCarretas } from "./carretas";
import { poseDe, rodillaArriba } from "../simon/poseDe";
import type { PoseFrame } from "../pose/tipos";

const DT = 1 / 30;

// Bucle a 30 cuadros por segundo; Clara tarda 0,5 s en cada frase.
function simular(j: JuegoCarretas, pose: (t: number) => PoseFrame | null, hasta = 120) {
  const pedidas: string[] = [];
  let t = 0;
  let e = j.comenzar(t);
  let ultima = 0;
  let fin: { ficha: number; en: number } | null = null;
  while (e.fase !== "terminado" && t < hasta) {
    t += DT;
    if (e.vozPendiente && e.vozPendiente.ficha !== ultima) {
      ultima = e.vozPendiente.ficha;
      pedidas.push(e.vozPendiente.clave);
      fin = { ficha: ultima, en: t + 0.5 };
    }
    if (fin && t >= fin.en) {
      j.vozTermino(fin.ficha, t);
      fin = null;
    }
    e = j.actualizar(pose(t), t);
  }
  if (e.vozPendiente && e.vozPendiente.ficha !== ultima) pedidas.push(e.vozPendiente.clave);
  return { e, pedidas, t };
}

// Marcha alternada: cada 0,8 s sube una rodilla (0,4 s arriba, 0,4 s abajo).
const marcha = (t: number) => {
  const fase = Math.floor(t / 0.4);
  if (t < 3 || fase % 2 === 0) return poseDe();
  return poseDe(rodillaArriba(Math.floor(fase / 2) % 2 === 0 ? "right" : "left"));
};

test("marcha alternada: cuenta cada rodilla que sube y llega a Sarchí", () => {
  const j = crearCarretas({ pasos: 20, ritmo: "normal" });
  const { e, pedidas } = simular(j, marcha);
  assert.equal(e.fase, "terminado");
  assert.equal(e.pasos, 20);
  assert.equal(e.fraseFinal, "end-carretas");
  assert.deepEqual(pedidas.slice(0, 2), ["intro-carretas", "carretas-cantones"]);
  assert.ok(pedidas.includes("carretas-mitad"));
  assert.ok(pedidas.includes("carretas-casi"));
  assert.ok(!pedidas.includes("carretas-otra"));
  assert.ok(j.estadisticas().alternados >= 18);
});

test("dejar la rodilla arriba cuenta un solo paso (histéresis)", () => {
  const j = crearCarretas({ pasos: 20, ritmo: "normal" });
  const { e } = simular(j, (t) => (t < 3 ? poseDe() : poseDe(rodillaArriba("right"))), 30);
  assert.equal(e.pasos, 1);
  assert.equal(e.fase, "marchando");
  assert.ok(e.ayuda, "tras 8 s sin pasos, la ayuda en pantalla");
});

test("tres veces la misma rodilla: Clara pide la otra", () => {
  const j = crearCarretas({ pasos: 20, ritmo: "normal" });
  const { pedidas } = simular(j, (t) => (t < 3 || Math.floor(t / 0.4) % 2 === 0 ? poseDe() : poseDe(rodillaArriba("right"))), 40);
  assert.ok(pedidas.includes("carretas-otra"));
});

test("sin ver las rodillas no cuenta y avisa; sin cámara avanza con el tambor", () => {
  const j = crearCarretas({ pasos: 20, ritmo: "normal" });
  const { e } = simular(j, (t) => (t < 3 ? poseDe() : poseDe(rodillaArriba("right"), { sin: ["rightKnee", "leftKnee"] })), 20);
  assert.equal(e.pasos, 0);
  assert.ok(e.sinVer);

  const s = crearCarretas({ pasos: 20, ritmo: "animado", sinCamara: true });
  const r = simular(s, () => null);
  assert.equal(r.e.fase, "terminado");
  // 90 pulsos por minuto: 20 pasos en algo más de 13 s de marcha.
  assert.ok(r.t < 13.4 + 8, String(r.t));
});

test("la meta de pasos se acota", () => {
  assert.equal(pasosValidos(5), PASOS.min);
  assert.equal(pasosValidos(500), PASOS.max);
  assert.equal(pasosValidos("x"), PASOS.porDefecto);
});
