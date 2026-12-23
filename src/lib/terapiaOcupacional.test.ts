import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeProfiles } from "./clinicalEngine";
import { ACTIVIDADES_CON_CAMBIO, NIVELES_AYUDA, TIPOS_CAMBIO, cambiosDesempeno, textoAyuda, textoCambios } from "./desempeno";
import { OPCIONES_CASA, medidasCasa, notasCasa } from "./casaSegura";
import { cuidadoHuesos, notasMusculoesqueleticas } from "./musculoesqueletico";
import { metaDeActividad } from "./metas";
import { questions, type Answers } from "./onboardingSchema";
import { evaluarAsignacion } from "./reglasRecursos";
import { VIDA_DIARIA } from "./sesiones/guiones/vidaDiaria";

const aplica = (id: string, a: Answers) => questions.find((q) => q.id === id)!.applicable?.(a) ?? true;
const independiente: Answers = Object.fromEntries(["avdi_finanzas", "avdi_compras_organizacion", "avdi_preparacion_alimentos", "avdi_telefono", "avdi_agenda_responsabilidades"].map((k) => [k, "independiente"]));

test("los cambios se preguntan a todos, también a quien no necesita ayuda", () => {
  assert.equal(aplica("origen_cambio_funcional", independiente), false);
  assert.equal(aplica("cambio_desempeno", independiente), true);
  assert.equal(aplica("tipos_cambio_desempeno", independiente), false);
  assert.equal(aplica("tipos_cambio_desempeno", { ...independiente, cambio_desempeno: "si" }), true);
  const todoOtro = Object.fromEntries(Object.keys(independiente).map((k) => [k, "otra_persona"]));
  assert.equal(aplica("cambio_desempeno", todoOtro), false);
});

test("un cambio temprano avisa, pero no mueve ningún semáforo", () => {
  const con: Answers = { ...independiente, cambio_desempeno: "si", actividades_con_cambio: ["vestirse", "cocinar"], tipos_cambio_desempeno: ["tarda_mas", "se_cansa"], seguridad_casa: ["poca_luz"] };
  assert.deepEqual(computeProfiles(con), computeProfiles(independiente));
  const c = cambiosDesempeno(con, computeProfiles(con).funcional)!;
  assert.equal(c.temprano, true);
  assert.equal(textoCambios(c), "En cocinar, vestirse: tarda más, se cansa más.");
  assert.equal(cambiosDesempeno({ cambio_desempeno: "no" }, "verde"), null);
  assert.equal(cambiosDesempeno({ cambio_desempeno: "si" }, "rojo")!.temprano, false);
  assert.match(textoCambios(cambiosDesempeno({ cambio_desempeno: "si" }, "verde")!), /sin detalle/);
});

test("huesos, músculos y articulaciones: abren las zonas y le avisan al equipo", () => {
  for (const v of ["osteoporosis", "fractura_previa", "lesion_musculo_tendon", "cirugia_ortopedica"]) {
    assert.equal(aplica("zonas_limitacion_fisica", { antecedentes_medicos: [v] }), true, v);
    assert.equal(notasMusculoesqueleticas([v]).length, 1, v);
    assert.ok(cuidadoHuesos([v], "gerontogimnasia"), v);
    assert.equal(cuidadoHuesos([v], "musica"), null);
  }
  assert.equal(aplica("zonas_limitacion_fisica", { antecedentes_medicos: ["diabetes"] }), false);
  assert.match(cuidadoHuesos(["osteoporosis"], "vida_diaria", true)!, /pará/);
});

test("la casa: cada cosa marcada tiene su medida", () => {
  const cosas = OPCIONES_CASA.map((o) => o.value).filter((v) => v !== "ninguna" && v !== "no_se");
  assert.equal(medidasCasa(cosas).length, cosas.length);
  assert.equal(notasCasa(cosas).length, cosas.length);
  assert.deepEqual(medidasCasa(["ninguna"]), []);
});

test("Vida diaria: sin la aprobación de Terapia Ocupacional, solo a mano", () => {
  const r = { codigo: "VID-003", modulo: "vida_diaria", niveles_cognitivos: null, niveles_motores: null, estado_clinico: "en_revision" as const };
  assert.equal(evaluarAsignacion(r, { etapas: [] }).permitido, false);
  assert.equal(evaluarAsignacion(r, { etapas: [] }, { asignacionManual: true }).permitido, true);
  assert.equal(evaluarAsignacion({ ...r, estado_clinico: "aprobado" }, { etapas: [] }).permitido, true);
});

test("Vida diaria: diez tareas, todas en la migración y con una meta posible", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20261226010000_terapia_ocupacional.sql", import.meta.url), "utf8");
  assert.equal(VIDA_DIARIA.length, 10);
  const metas = ["cocinar", "mandados", "casa", "dinero", "aseo"];
  for (const g of VIDA_DIARIA) {
    assert.ok(sql.includes(`('${g.codigo}'`), g.codigo);
    assert.ok(metaDeActividad(metas, "vida_diaria", g.codigo), g.codigo);
    for (const e of g.escenas) if (e.tipo === "consigna" && e.si?.es[0] === "juntos") assert.match(e.texto, /^Vos [^.]+\. Que haga todo lo demás\.$/, g.codigo);
  }
  assert.equal(metaDeActividad(["cocinar"], "vida_diaria", "VID-002"), null, "vestirse no es «para seguir cocinando»");
});

test("la ayuda y los cambios: valores únicos, y los mismos que acepta el servidor", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20261226010000_terapia_ocupacional.sql", import.meta.url), "utf8");
  assert.ok(sql.includes(`check (ayuda_recibida in (${NIVELES_AYUDA.map((n) => `'${n.valor}'`).join(", ")}))`));
  for (const l of [ACTIVIDADES_CON_CAMBIO, TIPOS_CAMBIO]) assert.equal(new Set(l.map((o) => o.value)).size, l.length);
  assert.equal(textoAyuda("recordatorios"), "con recordatorios");
  assert.equal(textoAyuda(null), null);
});
