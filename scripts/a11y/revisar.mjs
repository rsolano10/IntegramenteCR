// Revisión automática de accesibilidad (WCAG 2.2 AA) con axe-core.
//
//   npm run a11y                       → contra el servidor local (npm run dev)
//   npm run a11y -- https://otra.url   → contra otra dirección
//
// Recorre las páginas públicas en celular y escritorio y falla (código 1) si
// axe encuentra alguna infracción de WCAG A/AA. Usa el Chrome instalado en la
// máquina; otra ruta con CHROME=/ruta/al/chrome.
//
// Con A11Y_PASS (la contraseña de las cuentas de prueba) también entra con
// familia@ y participante@integramentecr.com y revisa sus pantallas, más
// tres controles que axe no hace: un solo h1, título propio de la página y
// sin desborde horizontal. La contraseña va solo por variable de entorno,
// nunca en el repo:   A11Y_PASS=... npm run a11y
// Otras cuentas: A11Y_FAMILIA=correo A11Y_PARTICIPANTE=correo.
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

function informar(r, etiqueta) {
  const n = r.violations.reduce((s, v) => s + v.nodes.length, 0);
  total += n;
  console.log(`${n === 0 ? "✓" : "✗"} ${etiqueta}${n ? ` · ${n}` : ""}`);
  for (const v of r.violations) {
    console.log(`    ${v.impact} ${v.id}: ${v.help}`);
    for (const nodo of v.nodes.slice(0, 3)) console.log(`      ${nodo.target.join(" ")}`);
  }
}

for (const t of tamanos) {
  const ctx = await navegador.newContext({ viewport: { width: t.width, height: t.height }, locale: "es-CR" });
  const pagina = await ctx.newPage();
  for (const ruta of rutas) {
    await pagina.goto(base + ruta, { waitUntil: "networkidle" }).catch(() => {});
    await pagina.waitForTimeout(1500);
    await pagina.addScriptTag({ content: axe });
    const r = await pagina.evaluate((tags) => window.axe.run(document, { runOnly: { type: "tag", values: tags } }), etiquetas);
    informar(r, `${t.nombre} ${ruta}`);
  }
  await ctx.close();
}

// Pantallas con sesión (solo si hay contraseña de las cuentas de prueba).
const cuentas = [
  {
    correo: process.env.A11Y_FAMILIA ?? "familia@integramentecr.com",
    rutas: ["/app/hoy", "/app/plan", "/app/historial", "/app/ayuda", "/app/emergencia", "/app/hoy/extras", "/app/mis-datos", "/app/perfil/resumen", "/app/revision", "/app/comida", "/app/herramientas", "/app/nutricion/menu", "/app/nutricion/dia", "/app/nutricion/indicaciones", "/app/nutricion/semana", "/app/nutricion/gustos", "/app/nutricion/informes", "/app/nutricion/equipo", "/app/nutricion/mediciones", "/app/nutricion/ayuda", "/app/nutricion/cocina", "/app/nutricion/plato", "/app/nutricion/etiqueta"],
  },
  {
    correo: process.env.A11Y_PARTICIPANTE ?? "participante@integramentecr.com",
    rutas: ["/app/participante/hoy", "/app/participante/ayuda", "/app/participante/emergencia", "/app/participante/comida", "/app/participante/herramientas", "/app/participante/nutricion/menu", "/app/participante/nutricion/semana", "/app/participante/nutricion/equipo", "/app/participante/nutricion/dia", "/app/participante/nutricion/indicaciones", "/app/participante/nutricion/mediciones", "/app/participante/nutricion/ayuda", "/app/participante/nutricion/cocina", "/app/participante/nutricion/plato", "/app/participante/nutricion/etiqueta"],
  },
];
if (process.env.A11Y_PASS) {
  for (const cuenta of cuentas) {
    for (const t of tamanos) {
      const ctx = await navegador.newContext({ viewport: { width: t.width, height: t.height }, locale: "es-CR" });
      const pagina = await ctx.newPage();
      await pagina.goto(base + "/ingresar", { waitUntil: "networkidle" }).catch(() => {});
      await pagina.locator('input[type="email"]').first().fill(cuenta.correo);
      const clave = pagina.locator('input[type="password"]').first();
      await clave.fill(process.env.A11Y_PASS);
      await clave.press("Enter");
      try {
        await pagina.waitForURL(/\/app\//, { timeout: 30000 });
      } catch {
        console.log(`✗ no se pudo entrar con ${cuenta.correo}`);
        total++;
        await ctx.close();
        continue;
      }
      // Sin los recorridos de la primera vez encima.
      await pagina.evaluate(() => {
        for (const k of Object.keys(localStorage)) {
          if (!/^sb-.*-auth-token$/.test(k)) continue;
          const id = JSON.parse(localStorage.getItem(k))?.user?.id;
          for (const t of ["im-tour-seen", "im-tour-nutricion"]) localStorage.setItem(`${t}:${id}`, "1");
        }
      });
      for (const ruta of cuenta.rutas) {
        await pagina.goto(base + ruta, { waitUntil: "networkidle" }).catch(() => {});
        await pagina.waitForTimeout(2000);
        await pagina.addScriptTag({ content: axe });
        const r = await pagina.evaluate((tags) => window.axe.run(document, { runOnly: { type: "tag", values: tags } }), etiquetas);
        const extra = await pagina.evaluate(() => {
          const visibles = [...document.querySelectorAll("h1")].length;
          const problemas = [];
          if (visibles !== 1) problemas.push(`${visibles} h1 (debería haber uno)`);
          if (!document.title.includes("·")) problemas.push(`título genérico «${document.title}»`);
          if (document.documentElement.scrollWidth > window.innerWidth + 1) problemas.push("desborde horizontal");
          return problemas;
        });
        for (const prob of extra) {
          r.violations.push({ impact: "moderate", id: "estructura", help: prob, nodes: [{ target: [ruta] }] });
        }
        informar(r, `${t.nombre} ${cuenta.correo.split("@")[0]} ${pagina.url().replace(base, "")}`);
      }
      await ctx.close();
    }
  }
} else {
  console.log("\n(Sin A11Y_PASS: no se revisan las pantallas con sesión.)");
}
await navegador.close();
console.log(total === 0 ? "\nSin infracciones de WCAG A/AA." : `\n${total} elementos con infracciones.`);
process.exit(total === 0 ? 0 : 1);
