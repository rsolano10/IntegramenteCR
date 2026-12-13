import { useState } from "react";
import type { RegistroJuego, ValorRegistro } from "../../../lib/actividades/registroJuego";

// Registro del modo casa: lo hace la persona o su familiar, nunca la cámara.
// Nada viene preseleccionado con lo que vio la cámara.
export function RegistroCasa({ registro, onCerrar }: { registro: RegistroJuego | null; onCerrar: () => void }) {
  const [v, setV] = useState<ValorRegistro | null>(null);
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState("");

  async function guardar(valor: ValorRegistro) {
    if (!registro) return;
    setGuardando(true);
    setError("");
    try {
      await registro.guardar(valor, null, texto.trim() || undefined);
      setListo(true);
    } catch {
      setError("No pudimos guardar. Revisá la conexión y probá de nuevo.");
    }
    setGuardando(false);
  }

  const boton = "min-h-14 rounded-2xl border-2 px-4 text-[18px] font-semibold cursor-pointer disabled:opacity-60";
  if (!registro || listo) {
    return (
      <div className="grid gap-3">
        {listo && <p className="m-0 rounded-2xl bg-[#e7f0f0] px-4 py-3 text-[17px] font-semibold text-verde-profundo">Quedó registrada. ¡Gracias por contarnos!</p>}
        {!registro && <p className="m-0 text-[17px] leading-relaxed text-tinta-suave">¡Gracias por jugar! Esta vez no se registra.</p>}
        <button type="button" onClick={listo && registro?.onListo ? registro.onListo : onCerrar} className="min-h-14 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer">
          {listo ? (registro?.textoListo ?? "Volver") : "Cerrar"}
        </button>
      </div>
    );
  }
  return (
    <fieldset className="m-0 grid gap-2.5 border-0 p-0 text-left">
      <legend className="mb-1 w-full p-0 text-[19px] font-semibold text-tinta">¿Pudieron hacer la actividad?</legend>
      <button type="button" disabled={guardando} onClick={() => guardar("done")} className={`${boton} border-verde-profundo bg-verde-profundo text-white`}>
        Sí, la hicimos
      </button>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" aria-pressed={v === "partial"} disabled={guardando} onClick={() => setV("partial")} className={`${boton} ${v === "partial" ? "border-verde-profundo bg-[#e7f0f0] text-verde-profundo" : "border-borde bg-white text-tinta"}`}>
          En parte
        </button>
        <button type="button" aria-pressed={v === "no"} disabled={guardando} onClick={() => setV("no")} className={`${boton} ${v === "no" ? "border-verde-profundo bg-[#e7f0f0] text-verde-profundo" : "border-borde bg-white text-tinta"}`}>
          Hoy no
        </button>
      </div>
      {v && (
        <div className="grid gap-2">
          <textarea aria-label="Algo más que quieras contar (opcional)" value={texto} onChange={(ev) => setTexto(ev.target.value)} rows={2} placeholder="Si querés, contá algo más (opcional)." className="w-full rounded-2xl border-[1.5px] border-borde-campo bg-campo px-4 py-3 font-sans text-[16px] leading-relaxed text-tinta" />
          <button type="button" disabled={guardando} onClick={() => guardar(v)} className="min-h-14 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer disabled:opacity-60">
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </div>
      )}
      {error && <p className="m-0 text-[15px] text-alerta-texto">{error}</p>}
    </fieldset>
  );
}
