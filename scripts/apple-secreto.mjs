// Renueva la firma de «Continuar con Apple» en la web (vence cada 6 meses;
// Apple no permite más). Firma con la clave .p8 y la carga en Supabase.
//
//   SUPABASE_ACCESS_TOKEN=… node scripts/apple-secreto.mjs docs/auth/AuthKey_XNQB84XR42.p8
//
// Sin SUPABASE_ACCESS_TOKEN solo la imprime, para pegarla en Supabase →
// Authentication → Providers → Apple → Secret Key.
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const PROYECTO = "vamjqcmklwrkjcgzwsnm";
const EQUIPO = "49ZS3YHPTR";
const SERVICES_ID = "com.integramentecr.app.web";
const IDS = `${SERVICES_ID},com.integramentecr.app`;

const p8 = process.argv[2];
if (!p8) {
  console.error("Falta la ruta de la clave .p8 (AuthKey_XXXX.p8).");
  process.exit(1);
}
const kid = basename(p8).match(/AuthKey_(\w+)\.p8/)?.[1] ?? process.argv[3];
if (!kid) {
  console.error("No se pudo leer el Key ID del nombre del archivo: pasalo como segundo argumento.");
  process.exit(1);
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const ahora = Math.floor(Date.now() / 1000);
const vence = ahora + 180 * 86400 - 3600;
const datos = `${b64({ alg: "ES256", kid })}.${b64({ iss: EQUIPO, iat: ahora, exp: vence, aud: "https://appleid.apple.com", sub: SERVICES_ID })}`;
const firma = sign("sha256", Buffer.from(datos), { key: createPrivateKey(readFileSync(p8)), dsaEncoding: "ieee-p1363" }).toString("base64url");
const secreto = `${datos}.${firma}`;
const venceTexto = new Date(vence * 1000).toISOString().slice(0, 10);

const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token) {
  console.log(secreto);
  console.error(`\nVence el ${venceTexto}. Pegala en Supabase → Authentication → Providers → Apple → Secret Key.`);
  process.exit(0);
}
const r = await fetch(`https://api.supabase.com/v1/projects/${PROYECTO}/config/auth`, {
  method: "PATCH",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ external_apple_enabled: true, external_apple_client_id: IDS, external_apple_secret: secreto }),
});
if (!r.ok) {
  console.error(`Supabase respondió ${r.status}: ${await r.text()}`);
  process.exit(1);
}
console.log(`Listo: firma de Apple renovada. La próxima vence el ${venceTexto}.`);
