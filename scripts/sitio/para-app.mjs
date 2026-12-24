// La app instalable no lleva la portada pública: arranca con el cascarón
// vacío (si no, se vería un instante la portada al abrirla). Corre después de
// compilar y antes de `cap sync`.
import { renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "dist");
renameSync(join(dist, "cascaron.html"), join(dist, "index.html"));
for (const x of ["medicos", "legal", "404.html", "sitemap.xml", "robots.txt"]) rmSync(join(dist, x), { recursive: true, force: true });
