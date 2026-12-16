import { NIVELES, nivelLabel, type Nivel } from "../../lib/actividades/contrato";
import { configCasa, SIMON_DEF, type ExtrasMovimiento } from "../../lib/movimiento/simon/def";
import { RITMO_ETIQUETA, RITMOS, RONDAS } from "../../lib/movimiento/simon/reglas";

// Ajustes de Simón dice para casa (solo en su propio recurso). El nivel lo
// fija la clínica: en casa no se sube de nivel. Siempre exige una sesión
// previa en el consultorio (requiereConsultorio).
export function EditorMovimiento({ valor, onChange }: { valor: ExtrasMovimiento; onChange: (v: ExtrasMovimiento) => void }) {
  const c = configCasa(valor);
  const fila = "flex min-h-12 items-center justify-between gap-3 rounded-xl border border-borde bg-white px-4 py-2 text-[15px] font-semibold text-tinta";
  return (
    <section className="grid gap-3 rounded-2xl border border-borde bg-campo p-4">
      <div>
        <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.14em] text-tinta-tenue">Simón dice con cámara · ajustes para casa</p>
        <p className="m-0 mt-1 text-[14px] text-tinta-suave">{SIMON_DEF.resumen(valor)}. Antes de asignarlo, una sesión en el consultorio marcada «apta para casa».</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {NIVELES.map((n: Nivel) => (
          <button key={n} type="button" aria-pressed={(valor.nivel ?? "suave") === n} onClick={() => onChange({ ...valor, nivel: n })} className={`min-h-11 rounded-xl border-2 text-[15px] font-semibold cursor-pointer ${(valor.nivel ?? "suave") === n ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta"}`}>
            {nivelLabel[n]}
          </button>
        ))}
      </div>
      <label className={fila}>
        Rondas por sesión
        <input type="number" min={RONDAS.casa.min} max={RONDAS.casa.max} value={c.rondas} onChange={(e) => onChange({ ...valor, rondas: Number(e.target.value) })} className="w-20 rounded-lg border border-borde px-2 py-1 text-right tabular-nums" />
      </label>
      <label className={`${fila} cursor-pointer`}>
        Con trampas (órdenes sin «Simón dice»)
        <input type="checkbox" checked={c.trampas} onChange={(e) => onChange({ ...valor, trampas: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
      </label>
      <label className={`${fila} cursor-pointer`}>
        Una oportunidad de corregir el lado (solo en suave)
        <input type="checkbox" checked={c.correccionDeLado} onChange={(e) => onChange({ ...valor, correccionDeLado: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
      </label>
      <label className={`${fila} cursor-pointer`}>
        A veces, dos movimientos seguidos («Seguí la secuencia»)
        <input type="checkbox" checked={c.secuencias} onChange={(e) => onChange({ ...valor, secuencias: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
      </label>
      <label className={`${fila} cursor-pointer`}>
        Sumar movimientos nuevos si le salen bien (5 seguidos)
        <input type="checkbox" checked={c.subirEnCasa} onChange={(e) => onChange({ ...valor, subirEnCasa: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
      </label>
      <div className="grid gap-1">
        <span className="text-[14px] font-semibold text-tinta">Ritmo sugerido (la familia lo puede cambiar)</span>
        <div className="grid grid-cols-3 gap-2">
          {RITMOS.map((r) => (
            <button key={r} type="button" aria-pressed={c.ritmo === r} onClick={() => onChange({ ...valor, ritmo: r })} className={`min-h-11 rounded-xl border-2 text-[15px] font-semibold cursor-pointer ${c.ritmo === r ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta"}`}>
              {RITMO_ETIQUETA[r]}
            </button>
          ))}
        </div>
      </div>
      {SIMON_DEF.validar(valor).map((e) => (
        <p key={e} className="m-0 text-[14px] text-alerta-texto">{e}</p>
      ))}
    </section>
  );
}
