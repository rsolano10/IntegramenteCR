import test from "node:test";
import assert from "node:assert/strict";
import { prepararSemana, type RecursoSemana, type TareaPrevia } from "./prepararSemana";

const r = (id: string, x: Partial<RecursoSemana> = {}): RecursoSemana => ({
  id, codigo: id, titulo: id, modulo: "musica", niveles_cognitivos: null, niveles_motores: null, estado_clinico: "aprobado", activo: true, ...x,
} as RecursoSemana);
const t = (id: string, x: Partial<TareaPrevia> = {}): TareaPrevia => ({ dia: "Lunes", hora: "09:00", titulo: id, estado: "realizado", media_resource_id: id, ...x });
const dias = ["Domingo", "Lunes", "Martes"].map((dia) => ({ dia }));
const perfil = { etapas: [] };

test("deja lo que funcionó y cambia lo que no se hizo, con el motivo", () => {
  const s = prepararSemana({ previas: [t("A"), t("B", { estado: "no", dia: "Martes" })], catalogo: [r("A"), r("B"), r("C")], perfil, dias, modo: "ajustada" });
  assert.deepEqual(s.tareas.map((x) => x.recursoId), ["A", "C"]);
  assert.deepEqual(s.cambios, [{ quitado: "B", puesto: "C", motivo: "No se hizo la semana pasada." }]);
  assert.equal(s.iguales, 1);
});
test("repetir no cambia lo que no se hizo", () => {
  const s = prepararSemana({ previas: [t("B", { estado: "no" })], catalogo: [r("B"), r("C")], perfil, dias, modo: "repetir" });
  assert.deepEqual(s.tareas.map((x) => x.recursoId), ["B"]);
  assert.equal(s.cambios.length, 0);
});
test("nunca propone algo sin aprobar ni bloqueado, ni aunque sea lo único", () => {
  const s = prepararSemana({ previas: [t("B", { estado: "no" })], catalogo: [r("B"), r("C", { estado_clinico: "en_revision" }), r("D", { estado_clinico: "bloqueado" })], perfil, dias, modo: "ajustada" });
  assert.deepEqual(s.tareas.map((x) => x.recursoId), ["B"]);
});
test("lo que ya no se permite sale también al repetir", () => {
  const catalogo = [r("A", { alergenos: ["huevo"], modulo: "nutricion" }), r("C", { modulo: "nutricion" })];
  const s = prepararSemana({ previas: [t("A")], catalogo, perfil: { etapas: [], nutricion: { alergias: { huevo: true } } }, dias, modo: "repetir" });
  assert.deepEqual(s.tareas.map((x) => x.recursoId), ["C"]);
  assert.match(s.cambios[0].motivo, /Alergia/);
});
test("sin reemplazo permitido, lo no permitido se va", () => {
  const s = prepararSemana({ previas: [t("A")], catalogo: [r("A", { estado_clinico: "bloqueado" })], perfil, dias, modo: "repetir" });
  assert.equal(s.tareas.length, 0);
  assert.equal(s.cambios[0].puesto, null);
});
test("un juego difícil se queda con su nivel; un recurso repetido se decide una vez", () => {
  const s = prepararSemana({
    previas: [t("J", { dificultad_percibida: "dificil", nivel_interactivo: "medio" }), t("B", { estado: "no" }), t("B", { dia: "Martes" })],
    catalogo: [r("J"), r("B"), r("C")], perfil, dias, modo: "ajustada",
  });
  assert.deepEqual(s.tareas.map((x) => [x.recursoId, x.nivel]), [["J", "medio"], ["B", null], ["B", null]]);
});
test("prefiere lo que todavía no hizo y deja afuera los días que no entran", () => {
  const s = prepararSemana({ previas: [t("B", { estado: "no" }), t("A", { dia: "Sábado" })], catalogo: [r("A"), r("B"), r("C"), r("D")], perfil, dias, modo: "ajustada", usados: ["A", "C"] });
  assert.deepEqual(s.tareas.map((x) => x.recursoId), ["D"]);
});
test("cuenta lo que quedó sin registrar: no se da por bueno", () => {
  const s = prepararSemana({ previas: [t("A"), t("B", { estado: "pendiente" })], catalogo: [r("A"), r("B")], perfil, dias, modo: "ajustada" });
  assert.equal(s.cambios.length, 0);
  assert.equal(s.sinRegistrar, 1);
});
