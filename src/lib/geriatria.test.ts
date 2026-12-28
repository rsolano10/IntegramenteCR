import { test } from "node:test";
import assert from "node:assert/strict";
import { riesgoCaida, rutaMinimaPorRiesgo } from "./riesgoCaida";
import { consejosSentidos, notasSentidos, sentidosDe } from "./sentidos";
import { etiquetasMetas, metaDeActividad } from "./metas";
import { cargaCuidador, resumenChequeo, tocaChequeo } from "./chequeoCuidador";
import { computeProfiles } from "./clinicalEngine";

test("riesgo de caída: sin factores es bajo y no cambia la ruta", () => {
  const r = riesgoCaida({ caidas_ultimos_6_meses: "no", equilibrio_de_pie: "estable_sin_apoyo" });
  assert.equal(r.nivel, "bajo");
  assert.deepEqual(r.motivos, []);
  assert.equal(rutaMinimaPorRiesgo({}), null);
});

test("riesgo de caída: una caída sola es moderado; con sedantes o 5+ medicamentos es alto", () => {
  assert.equal(riesgoCaida({ caidas_ultimos_6_meses: "una_vez" }).nivel, "moderado");
  assert.equal(riesgoCaida({ caidas_ultimos_6_meses: "una_vez", medicamentos_riesgo_caida: ["dormir_nervios"] }).nivel, "alto");
  assert.equal(riesgoCaida({ equilibrio_de_pie: "pierde_a_veces", cantidad_medicamentos: "5_9" }).nivel, "alto");
  // Presión o azúcar sin antecedentes: moderado, por medicamentos.
  const r = riesgoCaida({ medicamentos_riesgo_caida: ["presion"] });
  assert.equal(r.nivel, "moderado");
  assert.equal(r.porMedicamentos, true);
});

test("riesgo de caída: el motor físico respeta la ruta mínima", () => {
  // Sin el medicamento, verde; con miedo a caerse + sedante, rojo.
  assert.equal(computeProfiles({ movilidad_dentro_casa: "sin_ayuda", levantarse_silla: "sin_manos", equilibrio_de_pie: "pies_juntos_ojos_cerrados", caidas_ultimos_6_meses: "no" }).fisico, "verde");
  assert.equal(computeProfiles({ medicamentos_riesgo_caida: ["azucar"] }).fisico, "amarillo");
  assert.equal(computeProfiles({ disposicion_movimiento: "temor_caerse", medicamentos_riesgo_caida: ["animo"] }).fisico, "rojo");
});

test("vista y oído: consejos según a quién se le habla", () => {
  const s = sentidosDe(["audifonos", "lentes"], ["audicion"]);
  assert.equal(s.oido, true);
  const familia = consejosSentidos(s, false);
  assert.equal(familia.length, 2);
  assert.match(familia[0], /Hablale de frente/);
  assert.match(familia[0], /audífonos/);
  assert.match(consejosSentidos(s, true)[0], /Buscá un lugar sin ruido/);
  assert.deepEqual(consejosSentidos(sentidosDe(["ninguno"]), false), []);
  assert.equal(notasSentidos(sentidosDe(["colores"])).length, 1);
});

test("metas: la actividad muestra la primera meta que sostiene", () => {
  assert.equal(metaDeActividad(["caminar", "cocinar"], "nutricion")?.value, "cocinar");
  assert.equal(metaDeActividad(["caminar", "cocinar"], "gerontogimnasia")?.para, "Para seguir caminando y paseando");
  assert.equal(metaDeActividad(["dinero"], "musica"), null);
  assert.equal(metaDeActividad(undefined, "musica"), null);
  assert.deepEqual(etiquetasMetas(["cocinar", "otra"], "Ir a la finca"), ["Cocinar", "Ir a la finca"]);
});

test("chequeo del cuidador: carga y resumen", () => {
  assert.equal(cargaCuidador({ animo: "bien", tiempo: "si", salud: "no", apoyo: "si" }), "baja");
  assert.equal(cargaCuidador({ animo: "a_veces", tiempo: "poco", salud: "un_poco", apoyo: "si" }), "media");
  assert.equal(cargaCuidador({ animo: "casi_siempre", tiempo: "si", salud: "no", apoyo: "no" }), "alta");
  assert.equal(cargaCuidador({ animo: "a_veces", tiempo: "casi_nada", salud: "bastante", apoyo: "si" }), "alta");
  assert.equal(resumenChequeo({ animo: "casi_siempre", apoyo: "no" }), "agobio casi siempre, sin nadie que le ayude");
});

test("chequeo del cuidador: una vez por mes calendario", () => {
  const ahora = new Date(2026, 11, 23);
  assert.equal(tocaChequeo(null, ahora), true);
  assert.equal(tocaChequeo(new Date(2026, 11, 2).toISOString(), ahora), false);
  assert.equal(tocaChequeo(new Date(2026, 10, 28).toISOString(), ahora), true);
});
