import { Link } from "react-router-dom";
import { RESULTADO_TAREA, TIPO_TAREA, dondeVive, resumenDecision, sobreQue, useMarcarVistas, type TareaEquipo } from "../../../lib/tareasEquipo";
import { textoValor, useAjustarValoracion, useDecidirItem, useItemsRevision, type Eje } from "../../../lib/revisiones";

// «Para decidir»: lo que respondió el equipo y la coordinación todavía no
// miró o no decidió. Una valoración con un valor propuesto se acepta o se
// descarta acá mismo; un plan se abre para decidir cada sugerencia en su
// calendario. «Visto» la saca de la lista.
const btn = "inline-flex items-center min-h-10 px-4 rounded-full text-[13.5px] font-semibold cursor-pointer font-sans disabled:opacity-50";
const cuando = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short" }).replace(".", "") : "");

export function ParaDecidir({ tareas, onAviso }: { tareas: TareaEquipo[]; onAviso: (texto: string, error?: boolean) => void }) {
  const vistas = useMarcarVistas();
  if (tareas.length === 0) return <p className="m-0 text-[15px] text-tinta-suave">No hay respuestas nuevas del equipo. Cuando alguien responda, aparece acá.</p>;
  const soloMirar = tareas.filter((t) => t.por_decidir === 0);
  return (
    <div className="grid gap-3">
      {soloMirar.length > 1 && (
        <div className="flex justify-end">
          <button type="button" onClick={() => vistas.mutate(soloMirar.map((t) => t.id))} disabled={vistas.isPending} className={`${btn} border-[1.5px] border-borde bg-white text-tinta`}>
            Marcar {soloMirar.length} como vistas
          </button>
        </div>
      )}
      <ul className="m-0 grid list-none gap-3 p-0">
        {tareas.map((t) => (
          <li key={t.id}>
            <Respuesta t={t} onAviso={onAviso} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Respuesta({ t, onAviso }: { t: TareaEquipo; onAviso: (texto: string, error?: boolean) => void }) {
  const vistas = useMarcarVistas();
  const ajustar = useAjustarValoracion();
  const decidir = useDecidirItem();
  const esValoracion = t.tipo === "valorar_paciente" && !!t.eje && !!t.patient_id;
  const { data: items } = useItemsRevision("valoracion", esValoracion && t.decision?.tipo === "cambia" && t.por_decidir > 0 ? t.patient_id : null);
  const propuesta = (items ?? []).find((i) => i.tarea_id === t.id && i.estado === "abierta" && i.clase === "sugerencia" && i.cambio?.op === "valor");
  const resumen = resumenDecision(t);
  const ocupado = ajustar.isPending || decidir.isPending || vistas.isPending;
  const eje = t.eje as Eje;

  async function aceptar() {
    if (!propuesta || propuesta.cambio?.op !== "valor" || !t.patient_id) return;
    try {
      await ajustar.mutateAsync({ patientId: t.patient_id, eje, valor: propuesta.cambio.valor });
      await decidir.mutateAsync({ id: propuesta.id, estado: "aceptada" });
      await vistas.mutateAsync([t.id]);
      onAviso(`Ajustado: ${textoValor(eje, propuesta.cambio.valor)}.`);
    } catch (e) {
      onAviso((e as Error).message, true);
    }
  }
  async function mantener() {
    if (!propuesta) return;
    try {
      await decidir.mutateAsync({ id: propuesta.id, estado: "descartada" });
      await vistas.mutateAsync([t.id]);
      onAviso("Queda como estaba.");
    } catch (e) {
      onAviso((e as Error).message, true);
    }
  }

  return (
    <article className="grid gap-2.5 rounded-[20px] border border-borde bg-white px-4 py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-tinta-tenue">
          {TIPO_TAREA[t.tipo]} · {sobreQue(t)}
        </p>
        <p className="m-0 text-[12.5px] text-tinta-tenue">
          {t.asignada_nombre}
          {t.area ? ` (${t.area})` : ""} · {cuando(t.resuelta_en)}
        </p>
      </div>
      <p className="m-0 text-[16px] font-semibold text-tinta">{resumen ?? (t.resultado ? RESULTADO_TAREA[t.resultado] : "Respondió")}</p>
      {t.respuesta && <p className="m-0 rounded-xl bg-campo px-3 py-2 text-[14px] leading-snug text-tinta">«{t.respuesta}»</p>}
      {t.decision?.respaldo?.length ? <p className="m-0 text-[13px] text-tinta-tenue">Con base en: {t.decision.respaldo.join(", ").toLowerCase()}.</p> : null}
      {!esValoracion && t.por_decidir > 0 && (
        <p className="m-0 text-[13.5px] text-[#6e521c]">
          {t.por_decidir} {t.por_decidir === 1 ? "sugerencia o comentario" : "sugerencias o comentarios"} sin decidir.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {propuesta && propuesta.cambio?.op === "valor" ? (
          <>
            <button type="button" onClick={aceptar} disabled={ocupado} className={`${btn} border-0 bg-verde-profundo text-white`}>
              Aceptar: {textoValor(eje, propuesta.cambio.valor)}
            </button>
            <button type="button" onClick={mantener} disabled={ocupado} className={`${btn} border-[1.5px] border-borde bg-white text-tinta`}>
              Mantener {t.decision?.actual ? textoValor(eje, t.decision.actual) : "como está"}
            </button>
          </>
        ) : (
          <>
            {dondeVive(t) && (t.por_decidir > 0 || !esValoracion) && (
              <Link to={dondeVive(t)!} className={`${btn} border-[1.5px] border-verde-profundo bg-white text-verde-profundo no-underline`}>
                {t.por_decidir > 0 ? "Abrir para decidir" : "Abrir"}
              </Link>
            )}
            <button type="button" onClick={() => vistas.mutate([t.id])} disabled={ocupado} className={`${btn} border-[1.5px] border-borde bg-white text-tinta`}>
              Visto
            </button>
          </>
        )}
      </div>
    </article>
  );
}
