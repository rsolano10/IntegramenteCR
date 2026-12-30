import test from "node:test";
import assert from "node:assert/strict";
import { cobertura, conProblemas, sinUsar } from "./huecosCatalogo";
import type { MediaResource } from "./mediaResources";

const r = (id: string, x: Partial<MediaResource> = {}) => ({ id, modulo: "musica", niveles_cognitivos: null, estado_clinico: "aprobado", activo: true, ...x }) as MediaResource;
const u = (resource_id: string, veces: number, hechas: number, dificiles = 0) => ({ resource_id, veces, personas: 1, hechas, dificiles });

test("cuenta solo lo aprobado y activo; sin niveles sirve para todas", () => {
  const c = cobertura([r("a"), r("b", { niveles_cognitivos: ["leve"] as never }), r("c", { estado_clinico: "en_revision" }), r("d", { activo: false })], ["musica"], ["leve", "moderada"] as never);
  assert.deepEqual(c[0].celdas.map((x) => x.n), [2, 1]);
});
test("con problemas pide al menos 5 usos", () => {
  const l = conProblemas([r("a"), r("b"), r("c")], [u("a", 5, 5, 2), u("b", 4, 0), u("c", 10, 9)]);
  assert.deepEqual(l.map((x) => x.recurso.id), ["a"]);
});
test("sin usar deja afuera lo que está en revisión", () => {
  assert.deepEqual(sinUsar([r("a"), r("b"), r("c", { estado_clinico: "en_revision" })], [u("a", 1, 1)]).map((x) => x.id), ["b"]);
});
