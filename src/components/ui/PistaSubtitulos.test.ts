import { describe, expect, it } from "vitest";
import { subtitulosDe, tieneTextoGrabado } from "./PistaSubtitulos";

const base = "https://x.supabase.co/storage/v1/object/public/media-resources/";

describe("subtítulos de los videos", () => {
  it("la pista va al lado del video propio", () => {
    expect(subtitulosDe(`${base}gerontogimnasia/ger-005.mp4?v=2`)).toBe(`${base}gerontogimnasia/ger-005.vtt`);
    expect(subtitulosDe("https://www.youtube.com/watch?v=abc")).toBeNull();
  });

  it("los videos con texto grabado empiezan con la pista apagada", () => {
    expect(tieneTextoGrabado(`${base}home/intro-app.mp4`)).toBe(true);
    expect(tieneTextoGrabado(`${base}gerontogimnasia/ger-030.mp4?t=1`)).toBe(true);
  });

  it("un video nuevo sin texto grabado la muestra desde el inicio", () => {
    expect(tieneTextoGrabado(`${base}gerontogimnasia/ger-031.mp4`)).toBe(false);
    expect(tieneTextoGrabado(`${base}home/otro.mp4`)).toBe(false);
    expect(tieneTextoGrabado(null)).toBe(false);
  });
});
