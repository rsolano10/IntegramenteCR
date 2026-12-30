import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { subtitulosDe, tieneTextoGrabado } from "./PistaSubtitulos";

const base = "https://x.supabase.co/storage/v1/object/public/media-resources/";

describe("subtítulos de los videos", () => {
  it("la pista va al lado del video propio", () => {
    assert.equal(subtitulosDe(`${base}gerontogimnasia/ger-005.mp4?v=2`), `${base}gerontogimnasia/ger-005.vtt`);
    assert.equal(subtitulosDe("https://www.youtube.com/watch?v=abc"), null);
  });

  it("los videos con texto grabado empiezan con la pista apagada", () => {
    assert.equal(tieneTextoGrabado(`${base}home/intro-app.mp4`), true);
    assert.equal(tieneTextoGrabado(`${base}gerontogimnasia/ger-030.mp4?t=1`), true);
    assert.equal(tieneTextoGrabado(`${base}gerontogimnasia/ger-036.mp4`), true);
    assert.equal(tieneTextoGrabado(`${base}gerontogimnasia/ger-055.mp4`), true);
  });

  it("un video nuevo sin texto grabado la muestra desde el inicio", () => {
    assert.equal(tieneTextoGrabado(`${base}gerontogimnasia/ger-031.mp4`), false);
    assert.equal(tieneTextoGrabado(`${base}home/otro.mp4`), false);
    assert.equal(tieneTextoGrabado(null), false);
  });
});
