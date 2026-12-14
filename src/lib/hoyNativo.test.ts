import { test } from "node:test";
import assert from "node:assert/strict";
import { actividadesProximas, datosWidget, enlaceApp, eventosCalendario, minutosDe } from "./hoyNativo";
import type { PersonaConPlanes } from "./avisosPlan";

// Semana que empieza el domingo 6 de diciembre de 2026 (hora local).
const domingo = new Date(2026, 11, 6, 0, 0, 0);
const plan = (tareas: PersonaConPlanes["planes"][number]["plan_tasks"]) => [{ publish_at: domingo.toISOString(), plan_tasks: tareas }];
const t = (id: string, dia: string, hora: string | null, estado = "pendiente", duracion: string | null = null) => ({
  id,
  dia,
  hora,
  titulo: `Actividad ${id}`,
  estado,
  duracion,
  media_resources: null,
});
const familia = (tareas: Parameters<typeof plan>[0], id = "p1", nombre = "Esteban Solano"): PersonaConPlanes => ({ id, nombre, relation: "familiar_admin", planes: plan(tareas) });
const participante = (tareas: Parameters<typeof plan>[0]): PersonaConPlanes => ({ id: "p1", nombre: "Esteban", relation: "participante", planes: plan(tareas) });
// «Ahora»: lunes 7 de diciembre a las 8:00.
const ahora = new Date(2026, 11, 7, 8, 0, 0);

test("en orden: las de hora primero y después las que no tienen", () => {
  const xs = actividadesProximas([familia([t("c", "Lunes", null), t("b", "Lunes", "15:00"), t("a", "Lunes", "09:30", "pendiente", "10-15 min"), t("d", "Martes", "08:00")])], ahora, 7);
  assert.deepEqual(
    xs.map((x) => x.id),
    ["a", "b", "c", "d"],
  );
  assert.equal(xs[0].horaTexto, "9:30 a.m.");
  assert.equal(xs[0].minutos, 15);
  assert.equal(xs[0].persona, "Esteban");
  assert.equal(xs[0].enlace, "integramente://app/hoy/actividad/a/pasos?paciente=p1");
  assert.equal(xs[1].horaTexto, "3:00 p.m.");
});

test("el participante abre su propia ruta y no se nombra a sí mismo", () => {
  const [x] = actividadesProximas([participante([t("a", "Lunes", "09:00")])], ahora, 7);
  assert.equal(x.persona, null);
  assert.equal(x.enlace, "integramente://app/participante/actividad/a/pasos?paciente=p1");
});

test("lo de días pasados no entra", () => {
  const xs = actividadesProximas([familia([t("dom", "Domingo", "09:00"), t("lun", "Lunes", "09:00")])], ahora, 7);
  assert.deepEqual(
    xs.map((x) => x.id),
    ["lun"],
  );
});

test("widget: la siguiente sin anotar, cuántas quedan y lo que dice Siri", () => {
  const w = datosWidget([familia([t("a", "Lunes", "09:00", "realizado"), t("b", "Lunes", "15:00"), t("c", "Lunes", null)])], ahora, 7);
  const hoy = w.dias["2026-12-07"];
  assert.equal(hoy.siguiente?.titulo, "Actividad b");
  assert.equal(hoy.siguiente?.horaTexto, "3:00 p.m.");
  assert.equal(hoy.pendientes, 2);
  assert.equal(hoy.total, 3);
  assert.equal(hoy.pie, "Quedan 2 para hoy.");
  assert.equal(hoy.frase, "Para hoy quedan 2 actividades: Actividad b, a las 3:00 p.m., con Esteban y Actividad c, con Esteban.");
  assert.equal(w.hasta, "2026-12-14");
  assert.equal(w.inicio, "integramente://app/hoy");
});

test("widget: todo anotado, ninguna y una sola", () => {
  const w = datosWidget([familia([t("a", "Lunes", "09:00", "parcial"), t("b", "Martes", "10:00")])], ahora, 7);
  assert.equal(w.dias["2026-12-07"].siguiente, null);
  assert.equal(w.dias["2026-12-07"].pie, "Ya está todo anotado por hoy.");
  assert.equal(w.dias["2026-12-07"].frase, "Por hoy ya está todo anotado.");
  assert.equal(w.dias["2026-12-08"].pie, "Es la única que queda hoy.");
  assert.equal(w.dias["2026-12-08"].frase, "Para hoy queda una actividad: Actividad b, a las 10:00 a.m., con Esteban.");
  assert.equal(w.dias["2026-12-09"].pie, "Hoy no hay actividades.");
  assert.equal(w.dias["2026-12-09"].frase, "Hoy no hay actividades.");
});

test("widget del participante: abre su inicio", () => {
  assert.equal(datosWidget([participante([])], ahora, 7).inicio, "integramente://app/participante/hoy");
});

test("calendario: solo las que tienen hora, con su duración y la persona", () => {
  const ev = eventosCalendario([familia([t("a", "Lunes", "09:00", "pendiente", "20 minutos"), t("b", "Lunes", null)]), familia([t("c", "Martes", "10:00")], "p2", "Ana Mora")], ahora, 7);
  assert.equal(ev.length, 2);
  assert.equal(ev[0].titulo, "Actividad a · con Esteban");
  assert.equal(ev[0].inicio, new Date(2026, 11, 7, 9, 0).getTime());
  assert.equal(ev[0].fin - ev[0].inicio, 20 * 60_000);
  assert.equal(ev[1].titulo, "Actividad c · con Ana");
  assert.equal(ev[1].clave, "p2|c");
});

test("duración y enlaces", () => {
  assert.equal(minutosDe(null), 30);
  assert.equal(minutosDe("De 5 a 10 minutos."), 10);
  assert.equal(minutosDe("300 min"), 120);
  assert.equal(enlaceApp("/app/hoy"), "integramente://app/hoy");
});
