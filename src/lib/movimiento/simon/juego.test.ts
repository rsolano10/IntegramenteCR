import { test } from "node:test";
import assert from "node:assert/strict";
import { crearAzar } from "../../actividades/azar";
import type { PoseFrame } from "../pose/tipos";
import { crearJuego, EXCLUIDAS_CASA, GRAN_FINAL, MOVIMIENTO_COLOR, ruletaPara, type ConfigSimon, type EstadoSimon, type JuegoSimon } from "./juego";
import { articulaciones, espejo, familia, ruleta } from "./movimientos";
import { CUMPLE, espejar, poseDe, REPOSO } from "./poseDe";
import { multiplicador, ganancia, record } from "./puntos";
import { resumenSimon, describirError } from "./resumen";

const DT = 1 / 30;
const base = (c: Partial<ConfigSimon> = {}): ConfigSimon => ({ modo: "consultorio", nivel: 1, rondas: 8, trampas: true, subirSolo: false, correccionDeLado: true, mostrarPuntos: true, ...c });

type Jugador = (e: EstadoSimon, t: number) => PoseFrame | null;
// Hace lo que Simón dice; en las trampas se queda quieto.
const obediente: Jugador = (e) => (e.fase === "orden" && e.esSimon && e.escuchando && e.movimiento ? poseDe(CUMPLE[e.movimiento]) : poseDe());

// Simula el bucle a 30 cuadros por segundo. Clara tarda `voz` s en cada frase.
function simular(j: JuegoSimon, jugador: Jugador, o: { voz?: number; hasta?: number; seguimiento?: (t: number) => boolean; cada?: (e: EstadoSimon, t: number) => void } = {}) {
  const voz = o.voz ?? 0.8;
  const pedidas: string[] = [];
  let t = 0;
  let e = j.comenzar(t);
  let fin: { ficha: number; en: number } | null = null;
  let ultimaFicha = 0;
  while (e.fase !== "terminado" && t < (o.hasta ?? 600)) {
    t += DT;
    if (e.vozPendiente && e.vozPendiente.ficha !== ultimaFicha) {
      ultimaFicha = e.vozPendiente.ficha;
      pedidas.push(e.vozPendiente.clave);
      fin = { ficha: ultimaFicha, en: t + voz };
    }
    if (fin && t >= fin.en) {
      j.vozTermino(fin.ficha, t);
      fin = null;
    }
    e = j.actualizar(jugador(e, t), t, o.seguimiento ? o.seguimiento(t) : true);
    o.cada?.(e, t);
  }
  if (e.vozPendiente && e.vozPendiente.ficha !== ultimaFicha) pedidas.push(e.vozPendiente.clave);
  return { e, pedidas, t };
}

test("una partida obediente termina con todas las rondas acertadas", () => {
  const j = crearJuego(base(), crearAzar(1));
  const { e } = simular(j, obediente);
  assert.equal(e.fase, "terminado");
  const r = j.resultados();
  assert.equal(r.length, 8);
  assert.ok(r.every((x) => x.outcome === "ok" || x.outcome === "avoided"), JSON.stringify(r.map((x) => x.outcome)));
});

test("nada se evalúa mientras Clara habla; el reloj arranca 0,2 s después", () => {
  const j = crearJuego(base({ trampas: false }), crearAzar(2));
  let t = 0;
  let e = j.comenzar(t);
  // Avanza hasta la primera orden, con la voz siempre terminada al instante.
  while (e.fase !== "orden") {
    t += DT;
    if (e.vozPendiente) j.vozTermino(e.vozPendiente.ficha, t);
    e = j.actualizar(poseDe(), t, true);
  }
  const m = e.movimiento!;
  const ficha = e.vozPendiente!.ficha;
  // 3 s haciendo el movimiento mientras Clara sigue hablando: no cuenta.
  for (let i = 0; i < 90; i++) {
    t += DT;
    e = j.actualizar(poseDe(CUMPLE[m]), t, true);
  }
  assert.equal(e.fase, "orden");
  assert.equal(e.progresoSostener, 0);
  j.vozTermino(ficha, t);
  const fin = t;
  t += 0.1;
  e = j.actualizar(poseDe(CUMPLE[m]), t, true);
  assert.equal(e.escuchando, false, "a los 0,1 s todavía no escucha");
  t = fin + 0.25;
  e = j.actualizar(poseDe(CUMPLE[m]), t, true);
  assert.equal(e.escuchando, true);
});

test("las dos primeras rondas nunca son trampa; nunca dos trampas seguidas; nunca el mismo movimiento seguido", () => {
  for (let semilla = 1; semilla <= 40; semilla++) {
    const j = crearJuego(base({ nivel: 3, rondas: 20 }), crearAzar(semilla));
    simular(j, obediente);
    const r = j.resultados();
    assert.ok(r[0].simon && r[1].simon, `semilla ${semilla}`);
    for (let i = 1; i < r.length; i++) {
      assert.ok(r[i].simon || r[i - 1].simon, `dos trampas seguidas (semilla ${semilla})`);
      assert.notEqual(r[i].move, r[i - 1].move, `mismo movimiento seguido (semilla ${semilla})`);
    }
  }
});

