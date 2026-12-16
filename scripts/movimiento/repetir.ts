// Repite una sesión grabada de Simón dice (solo puntos del cuerpo, nunca
// video) con los umbrales de ahora, y la compara con lo que pasó.
//
// Uso (desde la raíz del repo):
//   npx tsx scripts/movimiento/repetir.ts <grabacion.json.gz> [--sin-angulos] [--observado observado.json]
//
// La grabación se descarga desde la ficha del paciente (pestaña Movimiento,
// «Descargar puntos» en la sesión). `observado.json` es opcional: la lista
// [{ "ronda": 3, "observado": "levantó el izquierdo" }] que anotó el equipo
// con la capa de depuración (telemetria.observado de la sesión).
//
// Para ajustar: cambiá UMBRALES, SALIDA o ANGULOS en
// src/lib/movimiento/simon/reglas.ts y volvé a correr. La meta del POC (P3)
// es que la app coincida con lo observado en el 90 % de las rondas o más.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { repetirGrabacion, type Grabacion } from "../../src/lib/movimiento/grabacion";

const args = process.argv.slice(2);
const archivo = args.find((a) => !a.startsWith("--"));
if (!archivo) {
  console.error("Uso: npx tsx scripts/movimiento/repetir.ts <grabacion.json.gz> [--sin-angulos] [--observado observado.json]");
  process.exit(1);
}
const crudo = readFileSync(archivo);
const texto = crudo[0] === 0x1f && crudo[1] === 0x8b ? gunzipSync(crudo).toString("utf8") : crudo.toString("utf8");
const g = JSON.parse(texto) as Grabacion;
const iObs = args.indexOf("--observado");
const observado = new Map<number, string>(iObs >= 0 ? (JSON.parse(readFileSync(args[iObs + 1], "utf8")) as { ronda: number; observado: string }[]).map((o) => [o.ronda, o.observado]) : []);

const usarAngulos = !args.includes("--sin-angulos");
const rondas = repetirGrabacion(g, { usarAngulos });
console.log(`Sesión del ${g.inicio} · modo ${g.modo} · modelo ${g.modelo ?? "?"} · ${g.cuadros.length} cuadros · ángulos 3D ${usarAngulos ? "sí" : "no"}`);
console.log("");
console.log(["Ronda", "Movimiento", "Simón", "En la sesión", "Ahora", "Sostener máx.", "Reacción", "Coincide", "Observado"].join("\t"));
for (const r of rondas) {
  console.log([r.ronda, r.move, r.simon ? "sí" : "trampa", r.grabado, r.ahora, r.sostenerMax.toFixed(2), r.reaccion ?? "-", r.coincide ? "sí" : "NO", observado.get(r.ronda) ?? ""].join("\t"));
}
const coinciden = rondas.filter((r) => r.coincide).length;
console.log("");
console.log(`Coinciden con la sesión: ${coinciden} de ${rondas.length} (${rondas.length ? Math.round((coinciden / rondas.length) * 100) : 0} %).`);
if (!usarAngulos || g.cuadros.some((c) => c.m)) {
  const otra = repetirGrabacion(g, { usarAngulos: !usarAngulos });
  const cambian = otra.filter((r, i) => r.ahora !== rondas[i]?.ahora);
  console.log(`Con ángulos 3D ${usarAngulos ? "apagados" : "prendidos"} cambian ${cambian.length} rondas: ${cambian.map((r) => r.ronda).join(", ") || "ninguna"}.`);
}
