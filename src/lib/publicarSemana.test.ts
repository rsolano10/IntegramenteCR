import { test } from "node:test";
import assert from "node:assert/strict";
import { actividadesPermitidas, choqueDeSemana, conNombre, revisarPublicacion, tareasParaPublicar } from "./publicarSemana";
import type { RecursoAsignable } from "./reglasRecursos";

// Lunes 28 de diciembre de 2026, 10 a.m.
const ahora = new Date(2026, 11, 28, 10);
const hoy = new Date(2026, 11, 28);
const domingo = new Date(2027, 0, 3);
const iso = (y: number, m: number, d: number, h = 0) => new Date(y, m, d, h).toISOString();
const rec = (extra: Partial<RecursoAsignable> = {}): RecursoAsignable => ({ codigo: null, modulo: "cognicion", niveles_cognitivos: null, niveles_motores: null, ...extra });
const t = (id: string) => ({ media_resource_id: id, titulo: id.toUpperCase() });

test("semana desde hoy: choca con la que está en curso, no con la que terminó ni con la próxima", () => {
  assert.match(choqueDeSemana([iso(2026, 11, 27)], hoy, ahora)!, /en curso/);
  assert.match(choqueDeSemana([iso(2026, 11, 28, 8)], hoy, ahora)!, /en curso/);
  assert.equal(choqueDeSemana([iso(2026, 11, 20)], hoy, ahora), null);
  assert.equal(choqueDeSemana([iso(2027, 0, 3)], hoy, ahora), null);
  assert.equal(choqueDeSemana([], hoy, ahora), null);
});

test("próximo domingo: la semana en curso no molesta, la ya publicada sí", () => {
  assert.equal(choqueDeSemana([iso(2026, 11, 27)], domingo, ahora), null);
  assert.match(choqueDeSemana([iso(2026, 11, 27), iso(2027, 0, 3)], domingo, ahora)!, /publicada/);
  assert.match(choqueDeSemana([iso(2027, 0, 10)], domingo, ahora)!, /publicada/);
});

test("quita lo que no es para la persona y deja repetir el mismo recurso", () => {
  const recursos = new Map([
    ["a", rec({ grupo_rotacion: "agua" })],
    ["b", rec({ grupo_rotacion: "agua" })],
    ["c", rec({ niveles_cognitivos: ["preventivo"] })],
    ["d", rec({ alergenos: ["huevo"] })],
  ]);
  const r = actividadesPermitidas([t("a"), t("a"), t("b"), t("c"), t("d"), t("e")], recursos, { etapas: ["leve"], nutricion: { alergias: { huevo: true } } });
  assert.deepEqual(r.tareas.map((x) => x.media_resource_id), ["a", "a"]);
  assert.deepEqual(r.quitadas.map((x) => x.titulo), ["B", "C", "D", "E"]);
});

test("a quién no se le publica", () => {
  const recursos = new Map([["a", rec()], ["c", rec({ niveles_cognitivos: ["preventivo"] })]]);
  const base = { aprobada: true, publicadas: [], conBorrador: false, perfil: { etapas: ["leve" as const] } };
  const motivo = (d: object, tareas = [t("a")]) => revisarPublicacion({ ...base, ...d }, tareas, recursos, domingo, ahora).motivo;
  assert.equal(motivo({}), null);
  assert.match(motivo({ aprobada: false })!, /aprobar/);
  assert.match(motivo({ conBorrador: true })!, /borrador/);
  assert.match(motivo({ perfil: null })!, /perfil/);
  assert.match(motivo({}, [t("a"), t("c"), t("c")])!, /2 de 3/);
  assert.equal(motivo({}, [t("a"), t("c")]), null);
  assert.notEqual(motivo({}, []), null);
});

test("mensaje y tareas", () => {
  assert.equal(conNombre("Semana de {nombre} y {Nombre}", "$& Rosa"), "Semana de $& Rosa y $& Rosa");
  const [x] = tareasParaPublicar([{ key: "1", dia: "Lunes", hora: "", titulo: "T", tipo: "ejercicio", duracion: "", detalle: "", precaucion: "", pasos: "uno\n\n dos ", porQue: " ", notaClinica: "", mediaResourceId: "r", modulo: null, nivelInteractivo: "suave" }], [{ dia: "Lunes" }]);
  assert.deepEqual(x, { dia: "Lunes", is_today: true, hora: null, titulo: "T", tipo: "ejercicio", duracion: null, detalle: null, precaucion: null, pasos: ["uno", "dos"], media_resource_id: "r", nivel_interactivo: "suave" });
});
