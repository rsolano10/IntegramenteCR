import test from "node:test";
import assert from "node:assert/strict";
import { claveFamilia, sePuedePosponer, sinPospuestos, vigentes } from "./pospuestos";
import type { Paso } from "./siguientePaso";

const paso = (tipo: Paso["tipo"]): Paso => ({ tipo, label: "", porque: "", tono: "aviso", desde: null });

test("se esconde hasta la fecha y ese día vuelve", () => {
  const l = [{ clave: "a", hasta: "2026-12-31", motivo: null }];
  assert.ok(vigentes(l, "2026-12-30").has("a"));
  assert.ok(!vigentes(l, "2026-12-31").has("a"));
});
test("posponer un paso deja ver el siguiente; lo urgente no se esconde", () => {
  const ocultos = new Set([claveFamilia("p", "pagar"), claveFamilia("p", "sin_semana")]);
  assert.deepEqual(sinPospuestos([paso("sin_semana"), paso("pagar"), paso("revisar")], "p", ocultos).map((x) => x.tipo), ["sin_semana", "revisar"]);
  assert.ok(!sePuedePosponer("ayuda"));
  assert.ok(!sePuedePosponer("datos"));
});
