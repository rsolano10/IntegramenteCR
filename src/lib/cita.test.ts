import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { citaVigente, icsCita, textoCita, tocaAvisarCita } from "./cita";

const CITA = { fecha: "2027-01-08", hora: "10:00:00" };

describe("cita con la nutricionista", () => {
  it("se dice con el día y la hora, y de cerca con hoy y mañana", () => {
    assert.equal(textoCita(CITA), "Viernes 8 de enero, 10:00 a.m.");
    assert.equal(textoCita({ ...CITA, hora: null }), "Viernes 8 de enero");
    assert.equal(textoCita({ ...CITA, hora: "14:30" }, "2027-01-08"), "Hoy, 2:30 p.m.");
    assert.equal(textoCita(CITA, "2027-01-07"), "Mañana, 10:00 a.m.");
  });
  it("se avisa desde tres días antes y hasta el mismo día", () => {
    assert.deepEqual(["2027-01-04", "2027-01-05", "2027-01-08", "2027-01-09"].map((d) => tocaAvisarCita(CITA, d)), [false, true, true, false]);
    assert.equal(citaVigente("2027-01-08", null, "2027-01-09"), null);
    assert.deepEqual(citaVigente("2027-01-08", "10:00:00", "2027-01-08"), CITA);
  });
  it("el evento va en la hora de Costa Rica; sin hora, todo el día", () => {
    assert.match(icsCita(CITA), /DTSTART:20270108T160000Z\r\nDTEND:20270108T170000Z/);
    assert.match(icsCita({ ...CITA, hora: null }), /DTSTART;VALUE=DATE:20270108\r\nDTEND;VALUE=DATE:20270109/);
  });
});
