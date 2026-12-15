import { LEMA_PARTE, NOMBRE_PARTE, PARTES, type Momento, type Parte } from "../../lib/sesiones";
import type { EntradaMapa } from "../../lib/sesiones/partes";
import { DibujoMomento } from "./Momentos";
import { COLOR_PARTE, MOMENTO } from "../../lib/sesiones/estilosPartes";
export { COLOR_PARTE } from "../../lib/sesiones/estilosPartes";

// Las tres partes de una actividad en pantalla: la barra de arriba, la fila
// que dice en qué parte y en qué momento están, el mapa (tablero y portada)
// y el umbral entre «antes» y «durante».

const NUMERO: Record<Parte, number> = { antes: 1, durante: 2, despues: 3 };

// La barra: tres tramos, uno por parte. El de la parte actual se va llenando.
export function BarraPartes({ parte, n, de }: { parte: Parte; n: number; de: number }) {
  const actual = NUMERO[parte];
  return (
    <div className="flex-1 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={actual} aria-valuetext={`Parte ${actual} de 3, ${NOMBRE_PARTE[parte]}: pantalla ${n} de ${de}`}>
      {PARTES.map((p) => {
        const k = NUMERO[p];
        const lleno = k < actual ? 1 : k === actual ? Math.max(0.12, n / de) : 0;
        return (
          <span key={p} className="relative flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-borde)" }}>
            <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300" style={{ width: `${lleno * 100}%`, background: COLOR_PARTE[p].fuerte }} />
          </span>
        );
      })}
    </div>
  );
}

// Arriba de cada pantalla: «Parte 2 · Durante» y, si hay, dónde va el teléfono.
export function FilaParte({ parte, momento, propia = false, large = false }: { parte: Parte; momento?: Momento; propia?: boolean; large?: boolean }) {
  const c = COLOR_PARTE[parte];
  return (
    <p className={`m-0 mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-semibold ${large ? "text-[17px]" : "text-[15px]"}`}>
      <span className="inline-flex items-center gap-2 rounded-full pl-1 pr-3.5 py-1" style={{ background: c.suave, color: c.tinta }}>
        <span className="w-7 h-7 rounded-full bg-white/80 inline-flex items-center justify-center font-bold" aria-hidden="true">
          {NUMERO[parte]}
        </span>
        <span className="sr-only">Parte {NUMERO[parte]} de 3, </span>
        {NOMBRE_PARTE[parte]}
      </span>
      {momento && (
        <span className="inline-flex items-center gap-1.5 text-tinta-suave">
          <DibujoMomento m={momento} className="w-5 h-5" />
          {propia ? MOMENTO[momento].propia : MOMENTO[momento].etiqueta}
        </span>
      )}
    </p>
  );
}

// El mapa: las tres partes con lo que pasa en cada una y dónde va el teléfono.
export function MapaPartes({ mapa, propia = false, large = false, titulo = "Así va a ser", hecha }: { mapa: EntradaMapa[]; propia?: boolean; large?: boolean; titulo?: string; hecha?: Parte }) {
  return (
    <section className="w-full rounded-[22px] bg-white border border-borde px-4 pt-4 pb-3 text-left">
      <h2 className={`m-0 mb-3 tracking-[0.12em] uppercase font-semibold text-tinta-tenue ${large ? "text-[15px]" : "text-[14px]"}`}>{titulo}</h2>
      <ol className="m-0 p-0 list-none grid gap-3">
        {mapa.map((x) => {
          const c = COLOR_PARTE[x.parte];
          const m = MOMENTO[x.momento];
          const pasada = hecha && NUMERO[x.parte] < NUMERO[hecha];
          return (
            <li key={x.parte} className={`flex items-start gap-3 ${pasada ? "opacity-100" : ""}`}>
              <span className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center font-serif ${large ? "text-[24px]" : "text-[22px]"}`} style={{ background: c.suave, color: c.tinta }} aria-hidden="true">
                {pasada ? "✓" : NUMERO[x.parte]}
              </span>
              <span className="min-w-0 pt-0.5">
                <span className={`flex flex-wrap items-center gap-x-2 font-semibold ${large ? "text-[16px]" : "text-[14px]"}`} style={{ color: c.tinta }}>
                  {NOMBRE_PARTE[x.parte]}
                  <span className="font-normal text-tinta-tenue">· {LEMA_PARTE[x.parte]}</span>
                  <span className="inline-flex items-center gap-1 font-normal text-tinta-suave">
                    <DibujoMomento m={x.momento} className="w-4 h-4" />
                    {propia ? m.propia : m.etiqueta}
                  </span>
                </span>
                <span className={`block leading-snug text-tinta ${large ? "text-[19px]" : "text-[16px]"}`}>{x.texto}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
