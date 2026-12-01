import { test } from "node:test";
import assert from "node:assert/strict";
import { construirAvisos, pendientesDeHoy, type PersonaConPlanes } from "./avisosPlan";

// Semana que empieza el domingo 6 de diciembre de 2026 (hora local).
const domingo = new Date(2026, 11, 6, 0, 0, 0);
const plan = (tareas: PersonaConPlanes["planes"][number]["plan_tasks"]) => [{ publish_at: domingo.toISOString(), plan_tasks: tareas }];
const t = (id: string, dia: string, hora: string | null, estado = "pendiente", materiales: string | null = null) => ({
  id,
  dia,
  hora,
  titulo: `Actividad ${id}`,
  estado,
  media_resources: { materiales },
});
const familia = (tareas: Parameters<typeof plan>[0]): PersonaConPlanes => ({ id: "p1", nombre: "Esteban Solano", relation: "familiar_admin", planes: plan(tareas) });
// «Ahora»: sábado 5 de diciembre a las 10:00.
const ahora = new Date(2026, 11, 5, 10, 0, 0);

test("en modo push o apagado no hay avisos locales", () => {
  assert.equal(construirAvisos({ avisos_app: "push" }, [familia([t("a", "Lunes", "09:00")])], ahora), null);
  assert.equal(construirAvisos({ avisos_app: "apagado" }, [familia([t("a", "Lunes", "09:00")])], ahora), null);
});

test("mañana y tarde avisan la siguiente actividad pendiente del día", () => {
  const avisos = construirAvisos({ avisos_app: "local" }, [familia([t("a", "Lunes", "09:00"), t("b", "Lunes", "16:00")])], ahora)!;
  const lunes = avisos.filter((x) => x.at.getDate() === 7);
  assert.equal(lunes.length, 2);
  const [manana, tarde] = lunes;
  assert.equal(manana.at.getHours(), 8);
  assert.match(manana.title, /9:00 a\.m\./);
  assert.match(manana.body, /Actividad a.*con Esteban/);
  assert.equal(manana.extra.ruta, "/app/hoy/actividad/a/pasos");
  assert.equal(tarde.at.getHours(), 14);
  assert.equal(tarde.at.getMinutes(), 45);
  assert.match(tarde.title, /4:00 p\.m\./);
});

test("lo ya registrado no se avisa", () => {
  const avisos = construirAvisos({ avisos_app: "local" }, [familia([t("a", "Lunes", "09:00", "realizado")])], ahora)!;
  assert.equal(avisos.filter((x) => x.title.startsWith("Hoy")).length, 0);
});

test("la noche anterior avisa qué preparar, solo si hay materiales", () => {
  const avisos = construirAvisos({ avisos_app: "local" }, [familia([t("a", "Martes", "09:00", "pendiente", "Una pelota: blanda; dos vasos")])], ahora)!;
  const prep = avisos.find((x) => x.title === "Para mañana");
  assert.ok(prep);
  assert.equal(prep.at.getDate(), 7);
  assert.equal(prep.at.getHours(), 19);
  assert.match(prep.body, /una pelota/);
});

test("respeta los interruptores de cada momento", () => {
  const avisos = construirAvisos({ avisos_app: "local", momentos: { manana: false, tarde: false, noche: false, semana: false } }, [familia([t("a", "Lunes", "09:00", "pendiente", "Pelota")])], ahora)!;
  assert.equal(avisos.length, 0);
});

test("respaldo el último día de la última semana", () => {
  const avisos = construirAvisos({ avisos_app: "ambos" }, [familia([t("a", "Lunes", "09:00")])], ahora)!;
  const respaldo = avisos.find((x) => x.body.startsWith("Abrí la app"));
  assert.ok(respaldo);
  assert.equal(respaldo.at.getDay(), 6);
  assert.equal(respaldo.at.getHours(), 18);
});

test("la cuenta de la propia persona no dice «con» y va a su inicio", () => {
  const propia: PersonaConPlanes = { id: "p2", nombre: "Ana", relation: "participante", planes: plan([t("a", "Lunes", "09:00")]) };
  const [primero] = construirAvisos({ avisos_app: "local" }, [propia], ahora)!;
  assert.doesNotMatch(primero.body, / con /);
  assert.equal(primero.extra.ruta, "/app/participante/actividad/a/pasos");
});

test("nunca programa en el pasado ni más de 60", () => {
  const muchas = Array.from({ length: 7 }, (_, i) => t(`x${i}`, ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][i], "10:00", "pendiente", "Algo"));
  const avisos = construirAvisos({ avisos_app: "local" }, [familia(muchas)], new Date(2026, 11, 6, 9, 0, 0))!;
  assert.ok(avisos.every((a) => a.at.getTime() > new Date(2026, 11, 6, 9, 0, 0).getTime()));
  assert.ok(avisos.length <= 60);
});

test("el número del ícono cuenta solo lo pendiente de hoy", () => {
  const lunes10 = new Date(2026, 11, 7, 10, 0, 0);
  const p = familia([t("a", "Lunes", "09:00"), t("b", "Lunes", "16:00", "realizado"), t("c", "Lunes", null, "futuro"), t("d", "Martes", "09:00")]);
  assert.equal(pendientesDeHoy([p], lunes10), 2);
  assert.equal(pendientesDeHoy([p], ahora), 0);
});
