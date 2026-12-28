import assert from "node:assert/strict";
import { test } from "node:test";
import { conDecisiones } from "./permisosGuardados";
import { VERSION_LEGAL } from "./versionLegal";

test("lo recién aceptado queda con la versión vigente, sin releer del servidor", () => {
  assert.deepEqual(conDecisiones([], { terminos: true, voz: false }, "2026-12-28"), [
    { tipo: "terminos", otorgado: true, version: VERSION_LEGAL, created_at: "2026-12-28" },
    { tipo: "voz", otorgado: false, version: VERSION_LEGAL, created_at: "2026-12-28" },
  ]);
});

test("reemplaza la decisión anterior y conserva las que no se tocaron", () => {
  const previos = [
    { tipo: "terminos" as const, otorgado: true, version: "vieja", created_at: "2026-01-01" },
    { tipo: "voz" as const, otorgado: true, version: "vieja", created_at: "2026-01-01" },
  ];
  const r = conDecisiones(previos, { terminos: true }, "2026-12-28");
  assert.equal(r.length, 2);
  assert.equal(r.find((c) => c.tipo === "terminos")?.version, VERSION_LEGAL);
  assert.equal(r.find((c) => c.tipo === "voz")?.version, "vieja");
});
