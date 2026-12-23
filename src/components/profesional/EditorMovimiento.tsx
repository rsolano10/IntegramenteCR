import { NIVELES, nivelLabel, type Nivel } from "../../lib/actividades/contrato";
import { PASOS } from "../../lib/movimiento/fase2/carretas";
import { PATRONES } from "../../lib/movimiento/fase2/lluvia";
import { configCasa, defMovimiento, NIVEL_NUM, type ExtrasMovimiento } from "../../lib/movimiento/simon/def";
import { RITMO_ETIQUETA, RITMOS, RONDAS } from "../../lib/movimiento/simon/reglas";

// Ajustes de un juego de movimiento para casa (solo en su propio recurso):
// cada tipo muestra los suyos. El nivel lo fija la clínica. Siempre exige
// una sesión previa en el consultorio (requiereConsultorio).
export function EditorMovimiento({ valor, onChange }: { valor: ExtrasMovimiento; onChange: (v: ExtrasMovimiento) => void }) {
  const c = configCasa(valor);
  const def = defMovimiento(valor);
  const a = def.ajustes;
  const fila = "flex min-h-12 items-center justify-between gap-3 rounded-xl border border-borde bg-white px-4 py-2 text-[15px] font-semibold text-tinta";
  return (
    <section className="grid gap-3 rounded-2xl border border-borde bg-campo p-4">
      <div>
        <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.14em] text-tinta-tenue">{def.nombre} con cámara · ajustes para casa</p>
        <p className="m-0 mt-1 text-[14px] text-tinta-suave">{def.resumen(valor)}. Antes de asignarlo, una sesión en el consultorio marcada «apta para casa».</p>
      </div>
      {a.nivel && <div className="grid grid-cols-3 gap-2">
        {NIVELES.map((n: Nivel) => (
          <button key={n} type="button" aria-pressed={(valor.nivel ?? "suave") === n} onClick={() => onChange({ ...valor, nivel: n })} className={`min-h-11 rounded-xl border-2 text-[15px] font-semibold cursor-pointer ${(valor.nivel ?? "suave") === n ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta"}`}>
            {nivelLabel[n]}
          </button>
        ))}
      </div>}
      {a.pasos && (
        <label className={fila}>
          Pasos hasta Sarchí
          <input type="number" min={PASOS.min} max={PASOS.max} value={c.pasos} onChange={(e) => onChange({ ...valor, pasos: Number(e.target.value) })} className="w-20 rounded-lg border border-borde px-2 py-1 text-right tabular-nums" />
        </label>
      )}
      {a.patrones && (
        <label className={fila}>
          Patrones por sesión
          <input type="number" min={PATRONES.min} max={PATRONES.max} value={c.patrones} onChange={(e) => onChange({ ...valor, patrones: Number(e.target.value) })} className="w-20 rounded-lg border border-borde px-2 py-1 text-right tabular-nums" />
        </label>
      )}
      {a.rondas && <label className={fila}>
        Rondas por sesión
        <input type="number" min={RONDAS.casa.min} max={RONDAS.casa.max} value={c.rondas} onChange={(e) => onChange({ ...valor, rondas: Number(e.target.value) })} className="w-20 rounded-lg border border-borde px-2 py-1 text-right tabular-nums" />
      </label>}
      {a.trampas && <label className={`${fila} cursor-pointer`}>
        {def.tipo === "yiguirro" ? "Con el zanate (rondas para quedarse quieto)" : "Con trampas (órdenes sin «Simón dice»)"}
        <input type="checkbox" checked={c.trampas} onChange={(e) => onChange({ ...valor, trampas: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
      </label>}
      {a.correccionDeLado && <label className={`${fila} cursor-pointer`}>
        Una oportunidad de corregir el lado (solo en suave)
        <input type="checkbox" checked={c.correccionDeLado} onChange={(e) => onChange({ ...valor, correccionDeLado: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
      </label>}
      {a.secuencias && <label className={`${fila} cursor-pointer`}>
        A veces, movimientos seguidos («Seguí la secuencia»; tres en retador)
        <input type="checkbox" checked={c.secuencias} onChange={(e) => onChange({ ...valor, secuencias: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
      </label>}
      {a.cambioDeRegla && (
        <label className={`${fila} cursor-pointer`}>
          <span>
            A mitad del juego, la regla al revés
            <span className="block text-[13px] font-normal text-tinta-suave">Flexibilidad mental. Necesita trampas; mejor desde el nivel medio.</span>
          </span>
          <input type="checkbox" checked={c.cambioDeRegla} disabled={!c.trampas} onChange={(e) => onChange({ ...valor, cambioDeRegla: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
        </label>
      )}
      {a.subirEnCasa && (
        <div className="grid gap-2 rounded-xl border border-borde bg-white px-4 py-3">
          <span className="text-[15px] font-semibold text-tinta">Dificultad que se ajusta sola en casa</span>
          <label className="flex flex-wrap items-center justify-between gap-2 text-[15px] text-tinta">
            Si le sale bien (5 seguidos), puede subir hasta
            <select value={NIVELES[c.nivelMax - 1]} onChange={(e) => onChange({ ...valor, nivelMax: e.target.value as Nivel, subirEnCasa: undefined })} className="min-h-11 rounded-lg border border-borde bg-white px-2 text-[15px]">
              {NIVELES.filter((n) => NIVEL_NUM[n] >= c.nivel).map((n) => (
                <option key={n} value={n}>{NIVEL_NUM[n] === c.nivel ? `${nivelLabel[n]} (no sube)` : nivelLabel[n]}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-wrap items-center justify-between gap-2 text-[15px] text-tinta">
            Si le cuesta (2 fallos seguidos), puede bajar hasta
            <select value={NIVELES[c.nivelMin - 1]} onChange={(e) => onChange({ ...valor, nivelMin: e.target.value as Nivel })} className="min-h-11 rounded-lg border border-borde bg-white px-2 text-[15px]">
              {NIVELES.filter((n) => NIVEL_NUM[n] <= c.nivel).map((n) => (
                <option key={n} value={n}>{NIVEL_NUM[n] === c.nivel ? `${nivelLabel[n]} (no baja)` : nivelLabel[n]}</option>
              ))}
            </select>
          </label>
          <span className="text-[13px] text-tinta-suave">Sin decírselo a la familia y sin salir de este rango.</span>
        </div>
      )}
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
      {def.validar(valor).map((e) => (
        <p key={e} className="m-0 text-[14px] text-alerta-texto">{e}</p>
      ))}
    </section>
  );
}
