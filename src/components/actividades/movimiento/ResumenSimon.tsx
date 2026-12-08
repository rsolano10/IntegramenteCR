import type { SimonRoundInfo } from "../../../lib/movimiento/simon/juego";
import { describirError, LEYENDA, resumenSimon, type Grupo } from "../../../lib/movimiento/simon/resumen";

// Resumen de una sesión de consultorio (port de SimonErrorCard). Solo para
// roles clínicos: conteos por tipo de resultado, confusiones de lado, aciertos
// por tipo de movimiento y por nivel, cada error en palabras, una lectura
// clínica orientativa y cuánto confiar en los números (seguimiento).

// `detalleAbierto`: en el historial de la ficha ya se abrió la sesión, así que el detalle va abierto.
export function ResumenSimon({ rondas, seguimiento, puntos, detalleAbierto = false }: { rondas: SimonRoundInfo[]; seguimiento?: { valido: number | null; pausas: number }; puntos?: number | null; detalleAbierto?: boolean }) {
  const r = resumenSimon(rondas, seguimiento);
  if (!rondas.length) return <p className="m-0 text-[15px] text-tinta-tenue">La sesión terminó antes de la primera ronda.</p>;
  const aciertos = rondas.filter((x) => ["ok", "fixed", "avoided"].includes(x.outcome)).length;
  return (
    <div className="grid gap-5 text-tinta">
      <div className="grid gap-1 rounded-2xl bg-fondo-papel px-5 py-4">
        <p className="m-0 text-[32px] font-bold leading-none tabular-nums text-verde-profundo">
          {aciertos} <span className="text-[20px] font-semibold text-tinta">de {r.total - r.skipped} rondas bien</span>
        </p>
        <p className="m-0 text-[16px] leading-snug text-tinta-suave">{r.lectura[0]}</p>
        <p className="m-0 flex flex-wrap gap-x-4 text-[15px] text-tinta-suave">
          {r.skipped > 0 && <span>{r.skipped} omitidas</span>}
          {typeof puntos === "number" && (
            <span>
              <strong className="tabular-nums text-tinta">{puntos}</strong> puntos
            </span>
          )}
        </p>
      </div>

      <details className="group grid gap-4" open={detalleAbierto}>
        <summary className="min-h-11 cursor-pointer list-none text-[15px] font-semibold text-verde-profundo underline-offset-4 hover:underline">Ver el detalle clínico</summary>
        <div className="mt-3 grid gap-5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            <Ficha titulo="Lado confundido" valor={r.sideErrors} nota={r.corrected ? `+${r.corrected} corregidos a tiempo` : null} />
            <Ficha titulo="Cayó en trampas" valor={r.caught} nota={r.traps ? `de ${r.traps} trampas` : null} />
            <Ficha titulo="Sin tiempo" valor={r.timeouts} nota={r.almost ? `+${r.almost} sin sostener` : null} />
            <Ficha titulo="Parte equivocada" valor={r.partErrors} nota={r.partCorrected ? `+${r.partCorrected} corregidas a tiempo` : null} />
            <Ficha titulo="Otro movimiento" valor={r.wrongMove} nota={null} />
          </div>

          {r.sideErrors + r.corrected > 0 && (
            <p className="m-0 text-[15px] text-tinta-suave">
              Confusiones de lado: al pedir la derecha {r.ladoPedido.right} · al pedir la izquierda {r.ladoPedido.left}
            </p>
          )}

          {r.porFamilia.length > 0 && <Grupos titulo="Aciertos por tipo de movimiento" grupos={r.porFamilia} />}
          {r.porNivel.length > 1 && <Grupos titulo="Por nivel" grupos={r.porNivel} />}

          {r.errores.length > 0 && (
            <section className="grid gap-1.5">
              <h4 className="m-0 text-[13px] font-semibold uppercase tracking-[0.14em] text-tinta-tenue">Cada error</h4>
              <ul className="m-0 grid list-none gap-1.5 p-0">
                {r.errores.map((x) => (
                  <li key={x.round} className="flex items-baseline gap-3 text-[15px]">
                    <span className="w-9 shrink-0 text-[13px] text-tinta-tenue tabular-nums">R{x.round}</span>
                    <span className="flex-1">{describirError(x)}</span>
                    <span className="text-[13px] text-tinta-tenue">N{x.level}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="grid gap-1.5">
            <h4 className="m-0 text-[13px] font-semibold uppercase tracking-[0.14em] text-tinta-tenue">Lectura clínica</h4>
            <ul className="m-0 grid gap-1.5 pl-5 text-[15px] leading-relaxed">
              {r.lectura.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            {seguimiento && (
              <p className="m-0 text-[14px] text-tinta-suave">
                Seguimiento válido: {seguimiento.valido === null ? "sin dato" : `${Math.round(seguimiento.valido * 100)} %`} · pausas por seguimiento: {seguimiento.pausas}
              </p>
            )}
            <p className="m-0 text-[13px] text-tinta-tenue">{LEYENDA}</p>
          </section>
        </div>
      </details>
    </div>
  );
}

function Ficha({ titulo, valor, nota }: { titulo: string; valor: number; nota: string | null }) {
  return (
    <div className={`rounded-xl px-3 py-2.5 ${valor > 0 ? "bg-mostaza-vital/40" : "bg-fondo-papel"}`}>
      <p className={`m-0 text-[26px] font-bold leading-none tabular-nums ${valor > 0 ? "text-tinta" : "text-verde-profundo"}`}>
        <span aria-hidden="true" className="mr-1 text-[18px]">{valor > 0 ? "▲" : "✓"}</span>
        {valor}
      </p>
      <p className="m-0 mt-1 text-[13px] font-semibold">{titulo}</p>
      {nota && <p className="m-0 text-[12px] text-tinta-tenue">{nota}</p>}
    </div>
  );
}

function Grupos({ titulo, grupos }: { titulo: string; grupos: Grupo[] }) {
  return (
    <section className="grid gap-1.5">
      <h4 className="m-0 text-[13px] font-semibold uppercase tracking-[0.14em] text-tinta-tenue">{titulo}</h4>
      {grupos.map((g) => (
        <div key={g.id} className="flex items-center gap-3 text-[15px]">
          <span className="flex-1">{g.id}</span>
          <span className="tabular-nums">
            {g.hechos} de {g.total}
          </span>
          {g.reaccion !== null && <span className="text-[13px] text-tinta-suave tabular-nums">· {g.reaccion.toFixed(1).replace(".", ",")} s</span>}
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-tinta/10" aria-hidden="true">
            <span className="block h-full bg-verde-profundo" style={{ width: `${(g.hechos / Math.max(1, g.total)) * 100}%` }} />
          </span>
        </div>
      ))}
    </section>
  );
}
