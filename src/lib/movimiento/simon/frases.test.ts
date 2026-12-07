import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import frases from "./frases.json";
import pendientes from "./audiosPendientes.json";

const carpeta = join(process.cwd(), "public", "movimiento", "clara", "simon");

test("cada frase tiene su audio o está marcada como pendiente", () => {
  const manifest = JSON.parse(readFileSync(join(carpeta, "manifest.json"), "utf8")) as Record<string, { text: string }>;
  const sinAudio: string[] = [];
  for (const [k, texto] of Object.entries(frases)) {
    const hay = existsSync(join(carpeta, `clara-${k}.mp3`)) && manifest[k]?.text === texto;
    if (!hay) sinAudio.push(k);
  }
  assert.deepEqual(sinAudio.sort(), [...pendientes].sort());
});

test("frases sin guiones largos", () => {
  for (const [k, t] of Object.entries(frases)) assert.ok(!t.includes("—"), k);
});
