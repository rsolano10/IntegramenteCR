// Copia el motor de MediaPipe (wasm) del paquete a public/movimiento/mediapipe/
// antes de compilar o de levantar el servidor: la app lo sirve desde su propio
// origen (nada de CDN en tiempo de uso). La carpeta destino no va a git.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const origen = join(raiz, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const destino = join(raiz, "public", "movimiento", "mediapipe");
mkdirSync(destino, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  const de = join(origen, f);
  if (!existsSync(de)) {
    console.error(`Falta ${de}: corré npm install.`);
    process.exit(1);
  }
  copyFileSync(de, join(destino, f));
}