test("reposo antes de la orden: con los brazos arriba, Clara pide bajarlos una vez", () => {
  const j = crearJuego(base({ trampas: false }), crearAzar(3));
  const brazosArriba: Jugador = (e) => (e.fase === "listo" ? poseDe(CUMPLE.bothArmsUp) : poseDe());
  const { pedidas } = simular(j, brazosArriba, { hasta: 40 });
  const rest = pedidas.filter((k) => k === "rest-2").length;
  assert.ok(rest >= 1, "dijo «rest»");
  // Una por ronda como máximo.
  assert.ok(rest <= j.resultados().length + 1);
});

test("nivel 1: corrección de lado una vez, la segunda cuenta como error de lado", () => {
  const j = crearJuego(base({ trampas: false, rondas: 6 }), crearAzar(4));
  let primera: string | null = null;
  const alReves: Jugador = (e) => {
    if (e.fase === "orden" && e.escuchando && e.movimiento && espejo(e.movimiento)) {
      primera ??= e.movimiento;
      return poseDe(espejar(CUMPLE[e.movimiento]));
    }
    return e.fase === "orden" && e.escuchando && e.movimiento ? poseDe(CUMPLE[e.movimiento]) : poseDe();
  };
  const { pedidas } = simular(j, alReves);
  const r = j.resultados();
  assert.ok(pedidas.some((k) => k === "fix-right" || k === "fix-left"), "Clara corrige el lado");
  const conLado = r.filter((x) => espejo(x.move));
  assert.ok(conLado.length > 0);
  assert.ok(conLado.every((x) => x.outcome === "side"), JSON.stringify(conLado));
  assert.ok(primera);
});

test("ayuda silenciosa: tras dos fallos la ventana se alarga 2,5 s", () => {
  const j = crearJuego(base({ trampas: false, rondas: 3 }), crearAzar(5));
  const inicios: number[] = [];
  const fines: number[] = [];
  let antes = false;
  simular(j, () => poseDe(), {
    cada: (e, t) => {
      if (e.escuchando && !antes) inicios.push(t);
      if (!e.escuchando && antes) fines.push(t);
      antes = e.escuchando;
    },
  });
  const dur = fines.map((f, i) => f - inicios[i]);
  // Nivel 1 consultorio: 9 s; la tercera, 9 + 2,5.
  assert.ok(Math.abs(dur[0] - 9) < 0.1 && Math.abs(dur[1] - 9) < 0.1, String(dur));
  assert.ok(Math.abs(dur[2] - 11.5) < 0.1, String(dur));
  assert.deepEqual(j.resultados().map((r) => r.outcome), ["timeout", "timeout", "timeout"]);
});

test("una ficha vieja de voz se ignora", () => {
  const j = crearJuego(base(), crearAzar(6));
  const e = j.comenzar(0);
  const vieja = e.vozPendiente!.ficha;
  // Una frase nueva (la siguiente) reemplaza a la anterior.
  let t = 0;
  let s = e;
  while (s.vozPendiente?.ficha === vieja && t < 30) {
    t += DT;
    s = j.actualizar(poseDe(), t, true);
  }
  j.vozTermino(vieja, t);
  s = j.actualizar(poseDe(), t + DT, true);
  assert.ok(s.vozPendiente && s.vozPendiente.ficha !== vieja, "la voz nueva sigue pendiente");
});

test("perder el seguimiento congela el reloj y nunca da timeout", () => {
  const j = crearJuego(base({ trampas: false, rondas: 1 }), crearAzar(7));
  let enPausa = 0;
  // Sin verse bien desde el segundo 8 en adelante.
  const { e } = simular(j, () => poseDe(), {
    hasta: 120,
    seguimiento: (t) => t < 8,
    cada: (s) => {
      if (s.fase === "pausaSeguimiento") enPausa++;
    },
  });
  assert.equal(e.fase, "pausaSeguimiento");
  assert.equal(j.resultados().length, 0, "sin resultado");
  assert.ok(enPausa > 0);
  assert.equal(e.pausaLarga, true, "más de 15 s ofrece volver a colocar");
});

test("pasar y terminar en cualquier fase", () => {
  const j = crearJuego(base(), crearAzar(8));
  let t = 0;
  let e = j.comenzar(t);
  j.pasar(t);
  const vistas = new Set<string>();
  while (e.fase !== "terminado" && t < 200) {
    t += DT;
    if (e.vozPendiente) j.vozTermino(e.vozPendiente.ficha, t);
    e = j.actualizar(poseDe(), t, true);
    if (!vistas.has(e.fase)) {
      vistas.add(e.fase);
      j.pasar(t);
    }
  }
  assert.ok(j.resultados().some((r) => r.outcome === "skipped"));
  const k = crearJuego(base(), crearAzar(9));
  k.comenzar(0);
  k.terminar(1);
  assert.equal(k.estado().fase, "terminado");
  k.terminar(2);
  assert.equal(k.estado().fase, "terminado");
});

