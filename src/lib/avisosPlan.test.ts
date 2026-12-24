import { test } from "node:test";
import assert from "node:assert/strict";
import { PREFERENCIAS_POR_DEFECTO, construirAvisos, duracionCorta, idActividad, pendientesDeHoy, type PersonaConPlanes, type Servicios } from "./avisosPlan";

// Semana que empieza el domingo 6 de diciembre de 2026 (hora local).
const domingo = new Date(2026, 11, 6, 0, 0, 0);
const plan = (tareas: PersonaConPlanes["planes"][number]["plan_tasks"]) => [{ publish_at: domingo.toISOString(), plan_tasks: tareas }];
const t = (id: string, dia: string, hora: string | null, estado = "pendiente", materiales: string | null = null, duracion: string | null = null) => ({
  id,
  dia,
  hora,
  titulo: `Actividad ${id}`,
  estado,
  duracion,
  media_resources: { materiales },
});
const familia = (tareas: Parameters<typeof plan>[0]): PersonaConPlanes => ({ id: "p1", nombre: "Esteban Solano", relation: "familiar_admin", planes: plan(tareas) });
const participante = (tareas: Parameters<typeof plan>[0], avisos = true): PersonaConPlanes => ({ id: "p1", nombre: "Esteban", relation: "participante", avisos_participante: avisos, planes: plan(tareas) });
const S: Servicios = { avisos_app: "local" };
// Las pruebas de actividades, sin el recordatorio de comida (tiene las suyas).
const PREF = { ...PREFERENCIAS_POR_DEFECTO, comida: 0 as const };
// «Ahora»: sábado 5 de diciembre a las 10:00.
const ahora = new Date(2026, 11, 5, 10, 0, 0);
const delLunes = (xs: ReturnType<typeof construirAvisos>) => (xs ?? []).filter((x) => x.at.getDate() === 7);

test("apagado desde Administración o con WhatsApp elegido: la app no avisa", () => {
  assert.equal(construirAvisos({ avisos_app: "apagado" }, PREF, [familia([t("a", "Lunes", "09:00")])], ahora), null);
  assert.equal(construirAvisos(S, { ...PREF, canal: "whatsapp" }, [familia([t("a", "Lunes", "09:00")])], ahora), null);
});

test("cada actividad a su hora, con botones y la duración", () => {
  const avisos = delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "10:00", "pendiente", null, "10-15 min"), t("b", "Lunes", "15:00"), t("c", "Lunes", "18:00")])], ahora));
  const acts = avisos.filter((x) => x.extra.tipo === "actividad");
  assert.deepEqual(acts.map((x) => x.at.getHours()), [10, 15, 18]);
  assert.equal(acts[0].title, "Ahora: Actividad a");
  assert.equal(acts[0].body, "Con Esteban, unos 10 a 15 minutos.");
  assert.equal(acts[0].actionTypeId, "actividad");
  assert.equal(acts[0].extra.ruta, "/app/hoy/actividad/a/pasos");
  assert.equal(acts[0].id, idActividad("p1", "a"));
  assert.ok(acts[0].extra.posponerId);
});

test("15 minutos antes, si la familia lo eligió", () => {
  const [a] = delLunes(construirAvisos(S, { ...PREF, anticipacion: 15, resumen: false, cierre: false }, [familia([t("a", "Lunes", "10:00")])], ahora));
  assert.equal(a.at.getHours(), 9);
  assert.equal(a.at.getMinutes(), 45);
  assert.match(a.title, /^En 15 minutos/);
});

test("actividades a menos de 30 minutos van en un solo aviso", () => {
  const avisos = delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "10:00"), t("b", "Lunes", "10:20"), t("c", "Lunes", "11:00")])], ahora));
  const grupo = avisos.find((x) => x.extra.tipo === "grupo")!;
  assert.equal(grupo.title, "Ahora: 2 actividades");
  assert.match(grupo.body, /«Actividad a» y «Actividad b»/);
  assert.equal(avisos.filter((x) => x.extra.tipo === "actividad").length, 1);
});

test("resumen 7:30 con dos o más actividades, incluidas las que no tienen hora", () => {
  const avisos = delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "10:00"), t("b", "Lunes", null)])], ahora));
  const r = avisos.find((x) => x.extra.tipo === "resumen")!;
  assert.equal(r.at.getHours(), 7);
  assert.equal(r.at.getMinutes(), 30);
  assert.equal(r.title, "Hoy con Esteban: 2 actividades");
  assert.match(r.body, /10:00 a\.m\. Actividad a · Actividad b \(a la hora que puedan\)/);
});

