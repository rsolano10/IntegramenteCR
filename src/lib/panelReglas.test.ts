import { test } from "node:test";
import assert from "node:assert/strict";
import { senalesDeLaSemana, tareasParaCoordinar, type SenalFamilia } from "./panelReglas.ts";
import type { TareaEquipo } from "./tareasEquipo.ts";

const s = (x: Partial<SenalFamilia>): SenalFamilia => ({ patient_id: "p", nombre: "Rosa", es_prueba: false, semana_activa: true, ultimo_registro: null, dias_sin_registrar: null, no_seguidos: 0, dificiles_7d: 0, comentarios_7d: 0, ultimo_comentario: null, pedidos_sin_ver: 0, ultimo_pedido: null, ...x });

test("señales de la semana: solo lo que vale mirar", () => {
  assert.deepEqual(senalesDeLaSemana(s({ dias_sin_registrar: 2, no_seguidos: 1 })), []);
  assert.deepEqual(senalesDeLaSemana(s({ dias_sin_registrar: 4, no_seguidos: 2, dificiles_7d: 1, comentarios_7d: 3 })), ["4 días sin registrar", "2 «Hoy no» seguidos", "Una actividad le resultó difícil", "Dejó 3 comentarios"]);
  // Los pedidos de ayuda van a la cola, no acá.
  assert.deepEqual(senalesDeLaSemana(s({ pedidos_sin_ver: 2 })), []);
});

test("tareas del equipo para la coordinación: vencidas, respuestas sin mirar y propuestas sin decidir", () => {
  const ahora = new Date("2026-12-23T15:00:00").getTime();
  const t = (x: Partial<TareaEquipo>) => ({ id: "t", estado: "pendiente", resultado: null, vence: null, resuelta_en: null, archivada: false, ...x }) as TareaEquipo;
  const r = tareasParaCoordinar(
    [
      t({ id: "vencida", vence: "2026-12-22" }),
      t({ id: "vence-hoy", vence: "2026-12-23" }),
      t({ id: "respuesta", estado: "resuelta", resultado: "con_cambios", resuelta_en: "2026-12-22T10:00:00", vista_en: null }),
      t({ id: "aprobada-vista", estado: "resuelta", resultado: "aprobado", resuelta_en: "2026-12-22T10:00:00", vista_en: "2026-12-22T11:00:00" }),
      t({ id: "vista-sin-decidir", estado: "resuelta", resultado: "con_cambios", resuelta_en: "2026-12-10T10:00:00", vista_en: "2026-12-11T10:00:00", por_decidir: 2 }),
      t({ id: "vieja-vista", estado: "resuelta", resultado: "comentario", resuelta_en: "2026-12-10T10:00:00", vista_en: "2026-12-11T10:00:00", por_decidir: 0 }),
      t({ id: "archivada", vence: "2026-12-01", archivada: true }),
    ],
    ahora,
  );
  assert.deepEqual(r.map((x) => `${x.t.id}:${x.motivo}`), ["vencida:vencida", "respuesta:respuesta", "vista-sin-decidir:respuesta"]);
});
