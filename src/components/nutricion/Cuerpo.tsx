import { useState, type ReactNode } from "react";
import { cambio, conUnidad, fraseCambio, metrica, nivelEnRango, type Cambio, type MetaPeso } from "../../lib/composicion";
import { aFecha } from "../../lib/menuNutricion";
import type { Composicion } from "../../lib/useNutricionArea";
import { LineaMetrica, type Punto } from "./LineaMetrica";
import { CONTORNO, GRASA, MUSCULO, type Zona } from "./trazosCuerpo";

// «Cómo va el cuerpo», como en el informe de la máquina: la figura con los
// kilos de músculo o de grasa en cada zona, y debajo los valores con su barra
// Bajo · Estándar · Alto (el rango es el del informe). Tocar una zona o un
// valor muestra cómo cambió. Menos del margen de la máquina es «se mantiene».

const fecha = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" });
type Capa = "musculo" | "grasa";
const CAPAS: Record<Capa, { titulo: string; color: string; suave: string; trazos: Record<Zona, string> }> = {
  musculo: { titulo: "Músculo", color: "#3f7f88", suave: "#8fb9bf", trazos: MUSCULO },
  grasa: { titulo: "Grasa", color: "#d9732e", suave: "#efb083", trazos: GRASA },
};
// Dónde va cada etiqueta (alto, en %) y adónde llega su línea en la figura
// (en unidades del dibujo del cuerpo).
const ZONAS: { id: Zona; label: string; lado: "izq" | "der"; alto: number; punto: Record<Capa, [number, number]> }[] = [
  { id: "brazo_izq", label: "Brazo izquierdo", lado: "izq", alto: 14, punto: { musculo: [55, 128], grasa: [52, 116] } },
  { id: "brazo_der", label: "Brazo derecho", lado: "der", alto: 14, punto: { musculo: [145, 128], grasa: [148, 116] } },
  { id: "torso", label: "Torso", lado: "izq", alto: 42, punto: { musculo: [88, 138], grasa: [80, 154] } },
  { id: "pierna_izq", label: "Pierna izquierda", lado: "izq", alto: 68, punto: { musculo: [69, 262], grasa: [66, 258] } },
  { id: "pierna_der", label: "Pierna derecha", lado: "der", alto: 68, punto: { musculo: [131, 262], grasa: [134, 258] } },
];
const NOMBRE: Record<string, string> = { esqueletica_kg: "Músculo", peso: "Peso", grasa_pct: "Grasa", agua_kg: "Agua del cuerpo", proteica_kg: "Proteína", osea_kg: "Hueso" };
const EXPLICA: Record<string, string> = {
  esqueletica_kg: "El músculo da fuerza para caminar, levantarse y no caerse. Es lo que más queremos cuidar.",
  peso: "El peso solo no lo dice todo: por eso lo miramos junto con el músculo.",
  grasa_pct: "La parte del cuerpo que es grasa. Una cantidad es necesaria.",
  agua_kg: "Cambia de un día a otro, según lo que se tomó y se comió.",
  proteica_kg: "Es parte del músculo y de los órganos. La comida con proteína ayuda a cuidarla.",
  osea_kg: "El peso de los huesos. Cambia muy despacio.",
};
const ICONO = { subio: "↑", bajo: "↓", igual: "=" };

export function Cuerpo({ comps, participante, meta }: { comps: Composicion[]; participante: boolean; meta: MetaPeso | null }) {
  const [desde, setDesde] = useState<"anterior" | "inicio">("anterior");
  const [capa, setCapa] = useState<Capa>("musculo");
  const [ultima] = comps;
  const base = comps.length > 1 ? (desde === "anterior" ? comps[1] : comps[comps.length - 1]) : null;
  const claves = (participante ? ["esqueletica_kg", "peso"] : ["peso", "esqueletica_kg", "grasa_pct", "agua_kg", "proteica_kg", "osea_kg"]).filter((c) => ultima.valores[c] != null);
  const capas = (participante ? (["musculo"] as Capa[]) : (["musculo", "grasa"] as Capa[])).filter((c) => ZONAS.some((z) => ultima.valores[`${c}_${z.id}`] != null));
  const vista = capas.includes(capa) ? capa : capas[0];
  if (!claves.length && !capas.length) return null;
  return (
    <section aria-labelledby="cuerpo" className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <h2 id="cuerpo" className="m-0 font-serif text-seccion font-normal leading-tight text-tinta">Cómo va el cuerpo</h2>
        <p className="m-0 mt-0.5 text-base leading-relaxed text-tinta-suave">
          Medición del {fecha(ultima.fecha)}
          {base ? `, comparada con la del ${fecha(base.fecha)}` : ". Es la primera: el punto de partida"}.
        </p>
      </div>

      <div className="overflow-hidden rounded-caja bg-white ring-1 ring-borde">
        {capas.length > 0 && (
          <div className="px-3 pb-4 pt-4 sm:px-6">
            {capas.length > 1 && (
              <Pastillas className="mb-3 lg:hidden" label="Qué mirar en la figura" valor={vista} opciones={capas.map((c) => [c, CAPAS[c].titulo] as const)} onElegir={setCapa} />
            )}
            <div className={capas.length > 1 ? "lg:grid lg:grid-cols-2 lg:gap-8" : ""}>
              {capas.map((c) => (
                <div key={c} className={c === vista ? "" : "hidden lg:block"}>
                  <Figura capa={c} ultima={ultima} base={base} titulo={capas.length > 1 ? "escritorio" : "siempre"} />
                </div>
              ))}
            </div>
          </div>
        )}
        {claves.length > 0 && (
          <ul aria-label="Los valores de la medición" className="m-0 list-none divide-y divide-borde border-t border-borde p-0">
            {claves.map((k) => (
              <Valor key={k} clave={k} comps={comps} base={base} meta={meta} />
            ))}
          </ul>
        )}
      </div>

      {comps.length > 2 && <Pastillas label="Comparar" valor={desde} opciones={[["anterior", "Con la anterior"], ["inicio", "Con la primera"]] as const} onElegir={setDesde} />}
      {ultima.nota_familia && <blockquote className="m-0 border-0 border-l-4 border-solid border-mostaza-vital pl-4 font-serif text-tarjeta leading-snug text-tinta">«{ultima.nota_familia}»</blockquote>}
      <p className="m-0 text-base leading-relaxed text-tinta-suave">
        «Bajo», «Estándar» y «Alto» son los rangos de la máquina. Qué significan para cada persona lo dice la nutricionista.
        {base && " Un cambio chico entre dos mediciones es normal."}
      </p>
    </section>
  );
}