// ─── Solo casa ───

test("casa: ninguna clave excluida, sin subir de nivel, sin marcador y sin resultados guardados", () => {
  for (let semilla = 1; semilla <= 20; semilla++) {
    const j = crearJuego(base({ modo: "casa", rondas: 12, subirSolo: true, mostrarPuntos: true }), crearAzar(semilla));
    let marcador = false;
    let nivelMax = 1;
    // Mezcla de aciertos rápidos (rachas), fallos y tiempos agotados.
    const jugador: Jugador = (e, t) => (e.fase === "orden" && e.escuchando && e.movimiento && Math.floor(t) % 3 !== 0 ? poseDe(CUMPLE[e.movimiento]) : poseDe());
    const { pedidas } = simular(j, jugador, {
      cada: (e) => {
        if (e.marcador) marcador = true;
        nivelMax = Math.max(nivelMax, e.nivel);
        assert.equal(e.tiempoRestante, null);
      },
    });
    const malas = pedidas.filter(EXCLUIDAS_CASA);
    assert.deepEqual(malas, [], `semilla ${semilla}`);
    assert.equal(marcador, false);
    assert.equal(nivelMax, 1);
    assert.deepEqual(j.resultados(), []);
    assert.ok(["end-great", "end-atento", "end-corrigio"].includes(pedidas[pedidas.length - 1]), pedidas[pedidas.length - 1]);
  }
});

test("casa: sin sonido de error", () => {
  const j = crearJuego(base({ modo: "casa", rondas: 4 }), crearAzar(10));
  const sonidos = new Set<string>();
  simular(j, () => poseDe(), { cada: (e) => e.sonido && sonidos.add(e.sonido.nombre) });
  assert.equal(sonidos.has("oops"), false);
});

test("casa con depuración: devuelve los resultados (solo en el dispositivo)", () => {
  const j = crearJuego(base({ modo: "casa", rondas: 2, depurar: true }), crearAzar(11));
  simular(j, obediente);
  assert.equal(j.resultados().length, 2);
});

test("casa sin cámara: espera «Listo», nunca evalúa y cierra con end-nocam", () => {
  const j = crearJuego(base({ modo: "casa", rondas: 3, sinCamara: true }), crearAzar(12));
  const { pedidas, e } = simular(j, () => null, {
    hasta: 200,
    cada: (s, t) => {
      if (s.esperaListo) j.pasar(t);
    },
  });
  assert.equal(e.fase, "terminado");
  assert.equal(pedidas.filter((k) => k === "nocam-ready").length, 1);
  assert.equal(pedidas[pedidas.length - 1], "end-nocam");
});

// ─── Solo consultorio ───

test("puntos iguales a los del Swift", () => {
  assert.equal(multiplicador(1), 1);
  assert.equal(multiplicador(11), 2);
  assert.equal(multiplicador(30), 2);
  // Acierto inmediato, sin racha previa: 150.
  assert.equal(ganancia({ tipo: "acierto", reaccion: 0, ventana: 9, corregido: false, racha: 1 }), 150);
  // A mitad de la ventana, tercer acierto seguido: (100 + 25) × 1,2.
  assert.equal(ganancia({ tipo: "acierto", reaccion: 4.5, ventana: 9, corregido: false, racha: 3 }), 150);
  // Corregido: la mitad.
  assert.equal(ganancia({ tipo: "acierto", reaccion: 0, ventana: 9, corregido: true, racha: 1 }), 75);
  // Trampa evitada: 100 × multiplicador.
  assert.equal(ganancia({ tipo: "trampa", racha: 5 }), 140);
  assert.equal(record([{ puntos: 300 }, { puntos: null }, { puntos: 1200 }]), 1200);
});

test("consultorio: sube de nivel solo tras 4 aciertos seguidos", () => {
  const j = crearJuego(base({ subirSolo: true, rondas: 10, trampas: false }), crearAzar(13));
  const { pedidas } = simular(j, obediente);
  assert.ok(pedidas.includes("levelup-2"));
  const r = j.resultados();
  assert.equal(r[3].level, 1);
  assert.equal(r[4].level, 2);
});

test("consultorio: récord y marcador", () => {
  const j = crearJuego(base({ rondas: 4, trampas: false, mejorAnterior: 100 }), crearAzar(14));
  const { e, pedidas } = simular(j, obediente);
  assert.ok(e.marcador && e.marcador.puntos > 100);
  assert.equal(e.nuevoRecord, true);
  assert.equal(pedidas[pedidas.length - 1], "end-record");
});

