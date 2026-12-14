// Llamadas a Gemini con reintentos. Cuando Google está saturado responde 503
// («This model is currently experiencing high demand») o 429; suele pasar en
// segundos, así que se reintenta dos veces con espera creciente antes de
// darse por vencido. Otros errores (400, 401, 404) no se reintentan: no se
// arreglan solos.
const REINTENTABLES = new Set([429, 500, 502, 503, 504]);
const ESPERAS_MS = [2000, 5000];

export async function fetchGemini(url: string, init: RequestInit): Promise<Response> {
  let ultimo: Response | null = null;
  for (let intento = 0; intento <= ESPERAS_MS.length; intento++) {
    if (intento > 0) await new Promise((r) => setTimeout(r, ESPERAS_MS[intento - 1]));
    try {
      const res = await fetch(url, init);
      if (!REINTENTABLES.has(res.status)) return res;
      ultimo = res;
      if (intento < ESPERAS_MS.length) await res.body?.cancel();
    } catch (e) {
      // Error de red: también puede ser pasajero.
      if (intento === ESPERAS_MS.length) throw e;
    }
  }
  return ultimo!;
}

// ¿El error que se guardó es una saturación de Google? Para avisar «probá de
// nuevo en unos minutos» en lugar de un «no respondió» genérico.
export function esSaturacion(error: unknown): boolean {
  return /Gemini (429|500|502|503|504)\b/.test(String(error));
}
