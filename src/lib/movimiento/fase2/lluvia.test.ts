import { test } from "node:test";
import assert from "node:assert/strict";
import { crearAzar } from "../../actividades/azar";
import { crearLluvia, crearPatron, DetectorPalmadas, patronesValidos, PATRONES, type EstadoLluvia, type Golpe, type JuegoLluvia } from "./lluvia";
import { poseDe, type Cambios } from "../simon/poseDe";
import type { PoseFrame } from "../pose/tipos";

const DT = 1 / 30;

// La palma de una mano sobre una rodilla (el codo, arriba de la mano).
function palmaEn(g: Golpe): Cambios {
  const kx = g.rodilla === "right" ? 0.3 : -0.3;
  const ex = g.mano === "right" ? 0.55 : -0.55;
  return g.mano === "right" ? { rightWrist: [kx + (ex - kx) * 0.15, 2.0], rightElbow: [ex, 1.4] } : { leftWrist: [kx + (ex - kx) * 0.15, 2.0], leftElbow: [ex, 1.4] };
}
// La mano levantada, lejos de las rodillas.
const ARRIBA: Cambios = { rightWrist: [0.5, 0.6], rightElbow: [0.7, 0.4], leftWrist: [-0.5, 0.6], leftElbow: [-0.7, 0.4] };

type Jugador = (e: EstadoLluvia, t: number) => PoseFrame | null;

function simular(j: JuegoLluvia, jugador: Jugador, hasta = 300) {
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
    e = j.actualizar(jugador(e, t), t);
  }
  return { e, pedidas };
}

// Repite el patrón: medio segundo arriba, medio sobre la rodilla que toca.
const imitador =
  (equivocarse = false): Jugador =>
  (e, t) => {
    if (e.fase !== "turno" || !e.escuchando) return poseDe();
    const arriba = Math.floor(t / 0.5) % 2 === 0;
    if (arriba) return poseDe(ARRIBA);
    const g = e.patron[Math.min(e.indice, e.patron.length - 1)];
    return poseDe(palmaEn(equivocarse ? { mano: g.mano, rodilla: g.rodilla === "left" ? "right" : "left" } : g));
  };

test("detector: una palmada al bajar la mano; quieta sobre la rodilla no cuenta dos veces", () => {
  const d = new DetectorPalmadas();
  const g: Golpe = { mano: "right", rodilla: "left" };
  // Sin levantar antes, no cuenta.
  assert.deepEqual(d.palmadas(poseDe(palmaEn(g))), []);
  assert.deepEqual(d.palmadas(poseDe(ARRIBA)), []);
  assert.deepEqual(d.palmadas(poseDe(palmaEn(g))), [g]);
  assert.deepEqual(d.palmadas(poseDe(palmaEn(g))), []);
  // Mano derecha a su rodilla.
  d.palmadas(poseDe(ARRIBA));
  assert.deepEqual(d.palmadas(poseDe(palmaEn({ mano: "right", rodilla: "right" }))), [{ mano: "right", rodilla: "right" }]);
});

test("patrones: nivel 1 sin cruces, nunca tres iguales seguidas", () => {
  for (let s = 1; s < 40; s++) {
    const p1 = crearPatron(6, 1, crearAzar(s));
    assert.ok(p1.every((g) => g.mano === g.rodilla));
    const p2 = crearPatron(7, 2, crearAzar(s));
    for (let i = 2; i < p2.length; i++) assert.ok(!(p2[i].mano === p2[i - 1].mano && p2[i].rodilla === p2[i - 1].rodilla && p2[i].mano === p2[i - 2].mano && p2[i].rodilla === p2[i - 2].rodilla));
  }
  const cruzados = Array.from({ length: 30 }, (_, s) => crearPatron(6, 2, crearAzar(s))).flat().filter((g) => g.mano !== g.rodilla);
  assert.ok(cruzados.length > 0);
});

test("quien repite bien: el patrón crece de a una gota y termina con la lluvia", () => {
  const j = crearLluvia({ patrones: 6, nivel: 1, ritmo: "normal" }, crearAzar(3));
  const largos: number[] = [];
  const { e, pedidas } = simular(j, (es, t) => {
    if (es.fase === "mostrando" && largos[es.ronda] === undefined) largos[es.ronda] = es.patron.length;
    return imitador()(es, t);
  });
  assert.equal(e.fase, "terminado");
  assert.equal(e.fraseFinal, "end-lluvia");
  assert.deepEqual(largos, [2, 3, 4, 5, 5, 5]);
  assert.equal(j.estadisticas().aciertos, 6);
  assert.ok(pedidas.includes("lluvia-bien-2"));
  assert.ok(!pedidas.includes("lluvia-otra-vez"));
});

test("un fallo repite el mismo patrón; dos seguidos lo acortan", () => {
  const j = crearLluvia({ patrones: 4, nivel: 1, ritmo: "normal" }, crearAzar(5));
  const vistos: string[] = [];
  const { pedidas } = simular(j, (es, t) => {
    if (es.fase === "mostrando" && vistos.length === es.ronda) vistos.push(JSON.stringify(es.patron));
    return imitador(true)(es, t);
  });
  assert.equal(vistos[0], vistos[1], "tras el primer fallo, el mismo patrón");
  assert.ok(pedidas.includes("lluvia-otra-vez"));
  assert.ok(pedidas.includes("lluvia-mas-corto"));
});

test("sin palmadas: vence el tiempo y no se cuelga; sin ver, el reloj espera", () => {
  const j = crearLluvia({ patrones: 4, nivel: 2, ritmo: "tranquilo" }, crearAzar(7));
  const { e, pedidas } = simular(j, () => poseDe());
  assert.equal(e.fase, "terminado");
  assert.deepEqual(pedidas.slice(0, 2), ["intro-lluvia", "lluvia-cruzado"]);

  const k = crearLluvia({ patrones: 4, nivel: 1, ritmo: "normal" }, crearAzar(8));
  let visto: EstadoLluvia | null = null;
  simular(k, (es) => {
    if (es.fase === "turno") visto = es;
    return es.fase === "turno" ? poseDe({}, { sin: ["rightKnee", "leftKnee"] }) : poseDe();
  }, 40);
  assert.ok(visto && (visto as EstadoLluvia).sinVer && (visto as EstadoLluvia).fase === "turno");
});

test("sin cámara: «Listo» pasa al siguiente patrón", () => {
  const j = crearLluvia({ patrones: 4, nivel: 1, ritmo: "normal", sinCamara: true }, crearAzar(9));
  let t = 0;
  let e = j.comenzar(t);
  while (e.fase !== "terminado" && t < 200) {
    t += DT;
    if (e.vozPendiente) j.vozTermino(e.vozPendiente.ficha, t);
    if (e.esperaListo) j.listo(t);
    e = j.actualizar(null, t);
  }
  assert.equal(e.fase, "terminado");
  assert.equal(patronesValidos(1), PATRONES.min);
});
