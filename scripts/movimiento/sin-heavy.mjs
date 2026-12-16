// La app instalable no lleva el modelo heavy (30 MB): solo se usa en el
// consultorio con una compu de escritorio, desde la web. Se borra de dist/
// después de compilar y antes de `cap sync`.
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
rmSync(join(raiz, "dist", "movimiento", "modelos", "pose_landmarker_heavy.task"), { force: true });