test("resumen: conteos, lado pedido y lectura orientativa", () => {
  const r = resumenSimon([
    { round: 1, level: 1, simon: true, move: "rightArmUp", outcome: "side", did: "leftArmUp", reaction: null },
    { round: 2, level: 1, simon: true, move: "rightKneeUp", outcome: "fixed", did: "leftKneeUp", reaction: 2 },
    { round: 3, level: 1, simon: false, move: "bothArmsUp", outcome: "caught", did: null, reaction: null },
    { round: 4, level: 1, simon: false, move: "handsOnHead", outcome: "avoided", did: null, reaction: null },
    { round: 5, level: 1, simon: true, move: "palmsTogether", outcome: "ok", did: null, reaction: 1.5 },
  ]);
  assert.equal(r.sideErrors, 1);
  assert.equal(r.corrected, 1);
  assert.deepEqual(r.ladoPedido, { right: 2, left: 0 });
  assert.ok(r.lectura[0].includes("sobre todo cuando se pedía la derecha"));
  assert.ok(r.lectura.some((l) => l.includes("trampas")));
  assert.equal(describirError(r.errores[0]), "Pidió «Brazo derecho arriba» e hizo «Brazo izquierdo arriba»");
});

// ─── Mejoras de juego ───

test("ruleta: sin lo que se evita y sin rodillas; si quedan pocos, completa con otros niveles", () => {
  const sinHombroAlto = ruletaPara(1, ["rightArmUp", "leftArmUp", "bothArmsUp", "handsOnHead", "clapAbove"]);
  assert.ok(sinHombroAlto.length >= 3);
  assert.ok(!sinHombroAlto.some((m) => ["rightArmUp", "leftArmUp", "bothArmsUp", "handsOnHead", "clapAbove"].includes(m)));
  const sinRodillas = ruletaPara(3, [], true);
  assert.ok(sinRodillas.every((m) => !articulaciones(m).some((j) => j.endsWith("Knee"))), JSON.stringify(sinRodillas));
  assert.deepEqual(ruletaPara(2), ruleta(2));
});

test("arco: calentamiento con brazos o rodillas, gran final festivo y nunca trampa al final", () => {
  for (let semilla = 1; semilla <= 30; semilla++) {
    const j = crearJuego(base({ nivel: 2, rondas: 8 }), crearAzar(semilla));
    const { pedidas } = simular(j, obediente);
    const r = j.resultados();
    assert.ok(["arms", "knees"].includes(familia(r[0].move)) && ["arms", "knees"].includes(familia(r[1].move)), `semilla ${semilla}`);
    assert.equal(r[7].simon, true);
    if (r[6].move !== GRAN_FINAL[2]) assert.equal(r[7].move, GRAN_FINAL[2], `semilla ${semilla}`);
    assert.ok(pedidas.includes("final"));
  }
});

test("movimientos a evitar: nunca salen en la partida", () => {
  const evitar = ["leanLeft", "leanRight", "rightKneeUp", "leftKneeUp"] as const;
  for (let semilla = 1; semilla <= 15; semilla++) {
    const j = crearJuego(base({ nivel: 2, rondas: 12, evitar: [...evitar] }), crearAzar(semilla));
    simular(j, obediente);
    assert.ok(j.resultados().every((x) => !(evitar as readonly string[]).includes(x.move)));
  }
});

test("ritmo: animado es más corto que tranquilo; intro corta desde la segunda vez", () => {
  const duracion = (ritmo: "tranquilo" | "animado") => simular(crearJuego(base({ ritmo, trampas: false }), crearAzar(5)), obediente).t;
  assert.ok(duracion("animado") < duracion("tranquilo"));
  const corta = simular(crearJuego(base({ introCorta: true }), crearAzar(5)), obediente).pedidas;
  assert.equal(corta[0], "intro-short");
  const larga = simular(crearJuego(base(), crearAzar(5)), obediente).pedidas;
  assert.equal(larga[0], "intro-2");
});

test("sin rodillas: Clara lo avisa después de la intro y no pide rodillas", () => {
  const j = crearJuego(base({ nivel: 3, sinRodillas: true }), crearAzar(6));
  const { pedidas } = simular(j, obediente);
  assert.deepEqual(pedidas.slice(0, 2), ["intro-short", "sin-rodillas"]);
  assert.ok(j.resultados().every((x) => !articulaciones(x.move).some((k) => k.endsWith("Knee"))));
});