function Pastillas<T extends string>({ label, valor, opciones, onElegir, className = "" }: { label: string; valor: T; opciones: readonly (readonly [T, ReactNode])[]; onElegir: (x: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`grid grid-cols-2 gap-1 rounded-full bg-campo p-1 ring-1 ring-borde ${className}`}>
      {opciones.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={valor === k} onClick={() => onElegir(k)} className={`min-h-11 rounded-full border-0 px-2 font-sans text-base font-semibold cursor-pointer ${valor === k ? "bg-verde-profundo text-white" : "bg-transparent text-tinta"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

// ─── La figura ───
const V = { x: 16, y: 4, w: 168, h: 432 };
function Figura({ capa, ultima, base, titulo }: { capa: Capa; ultima: Composicion; base: Composicion | null; titulo: "escritorio" | "siempre" }) {
  const [zona, setZona] = useState<Zona | null>(null);
  const c = CAPAS[capa];
  const de = (z: Zona) => ultima.valores[`${capa}_${z}`];
  const hay = ZONAS.filter((z) => de(z.id) != null);
  const activa = hay.find((z) => z.id === zona) ?? null;
  const antes = activa && base?.valores[`${capa}_${activa.id}`];
  return (
    <div>
      <h3 className={`m-0 mb-2 text-center font-sans text-lectura font-bold text-tinta ${titulo === "escritorio" ? "sr-only lg:not-sr-only" : ""}`}>{c.titulo} en cada zona</h3>
      {/* Un cuadro de 350 × 400: la figura al centro (156 de ancho) y las etiquetas a los lados. */}
      <div className="relative mx-auto aspect-[350/400] w-full max-w-[430px]">
        <svg viewBox="0 0 350 400" aria-hidden="true" className="absolute inset-0 h-full w-full">
          <g transform={`translate(97.4 0) scale(${400 / V.h}) translate(${-V.x} ${-V.y})`}>
            <g fill="#fdf9ee" stroke="#9a8963" strokeWidth="1.6">
              <path d={CONTORNO} />
              <ellipse cx="100" cy="32" rx="17" ry="22" />
            </g>
            {hay.map((z) => (
              <g key={z.id}>
                {capa === "grasa" && z.id === "torso" && <circle cx="100" cy="154" r="37" fill={c.suave} opacity="0.35" />}
                <path d={c.trazos[z.id]} fill={activa && activa.id !== z.id ? c.suave : c.color} onClick={() => setZona(z.id === zona ? null : z.id)} className="cursor-pointer" />
              </g>
            ))}
          </g>
          {hay.map((z) => {
            const k = 400 / V.h;
            const [px, py] = z.punto[capa];
            const x = 97.4 + (px - V.x) * k;
            const y = (py - V.y) * k;
            const borde = z.lado === "izq" ? 100 : 250;
            const y0 = z.alto * 4 + 5;
            const codo = z.lado === "izq" ? Math.min(borde + 6, x) : Math.max(borde - 6, x);
            return (
              <g key={z.id} fill="none" stroke="#6b5726" strokeWidth="1.2">
                <path d={`M${z.lado === "izq" ? 4 : 346} ${y0}H${codo}L${x} ${y}`} />
                <circle cx={x} cy={y} r="3.6" fill="#fff" />
              </g>
            );
          })}
        </svg>
        {hay.map((z) => (
          <button
            key={z.id}
            type="button"
            aria-pressed={zona === z.id}
            onClick={() => setZona(z.id === zona ? null : z.id)}
            className={`absolute w-[30%] rounded-campo border-0 px-1 pb-1.5 pt-2 font-sans text-tinta cursor-pointer ${z.lado === "izq" ? "left-0 text-left" : "right-0 text-right"} ${zona === z.id ? "bg-seccion-fria" : "bg-transparent hover:bg-campo"}`}
            style={{ top: `${z.alto + 1.6}%` }}
          >
            <span className="block text-base font-semibold leading-tight max-[374px]:text-nota">{z.label}</span>
            <span className="mt-0.5 block whitespace-nowrap font-serif text-seccion leading-none max-[374px]:text-tarjeta">{conUnidad(`${capa}_${z.id}`, de(z.id))}</span>
          </button>
        ))}
      </div>
      <p role="status" className="m-0 mt-1 min-h-[3em] px-2 text-center text-base leading-snug text-tinta">
        {activa ? (
          <>
            <strong>{activa.label}:</strong> {conUnidad(`${capa}_${activa.id}`, de(activa.id))} de {capa === "musculo" ? "músculo" : "grasa"}.{antes != null && ` En la medición del ${fecha(base!.fecha)} fueron ${conUnidad(`${capa}_${activa.id}`, antes)}.`}
          </>
        ) : (
          <span className="text-tinta-suave">Tocá una zona para verla de cerca.</span>
        )}
      </p>
    </div>
  );
}

// ─── Un valor, con su barra ───
const NIVEL = { bajo: "Bajo", estandar: "Estándar", alto: "Alto" };
function Valor({ clave, comps, base, meta }: { clave: string; comps: Composicion[]; base: Composicion | null; meta: MetaPeso | null }) {
  const [ultima] = comps;
  const v = ultima.valores[clave];
  const label = NOMBRE[clave] ?? metrica(clave)!.label;
  const c: Cambio | null = base?.valores[clave] != null ? cambio(clave, base.valores[clave], v, meta) : null;
  // El informe trae el rango de la grasa en kilos: si no vino el del
  // porcentaje, la barra se ubica con los kilos.
  const deRango = clave === "grasa_pct" && !ultima.rangos?.grasa_pct && ultima.valores.grasa_kg != null ? "grasa_kg" : clave;
  const n = nivelEnRango(ultima.valores[deRango], ultima.rangos?.[deRango]);
  const puntos: Punto[] = comps.filter((x) => x.valores[clave] != null).map((x) => ({ fecha: x.fecha, valor: x.valores[clave] })).reverse();
  return (
    <li>
      <details className="group/v">
        <summary className="grid cursor-pointer list-none gap-2 px-4 py-3.5 hover:bg-campo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo sm:px-6 [&::-webkit-details-marker]:hidden">
          <span className="flex items-baseline gap-2.5">
            <span className="flex-1 text-lectura font-semibold text-tinta">{label}</span>
            {c && (
              <span className="text-base font-semibold text-tinta-suave">
                <span aria-hidden="true">{ICONO[c.direccion]}</span>
                <span className="sr-only">{c.direccion === "igual" ? "se mantiene" : c.direccion === "subio" ? "subió" : "bajó"}</span>
              </span>
            )}
            <span className="font-serif text-seccion leading-none text-tinta">{conUnidad(clave, v)}</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 self-center text-tinta-suave transition-transform group-open/v:rotate-180 motion-reduce:transition-none">
              <path d="M5 9l7 7 7-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          {n && (
            <span className="block">
              <span aria-hidden="true" className="relative grid h-3 grid-cols-3 gap-[3px]">
                {(["bajo", "estandar", "alto"] as const).map((k, i) => (
                  <span key={k} className={`${i === 0 ? "rounded-l-full" : i === 2 ? "rounded-r-full" : ""} ${k === "estandar" ? "bg-[#a9c49f]" : "bg-[#f0dcb0]"}`} />
                ))}
                <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-tinta shadow-suave" style={{ left: `${n.lugar}%` }} />
              </span>
              <span className="mt-1.5 grid grid-cols-3 text-center text-base leading-tight">
                {(["bajo", "estandar", "alto"] as const).map((k) => (
                  <span key={k} aria-hidden={k !== n.nivel || undefined} className={k === n.nivel ? "font-bold text-tinta" : "text-tinta-suave"}>{NIVEL[k]}</span>
                ))}
              </span>
            </span>
          )}
        </summary>
        <div className="grid gap-3 px-4 pb-5 sm:px-6">
          {c && <p className="m-0 text-lectura font-semibold leading-snug text-tinta">{fraseCambio(c)}</p>}
          <p className="m-0 text-lectura leading-relaxed text-tinta-suave">{EXPLICA[clave]}</p>
          {puntos.length > 1 && (
            <>
              <LineaMetrica clave={clave} label={label} puntos={puntos} />
              <table className="w-full border-collapse text-base text-tinta">
                <caption className="sr-only">{label} en cada medición</caption>
                <tbody>
                  {[...puntos].reverse().map((p, i) => (
                    <tr key={i} className="border-t border-borde">
                      <th scope="row" className="py-2 text-left font-normal">{fecha(p.fecha)}</th>
                      <td className="py-2 text-right font-semibold">{conUnidad(clave, p.valor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </details>
    </li>
  );
}
