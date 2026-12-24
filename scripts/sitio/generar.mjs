// Después de `vite build`: escribe el HTML de las páginas públicas, el
// cascarón vacío para el resto de la app, y sitemap.xml.
//   dist/index.html, dist/medicos/index.html…  páginas con su texto
//   dist/cascaron.html                         todo lo demás (vercel.json)
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

process.env.NODE_ENV = "production";
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = join(raiz, "dist");
const temporal = join(raiz, "node_modules", ".tmp", "sitio");

await build({
  root: raiz,
  logLevel: "warn",
  build: { ssr: "src/sitio/generar.tsx", outDir: temporal, emptyOutDir: true, copyPublicDir: false, rollupOptions: { output: { entryFileNames: "generar.mjs" } } },
});
const { paginas, SITIO } = await import(pathToFileURL(join(temporal, "generar.mjs")).href);

const plantilla = readFileSync(join(dist, "index.html"), "utf8");
const attr = (t) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function cambiar(html, patron, por) {
  if (!patron.test(html)) throw new Error(`index.html ya no tiene ${patron}: revisar scripts/sitio/generar.mjs`);
  return html.replace(patron, () => por);
}

// Pantallas privadas, ingreso y enlaces personales: fuera de los buscadores.
const cascaron = cambiar(plantilla, /<\/title>/, '</title>\n    <meta name="robots" content="noindex" />');
writeFileSync(join(dist, "cascaron.html"), cascaron);
// Una dirección que no existe responde 404 (y la app lleva al inicio). Las
// rutas de la app están en vercel.json: una nueva va también ahí.
writeFileSync(join(dist, "404.html"), cascaron);

// Los enlaces de los correos que caen en «/» no muestran la portada un instante.
const LIMPIAR = `<script>if(/[?&#](token_hash|access_token|type)=/.test(location.search+location.hash))document.getElementById("root").textContent=""</script>`;
// Sin JavaScript, las secciones que entran con animación igual se ven.
const SIN_JS = "<noscript><style>.opacity-0{opacity:1!important;transform:none!important}</style></noscript>";

const lista = paginas();
for (const p of lista) {
  const url = `${SITIO}${p.ruta}`;
  const texto = p.html.replace(/<[^>]+>/g, " ").trim();
  if (texto.length < 400) throw new Error(`${p.ruta} salió casi vacía (${texto.length} letras).`);
  let html = plantilla;
  html = cambiar(html, /<title>[^<]*<\/title>/, `<title>${attr(p.titulo)}</title>\n    <link rel="canonical" href="${url}" />`);
  html = cambiar(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${attr(p.descripcion)}" />`);
  html = cambiar(html, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`);
  if (p.ruta !== "/") {
    html = cambiar(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${attr(p.titulo)}" />`);
    html = cambiar(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${attr(p.descripcion)}" />`);
  }
  const datos = p.datos ? `<script type="application/ld+json">${JSON.stringify(p.datos).replace(/</g, "\\u003c")}</script>` : "";
  html = cambiar(html, /<\/head>/, `  ${SIN_JS}${datos}\n  </head>`);
  html = cambiar(html, /<div id="root"><\/div>/, `<div id="root">${p.html}</div>${p.ruta === "/" ? LIMPIAR : ""}`);
  const carpeta = join(dist, p.ruta);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, "index.html"), html);
  console.log(`  ${p.ruta}  ${texto.length} letras`);
}

writeFileSync(
  join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lista
    .map((p) => `  <url><loc>${SITIO}${p.ruta}</loc></url>`)
    .join("\n")}\n</urlset>\n`,
);
rmSync(temporal, { recursive: true, force: true });