test("secuencia: dice los dos en cola y cuenta solo si los hace en orden", () => {
  let vistas = 0;
  for (let semilla = 1; semilla <= 20; semilla++) {
    const j = crearJuego(base({ nivel: 2, rondas: 10, trampas: false, secuencias: true }), crearAzar(semilla));
    const { pedidas } = simular(j, obediente);
    const r = j.resultados();
    const conSec = r.filter((x) => x.secuencia);
    vistas += conSec.length;
    assert.ok(conSec.every((x) => x.outcome === "ok"), JSON.stringify(conSec));
    for (let i = 1; i < r.length; i++) assert.ok(!(r[i].secuencia && r[i - 1].secuencia), "nunca dos seguidas");
    assert.ok(!r[r.length - 1].secuencia, "nunca en el gran final");
    if (conSec.length) {
      const i = pedidas.indexOf("seq-intro");
      assert.equal(pedidas[i + 2], "seq-despues");
      assert.ok(pedidas[i + 1].startsWith("trap-") && pedidas[i + 3].startsWith("trap-"));
    }
  }
  assert.ok(vistas > 0, "con 20 semillas aparece alguna secuencia");
  // Al revés (primero el segundo): no cuenta.
  const j = crearJuego(base({ nivel: 2, rondas: 10, trampas: false, secuencias: true }), crearAzar(3));
  const alReves: Jugador = (e) => (e.fase === "orden" && e.escuchando && e.secuencia ? poseDe(CUMPLE[e.secuencia[1]]) : obediente(e, 0));
  simular(j, alReves);
  assert.ok(j.resultados().filter((x) => x.secuencia).every((x) => x.outcome === "timeout"));
});

test("un familiar hace de Simón: Clara no dice órdenes ni resultados; el reloj espera la elección", () => {
  const j = crearJuego(base({ modo: "casa", rondas: 4, simonFamiliar: true }), crearAzar(8));
  let eligio = 0;
  const { pedidas } = simular(j, (e, t) => {
    if (e.esperaFamiliar) {
      eligio++;
      j.elegirFamiliar(eligio % 2 === 1, t);
    }
    return obediente(e, t);
  });
  assert.equal(pedidas[0], "intro-familiar");
  assert.ok(!pedidas.some((k) => k.startsWith("simon-") || k.startsWith("trap-") || k.startsWith("ok-") || k.startsWith("avoided-")), JSON.stringify(pedidas));
  assert.equal(pedidas[pedidas.length - 1], "end-familiar");
  assert.equal(eligio, 4);
});

test("casa con movimientos nuevos permitidos: suma, sin hablar de niveles ni confeti", () => {
  const j = crearJuego(base({ modo: "casa", rondas: 12, subirEnCasa: true, trampas: false }), crearAzar(9));
  let confeti = 0;
  const { pedidas, e } = simular(j, obediente, { cada: (x) => x.fase !== "terminado" && x.celebrar !== null && (confeti = 1) });
  assert.ok(pedidas.includes("casa-nuevos-2"));
  assert.ok(!pedidas.some(EXCLUIDAS_CASA));
  assert.equal(confeti, 0);
  assert.equal(e.fraseFinal, "end-nuevos");
});

test("trampas: medio segundo más de pausa antes de decirlas", () => {
  // Con voz instantánea, desde que termina el giro hasta la orden.
  const pausas: { trampa: boolean; s: number }[] = [];
  const j = crearJuego(base({ nivel: 3, rondas: 20 }), crearAzar(21));
  let desde = 0;
  let antes = "";
  simular(j, obediente, {
    voz: 0.01,
    cada: (e, t) => {
      if (e.fase === "listo" && antes !== "listo") desde = t;
      if (e.fase === "orden" && antes === "listo") pausas.push({ trampa: !e.esSimon, s: t - desde });
      antes = e.fase;
    },
  });
  const media = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const conTrampa = pausas.filter((p) => p.trampa).map((p) => p.s);
  const sin = pausas.filter((p) => !p.trampa).map((p) => p.s);
  assert.ok(conTrampa.length && sin.length);
  assert.ok(media(conTrampa) - media(sin) > 0.4, `${media(conTrampa)} vs ${media(sin)}`);
});

test("el yigüirro canta: solo brazos, canto antes de cada orden, sin gran final ni subir de nivel", () => {
  for (const semilla of [1, 2, 3, 4]) {
    const j = crearJuego(base({ modo: "casa", variante: "yiguirro", rondas: 12, subirEnCasa: true, secuencias: true, simonFamiliar: true }), crearAzar(semilla));
    const { e, pedidas } = simular(j, obediente);
    assert.equal(e.fase, "terminado");
    assert.equal(e.variante, "yiguirro");
    assert.deepEqual(pedidas.slice(0, 5), ["intro-yiguirro", "este-yiguirro", "ave-yiguirro", "este-zanate", "ave-zanate"]);
    // Nunca «Simón dice» ni secuencias, gran final o movimientos nuevos.
    assert.ok(!pedidas.some((k) => /^simon-|^seq-|^final$|^casa-nuevos|^level-/.test(k)), pedidas.join(","));
    // Cada orden: primero el pájaro y después el movimiento (sin «Simón dice»).
    pedidas.forEach((k, i) => {
      if (i > 4 && (k === "ave-yiguirro" || k === "ave-zanate")) assert.match(pedidas[i + 1], /^trap-(rightArmUp|leftArmUp|bothArmsUp)$/);
    });
    assert.equal(e.fraseFinal, "end-yiguirro");
    assert.ok(e.ruleta.every((m) => ["rightArmUp", "leftArmUp", "bothArmsUp"].includes(m)));
  }
});

