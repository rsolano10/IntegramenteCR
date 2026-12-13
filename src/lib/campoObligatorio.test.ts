import { test } from "node:test";
import assert from "node:assert/strict";
import { campoEsOpcional, faltaEnCampo } from "./campoObligatorio";

test("la edad y el nombre son obligatorios", () => {
  assert.ok(faltaEnCampo("edad", "  "));
  assert.equal(faltaEnCampo("edad", "No lo sé"), null);
  assert.equal(faltaEnCampo("edad", "unos 80"), null);
  assert.ok(faltaEnCampo("nombre_participante", ""));
  assert.equal(campoEsOpcional("edad"), false);
});

test("el WhatsApp es obligatorio solo con los recordatorios por WhatsApp", () => {
  assert.equal(faltaEnCampo("whatsapp_telefono", "", { quiereWhatsApp: false }), null);
  assert.ok(faltaEnCampo("whatsapp_telefono", "", { quiereWhatsApp: true }));
  assert.equal(campoEsOpcional("whatsapp_telefono", { quiereWhatsApp: false }), true);
  assert.equal(campoEsOpcional("whatsapp_telefono", { quiereWhatsApp: true }), false);
});

test("el número escrito tiene que ser de Costa Rica", () => {
  assert.equal(faltaEnCampo("whatsapp_telefono", "8888-8888"), null);
  assert.equal(faltaEnCampo("whatsapp_telefono", "+506 8888 8888", { quiereWhatsApp: true }), null);
  assert.ok(faltaEnCampo("whatsapp_telefono", "8888"));
});

test("las demás preguntas de texto son opcionales", () => {
  assert.equal(faltaEnCampo("relacion_otro", ""), null);
  assert.equal(campoEsOpcional("intereses_previos_texto"), true);
});
