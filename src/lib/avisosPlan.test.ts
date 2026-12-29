import { test } from "node:test";
import assert from "node:assert/strict";
import { PREFERENCIAS_POR_DEFECTO, TOPE_DIARIO, construirAvisos, duracionCorta, idActividad, pendientesDeHoy, type PersonaConPlanes, type Servicios } from "./avisosPlan";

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
const CON_COMIDA = { ...PREFERENCIAS_POR_DEFECTO, comida: 1 as const };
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
  const [a, ...resto] = delLunes(construirAvisos(S, CON_COMIDA, [familia([])], ahora));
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
  const xs = construirAvisos(S, CON_COMIDA, [p], ahora)!;
  assert.ok(!xs.some((x) => x.at.getDate() === 5));
  assert.ok(xs.some((x) => x.at.getDate() === 6));
});

test("comida y agua: no cae encima de una actividad ni sin programa en marcha", () => {
  const xs = delLunes(construirAvisos(S, CON_COMIDA, [familia([t("a", "Lunes", "13:30")])], ahora));
  const c = xs.find((x) => x.extra.tipo === "comida")!;
  assert.equal(c.at.getHours() * 60 + c.at.getMinutes(), 14 * 60);
  assert.equal(construirAvisos(S, CON_COMIDA, [{ ...familia([]), planes: [] }], ahora)!.length, 0);
});

test("comida y agua en el teléfono de la persona: solo si no la acompaña una familia", () => {
  const p = participante([]);
  assert.equal(delLunes(construirAvisos(S, CON_COMIDA, [{ ...p, con_familia: true }], ahora)).length, 0);
  const [a] = delLunes(construirAvisos(S, CON_COMIDA, [p], ahora));
  assert.equal(a.extra.ruta, "/app/participante/comida");
  assert.equal(a.title, "Tu comida y tu agua");
});

test("comida y agua: nunca le quita el lugar a una actividad (tope de 58)", () => {
  const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const muchas = dias.flatMap((d, i) => ["08:00", "09:00", "10:00", "11:00", "12:00", "15:00", "16:00", "17:00", "18:00"].map((h) => t(`x${i}${h}`, d, h)));
  const desde = new Date(2026, 11, 6, 7, 30, 0);
  const con = construirAvisos(S, CON_COMIDA, [familia(muchas)], desde)!;
  const sin = construirAvisos(S, PREF, [familia(muchas)], desde)!;
  assert.ok(con.length <= 58);
  assert.equal(con.filter((x) => x.extra.tipo !== "comida").length, sin.length);
});

const SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const cargada = (pre = "") => SEMANA.flatMap((d) => ["08:00", "09:00", "12:00", "13:00", "15:00", "18:00", "19:00"].map((h) => t(`${pre}${d}${h}`, d, h, "pendiente", "Papel")));
const porFecha = (xs: ReturnType<typeof construirAvisos>) => {
  const m = new Map<string, number>();
  for (const x of xs ?? []) m.set(x.at.toDateString(), (m.get(x.at.toDateString()) ?? 0) + 1);
  return m;
};

test("tope: nunca más de cuatro por día y por teléfono, tampoco con dos personas", () => {
  const otra = { ...familia(cargada("o")), id: "p2", nombre: "Rosa Mora" };
  for (const ps of [[familia(cargada())], [familia(cargada()), otra]])
    for (const comida of [0, 1, 2] as const) {
      const n = Math.max(...porFecha(construirAvisos(S, { ...PREF, comida }, ps, ahora)).values());
      assert.equal(n, TOPE_DIARIO);
    }
});

test("con más de tres actividades: mañana, tarde y noche; el cierre no cae junto a una actividad", () => {
  const xs = delLunes(construirAvisos(S, CON_COMIDA, [familia(cargada())], ahora));
  assert.deepEqual(xs.map((x) => [x.extra.tipo, x.at.getHours() * 60 + x.at.getMinutes()]), [["franja", 480], ["franja", 720], ["franja", 1080], ["cierre", 1170]]);
  assert.equal(xs[0].title, "Esta mañana: 2 actividades");
  // La comida no entró en el tope: va en el cierre.
  assert.match(xs[3].body, /anotá la comida y el agua/);
});

