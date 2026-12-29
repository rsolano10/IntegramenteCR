import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { cambio, conUnidad, metrica, nivelEnRango, numero, type Cambio, type MetaPeso } from "../../lib/composicion";
import { rutaNutricion } from "../../lib/areas";
import { aFecha } from "../../lib/menuNutricion";
import type { Composicion } from "../../lib/useNutricionArea";
import { VerInforme } from "./VerInforme";
import { CONTORNO, GRASA, MUSCULO, type Zona } from "./trazosCuerpo";

// «Cómo va el cuerpo», como en el informe de la máquina: la figura con los
// kilos de músculo o de grasa en cada zona y, debajo, los valores con su
// cambio desde la medición anterior y su barra (el rango es el del informe).
// Menos del margen de la máquina es «=». El pie abre el informe original.

const fecha = (iso: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) => aFecha(iso).toLocaleDateString("es-CR", o).replace(".", "");
type Capa = "musculo" | "grasa";
const CAPAS: Record<Capa, { titulo: string; color: string; trazos: Record<Zona, string> }> = {
  musculo: { titulo: "Músculo", color: "#3f7f88", trazos: MUSCULO },
  grasa: { titulo: "Grasa", color: "#d9732e", trazos: GRASA },
};
// Dónde va cada etiqueta (alto, en %) y adónde llega su línea en la figura
// (en unidades del dibujo del cuerpo).
const ZONAS: { id: Zona; label: string; lado: "izq" | "der"; alto: number; punto: Record<Capa, [number, number]> }[] = [
  { id: "brazo_izq", label: "Brazo izq.", lado: "izq", alto: 14, punto: { musculo: [55, 128], grasa: [52, 116] } },
  { id: "brazo_der", label: "Brazo der.", lado: "der", alto: 14, punto: { musculo: [145, 128], grasa: [148, 116] } },
  { id: "torso", label: "Torso", lado: "izq", alto: 42, punto: { musculo: [88, 138], grasa: [80, 154] } },
  { id: "pierna_izq", label: "Pierna izq.", lado: "izq", alto: 68, punto: { musculo: [69, 262], grasa: [66, 258] } },
  { id: "pierna_der", label: "Pierna der.", lado: "der", alto: 68, punto: { musculo: [131, 262], grasa: [134, 258] } },
];
const NOMBRE: Record<string, string> = { esqueletica_kg: "Músculo", peso: "Peso", grasa_pct: "Grasa", agua_kg: "Agua del cuerpo", proteica_kg: "Proteína", osea_kg: "Hueso" };
const ICONO = { subio: "↑", bajo: "↓", igual: "=" };