test("sin resumen con una sola actividad con hora, o si la primera es muy temprano", () => {
  assert.equal(delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "10:00")])], ahora)).filter((x) => x.extra.tipo === "resumen").length, 0);
  assert.equal(delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "07:00"), t("b", "Lunes", "10:00")])], ahora)).filter((x) => x.extra.tipo === "resumen").length, 0);
});

test("nada entre las 9 p.m. y las 7 a.m.", () => {
  const avisos = delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "06:30"), t("b", "Lunes", "21:00")])], ahora));
  assert.equal(avisos.filter((x) => x.extra.tipo === "actividad").length, 0);
});

test("cierre 7 p.m.: lo que quedó sin registrar y qué preparar para mañana", () => {
  const avisos = delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "10:00"), t("b", "Martes", "09:00", "pendiente", "Una pelota: blanda; dos vasos")])], ahora));
  const c = avisos.find((x) => x.extra.tipo === "cierre")!;
  assert.equal(c.at.getHours(), 19);
  assert.equal(c.title, "Antes de terminar el día");
  assert.equal(c.body, "Si hicieron «Actividad a», podés anotarla. Para mañana, dejá a mano: una pelota.");
});

test("lo ya registrado no se avisa ni aparece en el cierre", () => {
  const avisos = delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "10:00", "realizado")])], ahora));
  assert.equal(avisos.length, 0);
});

test("respeta las preferencias y los interruptores de Administración", () => {
  const tareas = [t("a", "Lunes", "10:00"), t("b", "Lunes", null), t("c", "Martes", "09:00", "pendiente", "Pelota")];
  assert.equal(delLunes(construirAvisos(S, { ...PREF, actividad: false, resumen: false, cierre: false }, [familia(tareas)], ahora)).length, 0);
  assert.equal(delLunes(construirAvisos({ avisos_app: "local", app: { actividad: false, resumen: false, cierre: false } }, PREF, [familia(tareas)], ahora)).length, 0);
});

test("participante: solo a la hora y qué preparar, sin «quedó sin registrar»", () => {
  const avisos = delLunes(construirAvisos(S, PREF, [participante([t("a", "Lunes", "10:00"), t("b", "Lunes", null), t("c", "Martes", "09:00", "pendiente", "Pelota")])], ahora));
  const a = avisos.find((x) => x.extra.tipo === "actividad")!;
  assert.equal(a.title, "Es hora de: Actividad a");
  assert.equal(a.body, "Tocá para empezar.");
  assert.equal(a.actionTypeId, "actividad-simple");
  assert.equal(a.extra.ruta, "/app/participante/actividad/a/pasos");
  assert.equal(avisos.filter((x) => x.extra.tipo === "resumen").length, 0);
  const c = avisos.find((x) => x.extra.tipo === "cierre")!;
  assert.equal(c.title, "Para mañana");
  assert.doesNotMatch(c.body, /anotar/);
});

test("participante con los avisos apagados por la familia: nada", () => {
  assert.equal(construirAvisos(S, PREF, [participante([t("a", "Lunes", "10:00")], false)], ahora)!.length, 0);
});

test("nunca en el pasado y como máximo 58", () => {
  const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const muchas = dias.flatMap((d, i) => ["08:00", "10:00", "12:00", "15:00", "17:00"].map((h) => t(`x${i}${h}`, d, h, "pendiente", "Algo")));
  const desde = new Date(2026, 11, 6, 9, 0, 0);
  const avisos = construirAvisos(S, PREF, [familia(muchas)], desde)!;
  assert.ok(avisos.every((a) => a.at.getTime() > desde.getTime()));
  assert.ok(avisos.length <= 58);
});

test("duración legible", () => {
  assert.equal(duracionCorta("De 5 a 10 minutos."), "unos 5 a 10 minutos");
  assert.equal(duracionCorta("10–15 minutos"), "unos 10 a 15 minutos");
  assert.equal(duracionCorta("20 min"), "unos 20 minutos");
  assert.equal(duracionCorta(null), null);
});