test("dos personas: el aviso dice de quién es cada actividad", () => {
  const rosa = { ...familia([t("b", "Lunes", "10:10")]), id: "p2", nombre: "Rosa Mora" };
  const [g] = delLunes(construirAvisos(S, PREF, [familia([t("a", "Lunes", "10:00")]), rosa], ahora));
  assert.equal(g.body, "Esteban: «Actividad a». Rosa: «Actividad b».");
});

test("anotar una actividad no cambia los grupos ni suma avisos ese día", () => {
  const horas = ["08:00", "09:00", "14:00", "16:00"];
  const lunesTarde = new Date(2026, 11, 7, 13, 0, 0);
  const xs = delLunes(construirAvisos(S, PREF, [familia(horas.map((h, i) => t(h, "Lunes", h, i < 2 ? "realizado" : "pendiente")))], lunesTarde));
  assert.deepEqual(xs.map((x) => x.extra.tipo), ["franja", "cierre"]);
});

test("sin abrir la app: uno por día desde el tercero, y uno por semana desde el séptimo", () => {
  const desde = new Date(2026, 11, 6, 7, 0, 0);
  const xs = construirAvisos(S, CON_COMIDA, [familia(cargada())], desde)!;
  const n = porFecha(xs);
  assert.equal(n.get(new Date(2026, 11, 8).toDateString()), 4);
  for (const d of [9, 10, 11, 12]) assert.equal(n.get(new Date(2026, 11, d).toDateString()), 1);
  const despues = xs.filter((x) => x.at >= new Date(2026, 11, 13));
  assert.deepEqual(despues.map((x) => x.extra.tipo), ["volver", "volver", "volver", "volver"]);
  assert.equal(new Set(xs.map((x) => x.id)).size, xs.length);
});

test("el cierre lleva a la actividad por anotar, o al día de mañana en Mi semana", () => {
  const cierre = (tareas: Parameters<typeof plan>[0]) => delLunes(construirAvisos(S, PREF, [familia(tareas)], ahora)).find((x) => x.extra.tipo === "cierre")!;
  assert.equal(cierre([t("a", "Lunes", "10:00")]).extra.ruta, "/app/hoy/actividad/a");
  assert.equal(cierre([t("b", "Martes", "09:00", "pendiente", "Pelota")]).extra.ruta, "/app/plan#dia-Martes");
  assert.equal(cierre([t("a", "Lunes", "10:00"), t("c", "Lunes", "15:00")]).extra.ruta, "/app/hoy");
});

test("último día de la semana: lo que hicieron y la evaluación, una sola vez", () => {
  const viernes = new Date(2026, 11, 11, 9, 0, 0);
  const con = (extra: object, estado = "realizado") => construirAvisos(S, PREF, [{ ...familia([]), planes: [{ id: "pl", publish_at: domingo.toISOString(), plan_tasks: [t("a", "Lunes", "10:00", estado)], ...extra }] }], viernes)!.filter((x) => x.extra.tipo === "evaluar");
  const [e, ...resto] = con({});
  assert.equal(resto.length, 0);
  assert.equal(e.at.getDate(), 12);
  assert.equal(e.title, "Esta semana: 1 actividad con Esteban");
  assert.equal(e.extra.ruta, "/app/revision?plan=pl");
  assert.equal(con({ family_reviewed_at: "2026-12-11" }).length, 0);
  assert.equal(con({}, "no").length, 0);
});

test("horas propias: silencio y cierre", () => {
  const xs = delLunes(construirAvisos(S, { ...PREF, silencio_hasta: 8, silencio_desde: 20, cierre_hora: 18 }, [familia([t("a", "Lunes", "07:30"), t("b", "Lunes", "11:00"), t("c", "Lunes", "20:00")])], ahora));
  assert.deepEqual(xs.map((x) => x.at.getHours()), [11, 18]);
});

