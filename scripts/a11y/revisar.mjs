// Revisión automática de accesibilidad (WCAG 2.2 AA) con axe-core.
//
//   npm run a11y                       → contra el servidor local (npm run dev)
//   npm run a11y -- https://otra.url   → contra otra dirección
//
// Recorre las páginas públicas en celular y escritorio y falla (código 1) si
// axe encuentra alguna infracción de WCAG A/AA. Usa el Chrome instalado en la
// máquina; otra ruta con CHROME=/ruta/al/chrome.
//
// Las pantallas con sesión no se revisan acá (necesitan una cuenta): para
// esas, la prueba con VoiceOver/TalkBack del backlog de accesibilidad.
import { chromium } from "playwright-core";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const base = (process.argv[2] ?? "http://127.0.0.1:5173").replace(/\/$/, "");
const rutas = ["/", "/medicos", "/medicos/referir", "/ingresar", "/ingresar?mode=register", "/olvide-password", "/legal/privacidad", "/legal/condiciones", "/legal/emergencias"];
const tamanos = [
  { nombre: "celular", width: 390, height: 844 },
  { nombre: "escritorio", width: 1280, height: 900 },
];
const etiquetas = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const opciones = process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" };
const navegador = await chromium.launch(opciones);
let total = 0;
for (const t of tamanos) {
  const ctx = await navegador.newContext({ viewport: { width: t.width, height: t.height }, locale: "es-CR" });
  const pagina = await ctx.newPage();
  for (const ruta of rutas) {
    await pagina.goto(base + ruta, { waitUntil: "networkidle" }).catch(() => {});
    await pagina.waitForTimeout(1500);
    await pagina.addScriptTag({ content: axe });
    const r = await pagina.evaluate((tags) => window.axe.run(document, { runOnly: { type: "tag", values: tags } }), etiquetas);
    const n = r.violations.reduce((s, v) => s + v.nodes.length, 0);
    total += n;
    console.log(`${n === 0 ? "✓" : "✗"} ${t.nombre} ${ruta}${n ? ` · ${n}` : ""}`);
    for (const v of r.violations) {
      console.log(`    ${v.impact} ${v.id}: ${v.help}`);
      for (const nodo of v.nodes.slice(0, 3)) console.log(`      ${nodo.target.join(" ")}`);
    }
  }
  await ctx.close();
}
await navegador.close();
console.log(total === 0 ? "\nSin infracciones de WCAG A/AA." : `\n${total} elementos con infracciones.`);
process.exit(total === 0 ? 0 : 1);
