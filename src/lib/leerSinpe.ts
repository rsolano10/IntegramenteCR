// Lee el mensaje del banco de un SINPE Móvil y saca monto, comprobante, fecha
// y quién pagó. Se lee en el navegador: el mensaje no se guarda ni se manda.
export interface Sinpe {
  monto: number | null;
  referencia: string | null;
  fecha: string | null; // AAAA-MM-DD
  de: string | null;
}

// «25,000.00», «25.000,00», «25 000» o «25000» → 25000 colones.
function aColones(x: string): number | null {
  const s = x.replace(/\s/g, "").replace(/[.,](\d{2})$/, "");
  const n = Number(s.replace(/[.,]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function leerSinpe(texto: string): Sinpe {
  const t = texto.replace(/\s+/g, " ").trim();
  const NUM = "(\\d{1,3}(?:[.,\\s]\\d{3})+(?:[.,]\\d{2})?|\\d+(?:[.,]\\d{2})?)";
  const monto = new RegExp(`(?:₡|¢|CRC)\\s*${NUM}`, "i").exec(t)?.[1] ?? new RegExp(`${NUM}\\s*(?:colones|CRC)`, "i").exec(t)?.[1] ?? new RegExp(`monto:?\\s*${NUM}`, "i").exec(t)?.[1];
  const referencia = /(?:comprobante|referencia|documento|ref)\.?\s*(?:n[uú]mero|no|n[°º])?\.?\s*:?\s*#?\s*(\d{6,30})/i.exec(t)?.[1] ?? /\b(\d{20,30})\b/.exec(t)?.[1] ?? null;
  const f = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/.exec(t);
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(t);
  const valida = (a: string, m: string, d: string) => (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31 ? `${a}-${m.padStart(2, "0")}-${d.padStart(2, "0")}` : null);
  const de = /\bde\s+([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ ]{3,60}?)(?=\s+(?:por|al|a su|el|con|mediante)\b|[.,;:]|$)/.exec(t)?.[1]?.trim() ?? null;
  return { monto: monto ? aColones(monto) : null, referencia, fecha: iso ? valida(iso[1], iso[2], iso[3]) : f ? valida(f[3], f[2], f[1]) : null, de };
}