test("el número del ícono cuenta solo lo pendiente de hoy", () => {
  const lunes10 = new Date(2026, 11, 7, 10, 0, 0);
  const p = familia([t("a", "Lunes", "09:00"), t("b", "Lunes", "16:00", "realizado"), t("c", "Lunes", null, "futuro"), t("d", "Martes", "09:00")]);
  assert.equal(pendientesDeHoy([p], lunes10), 2);
  assert.equal(pendientesDeHoy([p], ahora), 0);
});

test("el servidor calcula los mismos ids que el teléfono (para cancelar en silencio)", async () => {
  const servidor = await import("../../supabase/functions/_shared/avisosIds.ts");
  const { idActividad: idApp, idPospuesto: posApp } = await import("./avisosPlan");
  for (const [p, t] of [["a1b2", "c3d4"], ["0f1e7c2a-9d3b-4c5e-8f6a-1b2c3d4e5f60", "9e8d7c6b-5a49-4382-a1b0-c9d8e7f6a5b4"]]) {
    assert.equal(servidor.idActividad(p, t), idApp(p, t));
    assert.equal(servidor.idPospuesto(p, t), posApp(p, t));
  }
});

test("comida y agua: una vez al día, abre su pantalla y nombra a la persona", () => {
  const [a, ...resto] = delLunes(construirAvisos(S, PREFERENCIAS_POR_DEFECTO, [familia([])], ahora));
  assert.equal(resto.length, 0);
  assert.equal(a.extra.tipo, "comida");
  assert.equal(a.extra.ruta, "/app/comida");
  assert.equal(a.at.getHours() * 60 + a.at.getMinutes(), 13 * 60 + 30);
  assert.equal(a.title, "Comida y agua de Esteban");
});

test("comida y agua: dos veces si la familia lo pide, apagado, o apagado desde Administración", () => {
  const con = (s: Servicios, comida: 0 | 1 | 2) => delLunes(construirAvisos(s, { ...PREF, comida }, [familia([])], ahora)).map((x) => x.at.getHours());
  assert.deepEqual(con(S, 2), [13, 20]);
  assert.deepEqual(con(S, 0), []);
  assert.deepEqual(con({ avisos_app: "local", app: { comida: false } }, 2), []);
});

test("comida y agua: lo ya anotado hoy no se recuerda, y mañana sí", () => {
  const p = { ...familia([]), comidaHoy: { anotadas: ["almuerzo"], medir: false } };
  const xs = construirAvisos(S, PREFERENCIAS_POR_DEFECTO, [p], ahora)!;
  assert.ok(!xs.some((x) => x.at.getDate() === 5));
  assert.ok(xs.some((x) => x.at.getDate() === 6));
});

test("comida y agua: no cae encima de una actividad ni sin programa en marcha", () => {
  const xs = delLunes(construirAvisos(S, PREFERENCIAS_POR_DEFECTO, [familia([t("a", "Lunes", "13:30")])], ahora));
  const c = xs.find((x) => x.extra.tipo === "comida")!;
  assert.equal(c.at.getHours() * 60 + c.at.getMinutes(), 13 * 60 + 45);
  assert.equal(construirAvisos(S, PREFERENCIAS_POR_DEFECTO, [{ ...familia([]), planes: [] }], ahora)!.length, 0);
});

test("comida y agua en el teléfono de la persona: solo si no la acompaña una familia", () => {
  const p = participante([]);
  assert.equal(delLunes(construirAvisos(S, PREFERENCIAS_POR_DEFECTO, [{ ...p, con_familia: true }], ahora)).length, 0);
  const [a] = delLunes(construirAvisos(S, PREFERENCIAS_POR_DEFECTO, [p], ahora));
  assert.equal(a.extra.ruta, "/app/participante/comida");
  assert.equal(a.title, "Tu comida y tu agua");
});

test("comida y agua: nunca le quita el lugar a una actividad (tope de 58)", () => {
  const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const muchas = dias.flatMap((d, i) => ["08:00", "09:00", "10:00", "11:00", "12:00", "15:00", "16:00", "17:00", "18:00"].map((h) => t(`x${i}${h}`, d, h)));
  const desde = new Date(2026, 11, 6, 7, 30, 0);
  const con = construirAvisos(S, PREFERENCIAS_POR_DEFECTO, [familia(muchas)], desde)!;
  const sin = construirAvisos(S, PREF, [familia(muchas)], desde)!;
  assert.ok(con.length <= 58);
  assert.equal(con.filter((x) => x.extra.tipo !== "comida").length, sin.length);
});
