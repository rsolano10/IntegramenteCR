// Recorre actividades (sesión guiada) tocando el botón principal y saca una
// foto por pantalla, para revisar el formato en casa (antes, durante, después).
// Requiere el servidor local (npm run dev) y la contraseña de las cuentas de
// prueba en PASS (nunca en archivos).
// Uso: PASS=... S=<carpeta de fotos> node scripts/sesiones/recorrer.mjs \
//        node_modules/playwright-core <recursos.json> <salida.json> [rol] [filtro]
// <recursos.json>: lista de media_resources ({ codigo, ... }) a recorrer.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2]);
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js", { paths: [process.cwd()] }), "utf8");
const recursos = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const salida = process.argv[4];
const rol = process.argv[5] ?? "familia";
const filtro = process.argv[6] ? new RegExp(process.argv[6]) : null;
const base = "http://localhost:5173";
const etiquetas = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "es-CR", reducedMotion: "reduce" });
let actual = null; // recurso que se inyecta
let taskId = null;
const rpcs = new Set();
await ctx.route("**/rest/v1/**", async (route) => {
  const req = route.request();
  const url = req.url();
  if (req.method() !== "GET" && req.method() !== "HEAD") {
    if (url.includes("/rpc/")) {
      const nombre = url.split("/rpc/")[1].split("?")[0];
      if (!/registr|guard|marc|actualiz|complet|crear|cre[oó]|borr|elimin|program|cancel|^set|upsert|insert|update|delete|envi|acept|calific|pospon|cerrar|anot/i.test(nombre)) return route.continue();
      rpcs.add(nombre);
    }
    return route.fulfill({ status: 204, body: "" });
  }
  if (url.includes("/plan_tasks") && actual) {
    const resp = await route.fetch();
    let rows = await resp.json();
    if (Array.isArray(rows) && rows.length) {
      const i = Math.max(0, rows.findIndex((t) => t.id === taskId));
      const t = rows[i];
      const r = actual;
      rows[i] = {
        ...t,
        titulo: r.titulo,
        detalle: r.detalle,
        precaucion: r.precaucion,
        pasos: r.pasos,
        por_que: r.por_que,
        duracion: r.duracion,
        estado: "pendiente",
        progreso: null,
        comentario: null,
        nota_clinica: null,
        indicacion_individual: null,
        nivel_interactivo: null,
        media_resource_id: r.id,
        media_resources: Object.fromEntries(
          ["media_kind", "storage_path", "external_url", "materiales", "adaptacion", "ciencia", "extras", "modulo", "codigo", "poster_path", "detalle", "perfil", "sabias_que", "actividad", "dosis", "requiere_plan_individual", "adaptacion_por_etapa", "ayuda", "ten_en_cuenta", "para_cerrar", "reto_cognitivo"].map((k) => [k, r[k]]),
        ),
      };
    }
    return route.fulfill({ response: resp, json: rows });
  }
  return route.continue();
});
await ctx.route("**/functions/v1/**", (route) => route.fulfill({ status: 503, body: "{}" }));

const p = await ctx.newPage();

const errores = [];
p.on("pageerror", (e) => errores.push(`${actual?.codigo}: ${String(e).slice(0, 200)}`));
await p.goto(base + "/ingresar", { waitUntil: "networkidle" });
await p.locator('input[type="email"]').first().fill(`${rol}@integramentecr.com`);
await p.locator('input[type="password"]').first().fill(process.env.PASS);
await p.locator('input[type="password"]').first().press("Enter");
await p.waitForURL(/\/app\//, { timeout: 30000 });
await p.waitForTimeout(2500);
// Una tarea cualquiera del plan: el enlace a la actividad.
const hoy = rol === "participante" ? "/app/participante/hoy" : "/app/plan";
await p.goto(base + hoy, { waitUntil: "networkidle" });
await p.waitForTimeout(2000);
const href = await p.evaluate(() => [...document.querySelectorAll("a[href*='/actividad/']")].map((a) => a.getAttribute("href"))[0]);
taskId = href?.match(/actividad\/([0-9a-f-]{36})/)?.[1];
if (!taskId) {
  console.log("sin tarea en", hoy, await p.locator("main").innerText().catch(() => ""));
  process.exit(1);
}
const ruta = rol === "participante" ? `/app/participante/actividad/${taskId}/pasos` : `/app/plan/actividad/${taskId}/pasos`;
console.log("tarea", taskId);

const S = process.env.S ?? ".";
for (const r of recursos) {
  if (filtro && !filtro.test(r.codigo)) continue;
  actual = r;
  await p.goto(base + ruta, { waitUntil: "networkidle", timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1200);
  for (let k = 0; k < 9; k++) {
    await p.screenshot({ path: `${S}/v-${r.codigo}-${k}.png` });
    const b = p.getByRole("button", { name: /^(Empezar|Siguiente|Listo|Hecho|Ya lo vimos|Entendido)$/ }).last();
    if (!(await b.isVisible().catch(() => false)) || !(await b.isEnabled().catch(() => false))) {
      const o = p.locator("main button[aria-pressed], main [role=radio], main button:has(svg)").first();
      await o.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(300);
    }
    await b.click({ timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(700);
    if (!p.url().includes("/pasos")) break;
  }
  console.log(r.codigo, "ok");
}
console.log("errores", errores);
await b.close();
