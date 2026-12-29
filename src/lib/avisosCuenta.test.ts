import { test } from "node:test";
import assert from "node:assert/strict";
import { avisosDe } from "./avisosCuenta";
import type { MyPatient } from "./useMyPatient";

const DIA = 86_400_000;
const ahora = Date.parse("2026-12-14T15:00:00Z");
const base = { id: "p1", tiene_plan_visible: true, demo_fin: null } as unknown as MyPatient;
const con = (o: Partial<MyPatient>) => ({ ...base, ...o }) as MyPatient;
const enDias = (n: number) => new Date(ahora + n * DIA - 60_000).toISOString();

test("sin persona o con la cuenta activa y todo evaluado, no hay avisos", () => {
  assert.deepEqual(avisosDe(null), []);
  assert.deepEqual(avisosDe(con({ estado_cuenta: "activa" }), {}, ahora), []);
});

test("la semana gratis no se puede quitar y vuelve a ser nueva cada día", () => {
  const siete = avisosDe(con({ estado_cuenta: "en_demo", demo_fin: enDias(7) }), {}, ahora)[0];
  const seis = avisosDe(con({ estado_cuenta: "en_demo", demo_fin: enDias(6) }), {}, ahora)[0];
  assert.equal(siete.titulo, "Semana gratis: te quedan 7 días");
  assert.equal(siete.claveQuitar, undefined);
  assert.ok(siete.nota);
  assert.equal(siete.id, seis.id);
  assert.notEqual(siete.version, seis.version);
  const ultimo = avisosDe(con({ estado_cuenta: "en_demo", demo_fin: enDias(1) }), {}, ahora)[0];
  assert.equal(ultimo.tipo, "demo_ultimo");
});

test("las semanas por evaluar: una por semana, fijas, antes de la prueba en curso", () => {
  const lista = avisosDe(con({ estado_cuenta: "en_demo", demo_fin: enDias(5) }), { porEvaluar: [{ id: "s1", publishAt: new Date(ahora - 9 * DIA).toISOString() }] }, ahora);
  assert.deepEqual(lista.map((a) => a.tipo), ["evaluar", "demo"]);
  assert.equal(lista[0].planId, "s1");
  assert.equal(lista[0].claveQuitar, undefined);
  assert.match(lista[0].titulo, /^Falta evaluar la semana del /);
});

test("el último día va antes que las evaluaciones", () => {
  const lista = avisosDe(con({ estado_cuenta: "en_demo", demo_fin: enDias(1) }), { porEvaluar: [{ id: "s1", publishAt: new Date(ahora - 9 * DIA).toISOString() }] }, ahora);
  assert.deepEqual(lista.map((a) => a.tipo), ["demo_ultimo", "evaluar"]);
});

test("fin de la prueba: fijo, y se vuelve a recordar cada 3 días", () => {
  const d1 = avisosDe(con({ estado_cuenta: "demo_finalizada", demo_fin: new Date(ahora - 1 * DIA).toISOString() }), {}, ahora)[0];
  const d4 = avisosDe(con({ estado_cuenta: "demo_finalizada", demo_fin: new Date(ahora - 4 * DIA).toISOString() }), {}, ahora)[0];
  assert.equal(d1.titulo, "Terminó tu semana gratis");
  assert.equal(d1.claveQuitar, undefined);
  assert.notEqual(d1.version, d4.version);
});

test("la revisión es la única que se puede quitar, y solo con la bienvenida a la vista", () => {
  const r = avisosDe(con({ estado_cuenta: "pendiente_aprobacion" }), {}, ahora)[0];
  assert.equal(r.tipo, "revision");
  assert.ok(r.claveQuitar);
  assert.deepEqual(avisosDe(con({ estado_cuenta: "pendiente_aprobacion", tiene_plan_visible: false }), {}, ahora), []);
});

test("programa en pausa", () => {
  const p = avisosDe(con({ estado_cuenta: "inactiva" }), {}, ahora)[0];
  assert.equal(p.tipo, "pausa");
  assert.equal(p.claveQuitar, undefined);
});

test("mensaje del equipo y semana nueva: se pueden quitar y se van al hacerlo", () => {
  const lista = avisosDe(
    con({ estado_cuenta: "activa" }),
    { mensajes: [{ id: "s0", publishAt: new Date(ahora - 9 * DIA).toISOString() }], semanaActual: { id: "s1", publishAt: new Date(ahora - 1 * DIA).toISOString() } },
    ahora,
  );
  assert.deepEqual(lista.map((a) => a.tipo), ["mensaje", "semana_nueva"]);
  assert.equal(lista[0].claveQuitar, "im-mensaje-leido:s0");
  assert.equal(lista[1].claveQuitar, "im-semana-abierta:s1");
});