test("comida: solo a quien le hace falta", () => {
  assert.equal(delLunes(construirAvisos(S, CON_COMIDA, [{ ...familia([]), comida: false }], ahora)).length, 0);
  assert.equal(PREFERENCIAS_POR_DEFECTO.comida, 0);
});

// Solo los de comida: el plan de ejemplo trae también los suyos.
const deComida = (...a: Parameters<typeof construirAvisos>) => construirAvisos(...a)!.filter((x) => x.extra.tipo === "comida");
test("con menú de Nutrición: evaluar el día solo cuando lo completan, y nunca el recordatorio a hora fija", () => {
  const p = (menuHoy: PersonaConPlanes["menuHoy"]) => ({ ...familia([]), menuHoy });
  for (const e of ["sin_menu", "faltan", "evaluado"] as const) assert.equal(deComida(S, CON_COMIDA, [p(e)], ahora).length, 0, e);
  const [a, ...resto] = deComida(S, CON_COMIDA, [p("completo")], ahora);
  assert.equal(resto.length, 0);
  assert.equal(a.title, "Evaluar el día de comida de Esteban");
  assert.equal(a.extra.ruta, "/app/nutricion/dia?fecha=2026-12-05");
  assert.equal(a.at.getHours(), 20);
  assert.equal(deComida(S, PREF, [p("completo")], ahora).length, 0);
});

test("evaluar el día: si lo completan tarde suena al rato, y de noche no", () => {
  const p = { ...familia([]), menuHoy: "completo" as const };
  const [a] = deComida(S, CON_COMIDA, [p], new Date(2026, 11, 5, 20, 10));
  assert.equal(a.at.getMinutes(), 25);
  assert.equal(deComida(S, CON_COMIDA, [p], new Date(2026, 11, 5, 20, 50)).length, 0);
});

test("la cita con la nutricionista: tres días antes y el mismo día, a las 9", () => {
  const p: PersonaConPlanes = { ...familia([]), cita: { fecha: "2026-12-09", hora: "10:30:00" } };
  const citas = (xs: ReturnType<typeof construirAvisos>) => xs!.filter((x) => x.extra.tipo === "cita");
  const xs = citas(construirAvisos(S, PREF, [p], ahora));
  assert.deepEqual(xs.map((x) => [x.at.getDate(), x.at.getHours()]), [[6, 9], [9, 9]]);
  assert.equal(xs[0].title, "En 3 días: cita con la nutricionista");
  assert.equal(xs[0].body, "Esteban: Miércoles 9 de diciembre, 10:30 a.m.");
  assert.equal(xs[1].body, "Esteban: A las 10:30 a.m.");
  // Temprano: al menos una hora antes; sin hora, a las 9.
  assert.equal(citas(construirAvisos(S, PREF, [{ ...p, cita: { fecha: "2026-12-09", hora: "08:30" } }], ahora))[1].at.getHours(), 7);
  assert.equal(citas(construirAvisos(S, PREF, [{ ...p, cita: { fecha: "2026-12-09", hora: null } }], ahora))[1].at.getHours(), 9);
  // A la persona participante con familia le avisa la familia.
  assert.equal(citas(construirAvisos(S, PREF, [{ ...participante([]), con_familia: true, cita: p.cita }], ahora)).length, 0);
});
test("la cita cuenta en el tope del día", () => {
  const p = { ...familia([t("a", "Lunes", "10:00"), t("b", "Lunes", "13:00"), t("c", "Lunes", "16:00"), t("d", "Lunes", null)]), cita: { fecha: "2026-12-07", hora: "11:00" } };
  const xs = delLunes(construirAvisos(S, CON_COMIDA, [p], ahora));
  assert.ok(xs.length <= TOPE_DIARIO);
  assert.equal(xs.filter((x) => x.extra.tipo === "cita").length, 1);
});
