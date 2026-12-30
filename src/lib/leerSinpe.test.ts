import test from "node:test";
import assert from "node:assert/strict";
import { leerSinpe } from "./leerSinpe";

test("mensaje con monto en colones, nombre y comprobante", () => {
  assert.deepEqual(leerSinpe("Ha recibido 25,000.00 Colones de MARIA PEREZ SOTO por SINPE Movil, mensualidad. Comprobante 2026123010283000123456789"), {
    monto: 25000, referencia: "2026123010283000123456789", fecha: null, de: "MARIA PEREZ SOTO",
  });
});
test("otros formatos de monto y fecha", () => {
  assert.equal(leerSinpe("Recibiste ₡ 25.000,00 el 30/12/2026").monto, 25000);
  assert.equal(leerSinpe("Recibiste ₡ 25.000,00 el 30/12/2026").fecha, "2026-12-30");
  assert.equal(leerSinpe("Monto: 45000 Referencia: 98765432").monto, 45000);
  assert.equal(leerSinpe("Monto: 45000 Referencia: 98765432").referencia, "98765432");
});
test("un texto cualquiera no inventa datos", () => {
  assert.deepEqual(leerSinpe("Hola, ya te pagué, gracias"), { monto: null, referencia: null, fecha: null, de: null });
});
