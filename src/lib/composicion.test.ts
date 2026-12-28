import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CLAVES_IA } from "../../supabase/functions/_shared/composicion";
import { METRICAS, cambio, fraseCambio, leerNumero, nivelEnRango, revisar, type Valores } from "./composicion";

// El informe de ejemplo de la máquina de la clínica.
const EJEMPLO: Valores = {
  altura_cm: 161, peso: 70.4, grasa_kg: 21.33, osea_kg: 3.3, proteica_kg: 9.79, agua_kg: 35.97, muscular_kg: 45.83, esqueletica_kg: 27.39,
  imc: 27.2, grasa_pct: 30.3, sin_grasa_kg: 49.07, smi: 8.2, grasa_visceral: 8, tmb_kcal: 1430, whr: 0.85,
  musculo_brazo_izq: 2.67, musculo_brazo_der: 2.68, musculo_pierna_izq: 7.93, musculo_pierna_der: 7.88, musculo_torso: 21.28,
};

describe("lectura del informe", () => {
  it("la IA y la app usan las mismas claves", () => {
    assert.deepEqual(CLAVES_IA.map(([k]) => k).sort(), METRICAS.map((x) => x.clave).sort());
  });
  it("el informe de ejemplo pasa todos los controles", () => assert.deepEqual(revisar(EJEMPLO), []));
  it("caza un decimal corrido y un dígito cambiado", () => {
    assert.equal(revisar({ ...EJEMPLO, peso: 704 })[0].claves[0], "peso");
    assert.ok(revisar({ ...EJEMPLO, grasa_kg: 27.33 }).length >= 2);
    assert.ok(revisar({ ...EJEMPLO, smi: 6.2 }).some((a) => a.claves.includes("smi")));
  });
  it("avisa si parece de otra persona", () => {
    assert.ok(revisar(EJEMPLO, { peso: 52, altura_cm: 150 }).length === 2);
    assert.deepEqual(revisar(EJEMPLO, { peso: 69, altura_cm: 161 }), []);
  });
  it("lee números con coma o punto", () => {
    assert.equal(leerNumero("70,40"), 70.4);
    assert.equal(leerNumero(" "), null);
    assert.ok(Number.isNaN(leerNumero("7o")));
  });
});

describe("cambios sin mentir", () => {
  it("lo que entra en el margen de la máquina es «igual»", () => assert.equal(cambio("peso", 70, 70.4).direccion, "igual"));
  it("bajar músculo nunca se festeja, tampoco si la meta es bajar de peso", () => {
    const c = cambio("esqueletica_kg", 27, 25.8, "bajar");
    assert.equal(c.lectura, "atencion");
    assert.match(fraseCambio(c), /Bajó 1,2 kg.*nutricionista/);
  });
  it("el peso se lee según la meta; sin meta no se opina", () => {
    assert.equal(cambio("peso", 70, 67).lectura, "neutro");
    assert.equal(cambio("peso", 70, 67, "bajar").lectura, "bien");
    assert.equal(cambio("peso", 70, 67, "subir").lectura, "atencion");
    assert.equal(cambio("peso", 70, 67, "mantener").lectura, "atencion");
  });
});

it("el nivel sale del rango del informe y se ubica en la barra", () => {
  assert.deepEqual(nivelEnRango(70.4, [48.5, 65.6])?.nivel, "alto");
  assert.deepEqual(nivelEnRango(27.39, [24.1, 29.5])?.nivel, "estandar");
  assert.deepEqual(nivelEnRango(20, [24.1, 29.5])?.nivel, "bajo");
  assert.equal(Math.round(nivelEnRango(15, [10, 20])!.lugar), 50);
  assert.equal(nivelEnRango(200, [10, 20])!.lugar, 96);
  assert.equal(nivelEnRango(15, undefined), null);
  assert.equal(nivelEnRango(undefined, [10, 20]), null);
});
