export const seccion = "rounded-3xl border border-borde bg-white p-5 sm:p-6 grid gap-4";
export const titulo = "m-0 font-serif font-normal text-[22px] leading-tight text-tinta";
export const campo = "min-h-11 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[15px] text-tinta";
export const area = "w-full rounded-xl border-[1.5px] border-borde-campo bg-white px-3 py-2 font-sans text-[15px] leading-relaxed text-tinta";
export const rotulo = "grid gap-1 text-[14px] font-semibold text-tinta";
export const enlace = "min-h-9 border-0 bg-transparent p-0 font-sans text-[14px] font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
export const fecha = (iso: string) => (iso.length > 10 ? new Date(iso) : new Date(`${iso}T12:00:00`)).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric" }).replace(".", "");
export type Aviso = (m: string, error?: boolean) => void;
