// Los mismos ids que la app le pone a sus avisos programados
// (src/lib/avisosPlan.ts: idDe, idActividad, idPospuesto). Con ellos el
// servidor cancela en silencio el aviso de una actividad que ya se registró
// o que la clínica quitó. Si cambian allá, cambian acá.
export function idDe(clave: string) {
  let h = 0;
  for (const c of clave) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return Math.abs(h) % 2_000_000_000;
}
export const idActividad = (patientId: string, taskId: string) => idDe(`${patientId}|${taskId}|act`);
export const idPospuesto = (patientId: string, taskId: string) => idDe(`${patientId}|${taskId}|pos`);