test("el yigüirro canta: el zanate es la trampa y sus frases son propias", () => {
  const j = crearJuego(base({ variante: "yiguirro", rondas: 30 }), crearAzar(11));
  const { pedidas } = simular(j, obediente);
  const r = j.resultados();
  assert.ok(r.some((x) => !x.simon), "hubo zanates");
  assert.ok(r.filter((x) => !x.simon).every((x) => x.outcome === "avoided"));
  assert.ok(pedidas.some((k) => k.startsWith("ave-quieto-")));
  assert.ok(!pedidas.some((k) => k.startsWith("avoided-")));
  // Con los movimientos a evitar, quedan al menos dos brazos.
  assert.deepEqual(ruletaPara(1, ["leftArmUp"], false, "yiguirro"), ["rightArmUp", "bothArmsUp"]);
  assert.deepEqual(ruletaPara(1, ["leftArmUp", "rightArmUp"], false, "yiguirro"), ["rightArmUp", "leftArmUp", "bothArmsUp"]);
});

// De pie: el cuerpo de la cintura para arriba sube un tronco (las rodillas quedan).
const PARADO = (() => {
  const c: Record<string, [number, number]> = {};
  for (const j of ["nose", "neck", "rightShoulder", "leftShoulder", "rightElbow", "leftElbow", "rightWrist", "leftWrist", "root", "rightHip", "leftHip"] as const) {
    const [x, y] = REPOSO[j];
    c[j] = [x, y - 1.0];
  }
  return c as Partial<Record<keyof typeof REPOSO, [number, number]>>;
})();

test("casa: la pausa congela todo y al seguir retoma donde estaba", () => {
  const j = crearJuego(base({ modo: "casa", trampas: false, depurar: true }), crearAzar(4));
  let t = 0;
  let e = j.comenzar(t);
  while (e.fase !== "orden") {
    t += DT;
    if (e.vozPendiente) j.vozTermino(e.vozPendiente.ficha, t);
    e = j.actualizar(poseDe(), t, true);
  }
  // Clara terminó de decir la orden.
  if (e.vozPendiente) j.vozTermino(e.vozPendiente.ficha, t);
  j.pausar(t);
  // 30 s en pausa sin moverse: ni se termina la ronda ni se pierde.
  for (let i = 0; i < 900; i++) {
    t += DT;
    e = j.actualizar(poseDe(), t, true);
  }
  assert.equal(e.pausado, true);
  assert.equal(e.fase, "orden");
  assert.equal(j.resultados().length, 0);
  j.pausar(t);
  const m = e.movimiento!;
  for (let i = 0; i < 60; i++) {
    t += DT;
    e = j.actualizar(poseDe(CUMPLE[m]), t, true);
  }
  assert.equal(e.pausado, false);
  assert.equal(j.resultados()[0]?.outcome, "ok");
});

test("de pie en un juego sentado: espera sin contar error y sigue al volver a la silla", () => {
  const j = crearJuego(base({ modo: "casa", trampas: false, depurar: true }), crearAzar(5));
  let parado = false;
  let vioDePie = false;
  let t0 = 0;
  const { e, pedidas } = simular(
    j,
    (x, t) => {
      // En la segunda orden se para 4 s.
      if (x.fase === "orden" && x.ronda === 1 && !t0) t0 = t;
      parado = t0 > 0 && t - t0 < 4;
      if (parado) return poseDe(PARADO);
      return obediente(x, t);
    },
    { cada: (x) => x.dePie && (vioDePie = true) },
  );
  assert.ok(vioDePie);
  assert.ok(pedidas.includes("de-pie") && pedidas.includes("de-pie-sigue"), pedidas.join(","));
  assert.equal(e.fase, "terminado");
  // Pararse no es un fallo: todas bien.
  assert.ok(j.resultados().every((r) => r.outcome === "ok"), JSON.stringify(j.resultados().map((r) => r.outcome)));
});

test("sentado y moviéndose (rodillas, brazos, inclinarse) nunca cuenta como de pie", () => {
  for (const semilla of [1, 2, 3]) {
    const j = crearJuego(base({ modo: "casa", nivel: 3, rondas: 12 }), crearAzar(semilla));
    let vio = false;
    simular(j, obediente, { cada: (x) => x.dePie && (vio = true) });
    assert.equal(vio, false);
  }
});