export function Cuerpo({ comps, participante, meta }: { comps: Composicion[]; participante: boolean; meta: MetaPeso | null }) {
  const [capa, setCapa] = useState<Capa>("musculo");
  const [todo, setTodo] = useState(false);
  const [ultima, base] = comps;
  const hay = (claves: string[]) => claves.filter((c) => ultima.valores[c] != null);
  const principales = hay(participante ? ["peso", "esqueletica_kg"] : ["peso", "esqueletica_kg", "grasa_pct"]);
  const otros = participante ? [] : hay(["agua_kg", "proteica_kg", "osea_kg"]);
  const capas = (participante ? (["musculo"] as Capa[]) : (["musculo", "grasa"] as Capa[])).filter((c) => ZONAS.some((z) => ultima.valores[`${c}_${z.id}`] != null));
  const vista = capas.includes(capa) ? capa : capas[0];
  const claves = todo ? [...principales, ...otros] : principales;
  if (!principales.length && !capas.length) return null;
  const conRango = claves.some((k) => rangoDe(k, ultima));
  return (
    <section aria-labelledby="cuerpo" className="overflow-hidden rounded-caja bg-white ring-1 ring-borde">
      <div className="flex items-baseline justify-between gap-3 px-4.5 pt-4.5 sm:px-6">
        <h2 id="cuerpo" className="m-0 font-serif text-seccion font-normal leading-tight text-tinta">Cómo va el cuerpo</h2>
        <p className="m-0 shrink-0 text-base text-tinta-suave">{fecha(ultima.fecha, { day: "numeric", month: "short" })}</p>
      </div>
      {capas.length > 0 && (
        <div className="px-4.5 pb-4 pt-3 sm:px-6">
          {capas.length > 1 && <Pastillas className="mb-3 lg:hidden" label="Qué mirar en la figura" valor={vista} opciones={capas.map((c) => [c, CAPAS[c].titulo] as const)} onElegir={setCapa} />}
          <div className={capas.length > 1 ? "lg:grid lg:grid-cols-2 lg:gap-8" : ""}>
            {capas.map((c) => (
              <div key={c} className={c === vista ? "" : "hidden lg:block"}>
                <Figura capa={c} ultima={ultima} conTitulo={capas.length > 1 ? "escritorio" : "no"} />
              </div>
            ))}
          </div>
        </div>
      )}
      <ul aria-label="Los valores" className="m-0 list-none divide-y divide-borde border-t border-borde p-0">
        {claves.map((k) => (
          <Valor key={k} clave={k} ultima={ultima} base={base ?? null} meta={meta} />
        ))}
      </ul>
      {conRango && <p className="m-0 border-t border-borde px-4.5 py-2.5 text-base leading-snug text-tinta-suave sm:px-6">Bajo, estándar y alto son los rangos de la máquina.</p>}
      {otros.length > 0 && (
        <button type="button" aria-expanded={todo} onClick={() => setTodo(!todo)} className="min-h-12 w-full cursor-pointer border-0 border-t border-solid border-borde bg-transparent font-sans text-base font-semibold text-verde-profundo hover:bg-fila-fria focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo">
          {todo ? "Ver menos" : "Ver todo"}
        </button>
      )}
      {!participante && (ultima.archivo_path || comps.length > 1) && (
        <div className="flex gap-2.5 border-t border-borde bg-fila-fria px-4.5 py-3.5 sm:px-6">
          {ultima.archivo_path && (
            <VerInforme path={ultima.archivo_path} mime={ultima.archivo_mime} fecha={fecha(ultima.fecha)} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border-0 bg-verde-profundo px-4 text-center font-sans text-base font-semibold text-white no-underline cursor-pointer hover:bg-tinta">
              Ver el informe
            </VerInforme>
          )}
          <Link to={rutaNutricion("informes", false)} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border-[1.5px] border-verde-profundo bg-white px-4 text-base font-semibold text-verde-profundo no-underline hover:bg-campo">
            Historial
          </Link>
        </div>
      )}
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
function Figura({ capa, ultima, conTitulo }: { capa: Capa; ultima: Composicion; conTitulo: "escritorio" | "no" }) {
  const c = CAPAS[capa];
  const hay = ZONAS.filter((z) => ultima.valores[`${capa}_${z.id}`] != null);
  const k = 400 / V.h;
  return (
    <div>
      <h3 className={`m-0 mb-2 text-center font-sans text-lectura font-bold text-tinta ${conTitulo === "escritorio" ? "sr-only lg:not-sr-only" : "sr-only"}`}>{c.titulo}</h3>
      {/* Un cuadro de 350 × 400: la figura al centro (156 de ancho) y las etiquetas a los lados. */}
      <div className="relative mx-auto aspect-[350/400] w-full max-w-[430px]">
        <svg viewBox="0 0 350 400" aria-hidden="true" className="absolute inset-0 h-full w-full">
          <g transform={`translate(97.4 0) scale(${k}) translate(${-V.x} ${-V.y})`}>
            <g fill="#fdf9ee" stroke="#9a8963" strokeWidth="1.6">
              <path d={CONTORNO} />
              <ellipse cx="100" cy="32" rx="17" ry="22" />
            </g>
            {hay.map((z) => (
              <path key={z.id} d={c.trazos[z.id]} fill={c.color} />
            ))}
          </g>
          {hay.map((z) => {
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
        <dl className="m-0">
          {hay.map((z) => (
            <div key={z.id} className={`absolute pt-1.5 text-tinta ${z.lado === "izq" ? "left-0 text-left" : "right-0 text-right"}`} style={{ top: `${z.alto + 1.2}%` }}>
              <dt className="whitespace-nowrap text-base font-medium leading-tight">{z.label}</dt>
              <dd className="m-0 whitespace-nowrap font-serif text-seccion leading-none max-[374px]:text-tarjeta">{conUnidad(`${capa}_${z.id}`, ultima.valores[`${capa}_${z.id}`])}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

// ─── Un valor: cuánto cambió, cuánto es y su barra ───
const NIVEL = { bajo: "Bajo", estandar: "Estándar", alto: "Alto" };
// El informe trae el rango de la grasa en kilos: si no vino el del
// porcentaje, la barra se ubica con los kilos.
function rangoDe(clave: string, c: Composicion) {
  const k = clave === "grasa_pct" && !c.rangos?.grasa_pct && c.valores.grasa_kg != null ? "grasa_kg" : clave;
  return nivelEnRango(c.valores[k], c.rangos?.[k]);
}
function Valor({ clave, ultima, base, meta }: { clave: string; ultima: Composicion; base: Composicion | null; meta: MetaPeso | null }) {
  const v = ultima.valores[clave];
  const c: Cambio | null = base?.valores[clave] != null ? cambio(clave, base.valores[clave], v, meta) : null;
  const n = rangoDe(clave, ultima);
  const cuanto = c && c.direccion !== "igual" ? numero(Math.abs(c.dif), 1) : "";
  return (
    <li className="grid gap-2 px-4.5 py-3 sm:px-6">
      <p className="m-0 flex items-baseline gap-2.5">
        <span className="flex-1 text-lectura font-medium text-tinta">{NOMBRE[clave] ?? metrica(clave)!.label}</span>
        {c && (
          <span className="text-base text-tinta-suave">
            <span aria-hidden="true">{ICONO[c.direccion]}{cuanto}</span>
            <span className="sr-only">{c.direccion === "igual" ? "se mantiene" : `${c.direccion === "subio" ? "subió" : "bajó"} ${cuanto}`} desde el {fecha(base!.fecha)}:</span>
          </span>
        )}
        <span className="whitespace-nowrap font-serif text-seccion leading-none text-tinta">{conUnidad(clave, v)}</span>
      </p>
      {n && (
        <p className="m-0 flex items-center gap-3">
          <span aria-hidden="true" className="relative grid h-2.5 flex-1 grid-cols-3 gap-[3px]">
            {(["bajo", "estandar", "alto"] as const).map((k, i) => (
              <span key={k} className={`${i === 0 ? "rounded-l-full" : i === 2 ? "rounded-r-full" : ""} ${k === "estandar" ? "bg-[#a9c49f]" : "bg-[#f0dcb0]"}`} />
            ))}
            <span className="absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-tinta shadow-suave" style={{ left: `${n.lugar}%` }} />
          </span>
          <span className="w-18 shrink-0 text-right text-base font-medium text-tinta">{NIVEL[n.nivel]}</span>
        </p>
      )}
      {c?.lectura === "atencion" && <p className="m-0 text-base leading-snug text-tinta-suave">Conversalo con tu nutricionista.</p>}
    </li>
  );
}