test("la semana nueva no se anuncia si ya terminó ni en la bienvenida", () => {
  const vieja = { semanaActual: { id: "s1", publishAt: new Date(ahora - 9 * DIA).toISOString() } };
  assert.deepEqual(avisosDe(con({ estado_cuenta: "activa" }), vieja, ahora), []);
  const nueva = { semanaActual: { id: "s1", publishAt: new Date(ahora - DIA).toISOString() } };
  assert.deepEqual(avisosDe(con({ estado_cuenta: "pendiente_aprobacion", tiene_plan_visible: false }), nueva, ahora), []);
});

test("avisos del teléfono apagados: quitables, con o sin bloqueo", () => {
  const a = avisosDe(con({ estado_cuenta: "activa" }), { telefono: "bloqueados" }, ahora)[0];
  assert.equal(a.tipo, "telefono");
  assert.equal(a.bloqueados, true);
  assert.ok(a.claveQuitar);
});

test("«¿Cómo estás vos?»: una vez por mes, se puede quitar, solo con el programa en marcha", () => {
  const [a] = avisosDe(con({ estado_cuenta: "activa" }), { chequeoMes: "2026-12" }, ahora);
  assert.equal(a.tipo, "cuidador");
  assert.equal(a.version, "2026-12");
  assert.equal(a.claveQuitar, "im-chequeo-quitado:2026-12");
  assert.deepEqual(avisosDe(con({ estado_cuenta: "inactiva" }), { chequeoMes: "2026-12" }, ahora).filter((x) => x.tipo === "cuidador"), []);
  assert.deepEqual(avisosDe(con({ estado_cuenta: "activa" }), { chequeoMes: null }, ahora), []);
});

test("la revisión de los 6 meses: solo con la cuenta activa, fija, y se va al revisarlo", () => {
  const activa = con({ estado_cuenta: "activa", nombre: "Rosa Mora" });
  assert.deepEqual(avisosDe(activa, { cuestionarioRevisadoEn: enDias(-100) }, ahora), []);
  const [a] = avisosDe(activa, { cuestionarioRevisadoEn: enDias(-190) }, ahora);
  assert.equal(a.tipo, "cuestionario");
  assert.equal(a.titulo, "¿Sigue todo igual con Rosa?");
  assert.equal(a.claveQuitar, undefined);
  assert.ok(a.nota);
  assert.deepEqual(avisosDe(con({ estado_cuenta: "inactiva", nombre: "Rosa" }), { cuestionarioRevisadoEn: enDias(-190) }, ahora).map((x) => x.tipo), ["pausa"]);
  assert.deepEqual(avisosDe(activa, { cuestionarioRevisadoEn: null }, ahora), []);
});

test("el día de comida completo se pide evaluar en la campana, sin poder quitarlo", () => {
  const [a] = avisosDe(con({ nombre: "Esteban Solano", estado_cuenta: "activa" }), { diasDeComida: [{ fecha: "2026-12-14", hoy: true }] }, ahora);
  assert.equal(a.titulo, "Evaluar el día de comida de Esteban");
  assert.equal(a.fecha, "2026-12-14");
  assert.equal(a.claveQuitar, undefined);
});

test("la cita con la nutricionista: desde tres días antes, y el mismo día vuelve aunque se haya quitado", () => {
  const cita = { fecha: "2026-12-17", hora: "10:00:00" };
  const el = (hoy: string) => avisosDe(con({ nombre: "Marta Ruiz", estado_cuenta: "activa" }), { cita, hoy }, ahora).find((a) => a.tipo === "cita");
  assert.equal(el("2026-12-13"), undefined);
  assert.equal(el("2026-12-14")!.detalle, "Jueves 17 de diciembre, 10:00 a.m.");
  assert.equal(el("2026-12-17")!.detalle, "Hoy, 10:00 a.m.");
  assert.equal(el("2026-12-14")!.claveQuitar, el("2026-12-16")!.claveQuitar);
  assert.notEqual(el("2026-12-14")!.claveQuitar, el("2026-12-17")!.claveQuitar);
});

test("el peso del mes: solo cuando toca, y se quita por mes", () => {
  const p = avisosDe(con({ nombre: "Marta Ruiz", estado_cuenta: "activa" }), { pesoMes: "2026-12" }, ahora)[0];
  assert.deepEqual([p.tipo, p.detalle], ["peso", "¿Cuánto pesa Marta?"]);
  assert.match(p.claveQuitar!, /2026-12$/);
  assert.deepEqual(avisosDe(con({ nombre: "Marta", estado_cuenta: "inactiva" }), { pesoMes: "2026-12" }, ahora).map((a) => a.tipo), ["pausa"]);
});