test("casa con rango de la clínica: dos fallos seguidos bajan un nivel, sin decirlo y sin salir del rango", () => {
  const nunca: Jugador = () => poseDe();
  const j = crearJuego(base({ modo: "casa", nivel: 2, nivelMin: 1, rondas: 8, trampas: false, depurar: true }), crearAzar(6));
  const { pedidas } = simular(j, nunca);
  const niveles = j.resultados().map((r) => r.level);
  assert.equal(niveles[0], 2);
  assert.ok(niveles.includes(1), niveles.join(","));
  assert.ok(niveles.every((n) => n >= 1));
  // Bajar no se anuncia: ni «movimientos nuevos» ni niveles.
  assert.ok(!pedidas.some((k) => /^levelup-|^casa-nuevos|^level-1/.test(k)), pedidas.join(","));
  // Sin rango (nivelMin = nivel de inicio): no baja.
  const k = crearJuego(base({ modo: "casa", nivel: 2, rondas: 8, trampas: false, depurar: true }), crearAzar(6));
  simular(k, nunca);
  assert.ok(k.resultados().every((r) => r.level === 2));
});

test("casa con rango de la clínica: sube hasta el máximo y no más", () => {
  const j = crearJuego(base({ modo: "casa", nivel: 1, nivelMax: 2, rondas: 12, trampas: false, depurar: true }), crearAzar(7));
  const { pedidas } = simular(j, obediente);
  const niveles = j.resultados().map((r) => r.level);
  assert.ok(niveles.includes(2), niveles.join(","));
  assert.ok(!niveles.includes(3));
  assert.ok(pedidas.includes("casa-nuevos-2"));
});

test("regla al revés: a mitad del juego «Simón dice» pasa a ser la trampa", () => {
  for (const semilla of [1, 2, 3]) {
    const j = crearJuego(base({ rondas: 12, cambioDeRegla: true }), crearAzar(semilla));
    let antesDelCambio = 0;
    const { e, pedidas } = simular(j, obediente, {
      cada: (x) => {
        if (!x.reglaInvertida) antesDelCambio = x.ronda;
      },
    });
    assert.equal(e.fase, "terminado");
    assert.ok(pedidas.includes("regla-cambia"), pedidas.join(","));
    assert.equal(antesDelCambio, 5);
    const r = j.resultados();
    // Quien sigue la regla nueva no falla nunca.
    assert.ok(r.every((x) => x.outcome === "ok" || x.outcome === "avoided"), JSON.stringify(r.map((x) => x.outcome)));
    assert.ok(r.slice(0, 6).every((x) => !x.invertida));
    assert.ok(r.slice(6).every((x) => x.invertida));
    // La primera ronda después del cambio no es trampa.
    assert.equal(r[6].simon, true);
  }
});

test("regla al revés: quien sigue con la regla vieja cae en «Simón dice» y Clara se lo explica", () => {
  // Hace lo que dijo Clara con «Simón dice», como antes del cambio.
  const viejo: Jugador = (e) => (e.fase === "orden" && e.dijoSimon && e.escuchando && e.movimiento ? poseDe(CUMPLE[e.movimiento]) : poseDe());
  let cayo = 0;
  for (const semilla of [1, 2, 3, 5, 6, 7]) {
    const j = crearJuego(base({ rondas: 20, cambioDeRegla: true, nivel: 3 }), crearAzar(semilla));
    const { pedidas } = simular(j, viejo);
    const r = j.resultados();
    const atrapadas = r.filter((x) => x.invertida && x.outcome === "caught").length;
    cayo += atrapadas;
    if (atrapadas) assert.ok(pedidas.includes("reves-atrapado"));
    // Antes del cambio le va bien; después, nunca las frases de la regla vieja.
    assert.ok(r.filter((x) => !x.invertida).every((x) => x.outcome === "ok" || x.outcome === "avoided"));
    const desde = pedidas.indexOf("regla-cambia");
    assert.ok(!pedidas.slice(desde).some((k) => /^caught-|^avoided-/.test(k)), pedidas.slice(desde).join(","));
  }
  assert.ok(cayo > 0);
});

test("sin trampas o con el yigüirro, la regla no se da vuelta", () => {
  for (const c of [{ trampas: false }, { variante: "yiguirro" as const }]) {
    const j = crearJuego(base({ rondas: 12, cambioDeRegla: true, ...c }), crearAzar(2));
    const { pedidas, e } = simular(j, obediente);
    assert.ok(!pedidas.includes("regla-cambia"));
    assert.equal(e.reglaInvertida, false);
  }
});

test("secuencias en retador: tres movimientos, en orden", () => {
  let vistas = 0;
  for (const semilla of [1, 2, 3, 4, 5, 6]) {
    const j = crearJuego(base({ nivel: 3, rondas: 20, secuencias: true, trampas: false }), crearAzar(semilla));
    const { pedidas } = simular(j, obediente);
    const de3 = j.resultados().filter((x) => x.secuencia?.length === 3);
    vistas += de3.length;
    for (const x of de3) {
      assert.equal(x.outcome, "ok");
      assert.equal(new Set(x.secuencia).size, 3);
    }
    if (de3.length) assert.ok(pedidas.includes("seq3-intro") && pedidas.includes("seq3-ok"));
    // En los niveles 1 y 2, nunca de tres.
    const k = crearJuego(base({ nivel: 2, rondas: 20, secuencias: true, trampas: false, subirSolo: false }), crearAzar(semilla));
    simular(k, obediente);
    assert.ok(k.resultados().every((x) => !x.secuencia || x.secuencia.length === 2));
  }
  assert.ok(vistas > 0);
});

