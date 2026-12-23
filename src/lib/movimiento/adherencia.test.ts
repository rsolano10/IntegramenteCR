import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { adherencia, type TareaMovimiento } from "./adherencia";

const hoy = new Date("2026-12-23T15:00:00-06:00");
const haceDias = (d: number) => new Date(hoy.getTime() - d * 86_400_000).toISOString();
const t = (estado: TareaMovimiento["estado"], publicado: number, registrado?: number): TareaMovimiento => ({ estado, publishAt: haceDias(publicado), registradoEn: registrado === undefined ? null : haceDias(registrado) });

describe("adherencia a los juegos de movimiento en casa", () => {
  it("cuenta lo de las últimas 4 semanas según el registro de la familia", () => {
    const a = adherencia([t("realizado", 3, 2), t("parcial", 10, 9), t("no", 10, 8), t("pendiente", 17), t("realizado", 40, 39)], hoy);
    assert.equal(a.asignadas, 4);
    assert.deepEqual([a.hechas, a.enParte, a.hoyNo, a.sinRegistro], [1, 1, 1, 1]);
    assert.equal(a.ultimaVez, haceDias(2));
    assert.equal(a.alertaDias, null);
  });
  it("avisa si tiene juegos asignados y hace una semana o más que no juega", () => {
    const a = adherencia([t("pendiente", 9), t("realizado", 20, 12)], hoy);
    assert.equal(a.alertaDias, 12);
  });
  it("avisa también si nunca jugó, pero no si el juego se asignó hace menos de una semana", () => {
    assert.equal(adherencia([t("pendiente", 8)], hoy).alertaDias, 7);
    assert.equal(adherencia([t("pendiente", 3)], hoy).alertaDias, null);
  });
  it("sin juegos asignados en las últimas 2 semanas, no avisa", () => {
    assert.equal(adherencia([t("pendiente", 30)], hoy).alertaDias, null);
    assert.equal(adherencia([], hoy).alertaDias, null);
  });
});
