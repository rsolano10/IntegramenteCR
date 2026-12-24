// Cada ruta de App.tsx tiene que existir en el sitio: o es una página ya
// escrita (generar.tsx) o está en vercel.json. Si falta, daría 404.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("src/App.tsx", "utf8");
const generadas = [...readFileSync("src/sitio/generar.tsx", "utf8").matchAll(/ruta: "([^"]+)"/g)].map((m) => m[1]);
const vercel = (JSON.parse(readFileSync("vercel.json", "utf8")).rewrites as { source: string }[]).map((r) => r.source);

test("todas las rutas públicas y de la app responden en el sitio", () => {
  const rutas = [...app.matchAll(/<Route path="(\/[^"]*)"/g)].map((m) => m[1]);
  assert.ok(rutas.length > 10);
  for (const r of rutas) {
    const enVercel = vercel.includes(r) || vercel.includes(r.replace(/\*$/, ":ruta*"));
    const generada = generadas.includes(r) || (r === "/legal/:doc" && generadas.filter((g) => g.startsWith("/legal/")).length === 3);
    assert.ok(enVercel || generada, `${r} no está en vercel.json ni se genera`);
  }
});