// Colores del semáforo: responde al color de las letras (o a la palabra, si cambió la regla).
const atento: Jugador = (e) => (e.fase === "orden" && e.escuchando && e.semaforo ? poseDe(CUMPLE[MOVIMIENTO_COLOR[e.semaforo.modo === "color" ? e.semaforo.tinta : e.semaforo.palabra]]) : poseDe());
// Lee la palabra siempre (el error típico del Stroop).
const lector: Jugador = (e) => (e.fase === "orden" && e.escuchando && e.semaforo ? poseDe(CUMPLE[MOVIMIENTO_COLOR[e.semaforo.palabra]]) : poseDe());

test("semáforo: se responde al color de las letras y Clara nunca dice el movimiento", () => {
  let distintas = 0;
  for (const semilla of [1, 2, 3, 4]) {
    const j = crearJuego(base({ modo: "casa", depurar: true, variante: "semaforo", rondas: 12, secuencias: true, subirEnCasa: true }), crearAzar(semilla));
    const vistos: NonNullable<EstadoSimon["semaforo"]>[] = [];
    const { e, pedidas } = simular(j, atento, { cada: (x) => x.fase === "orden" && x.semaforo && vistos.push(x.semaforo) });
    assert.equal(e.fase, "terminado");
    assert.equal(e.variante, "semaforo");
    assert.equal(pedidas[0], "intro-semaforo");
    assert.equal(e.fraseFinal, "end-semaforo");
    assert.ok(!pedidas.some((k) => /^simon-|^trap-|^seq|^final$|^level|^sem-cambio/.test(k)), pedidas.join(","));
    const r = j.resultados();
    assert.equal(r.length, 12);
    assert.ok(r.every((x) => x.outcome === "ok" && x.simon && !x.secuencia), JSON.stringify(r.map((x) => x.outcome)));
    // El color de las letras siempre es la respuesta.
    for (const v of vistos) assert.equal(v.modo, "color");
    distintas += new Set(vistos.filter((v) => v.palabra !== v.tinta).map((v) => v.tinta + v.palabra)).size;
    assert.ok(e.ruleta.every((m) => ["rightArmUp", "leftArmUp", "bothArmsUp"].includes(m)));
  }
  assert.ok(distintas > 0, "hubo palabras que no coinciden con su color");
});

test("semáforo: quien lee la palabra falla cuando no coincide con el color", () => {
  let fallos = 0;
  for (const semilla of [1, 2, 3]) {
    const j = crearJuego(base({ variante: "semaforo", nivel: 2, rondas: 12 }), crearAzar(semilla));
    const incongruentes: number[] = [];
    simular(j, lector, { cada: (x) => x.fase === "orden" && x.semaforo && x.semaforo.palabra !== x.semaforo.tinta && !incongruentes.includes(x.ronda) && incongruentes.push(x.ronda) });
    const r = j.resultados();
    for (const i of incongruentes) assert.notEqual(r[i].outcome, "ok");
    fallos += incongruentes.length;
  }
  assert.ok(fallos > 0);
});

test("semáforo en retador: a mitad del juego vale la palabra", () => {
  for (const semilla of [1, 2, 3]) {
    const j = crearJuego(base({ variante: "semaforo", nivel: 3, rondas: 12 }), crearAzar(semilla));
    const { pedidas, e } = simular(j, atento);
    assert.ok(pedidas.includes("sem-cambio-palabra"));
    assert.ok(!pedidas.includes("regla-cambia"));
    assert.equal(e.reglaInvertida, true);
    const r = j.resultados();
    assert.ok(r.every((x) => x.outcome === "ok"), JSON.stringify(r.map((x) => x.outcome)));
    assert.ok(r.slice(0, 6).every((x) => !x.invertida) && r.slice(6).every((x) => x.invertida));
  }
  // En suave y medio, no cambia.
  const k = crearJuego(base({ variante: "semaforo", nivel: 2, rondas: 12 }), crearAzar(1));
  assert.ok(!simular(k, atento).pedidas.includes("sem-cambio-palabra"));
});

test("semáforo: el resumen nota cuando cuestan las palabras que no coinciden", () => {
  const j = crearJuego(base({ variante: "semaforo", nivel: 2, rondas: 12 }), crearAzar(1));
  simular(j, lector);
  const r = j.resultados();
  assert.ok(r.some((x) => x.incongruente));
  assert.ok(resumenSimon(r).lectura.some((l) => l.includes("no coincidían con su color")), JSON.stringify(resumenSimon(r).lectura));
});
