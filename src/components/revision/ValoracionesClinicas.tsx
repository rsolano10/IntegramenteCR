import { useState } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { BASICOS, DE_ETAPA, DE_FISICO, INSTRUMENTOS, MESES_CONTROL, MESES_FISICO, formatoPuntaje, tendencia, type Etapa, type InstrumentoId } from "../../lib/instrumentos";
import { useBorrarValoracionClinica, useGuardarValoracionClinica, useHistorialPerfil, useValoracionesClinicas, type ValoracionClinica } from "../../lib/valoracionesClinicas";
import { textoValor } from "../../lib/revisiones";

// Valoraciones clínicas de una persona: la línea base y los controles cada 6
// meses (IQCODE, Lawton, GDS-15), la prueba de la silla cada 3, la etapa confirmada por un profesional (CDR
// o GDS/FAST) y los cambios de perfil que salieron del cuestionario. Solo
// para el equipo: la familia nunca ve puntajes.
const ETAPAS: Etapa[] = ["preventivo", "dcl", "leve", "moderada", "avanzada"];
const fecha = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric" }).replace(".", "");
const hoyIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const btn = "inline-flex items-center min-h-9 px-3.5 rounded-full text-[13px] font-semibold cursor-pointer font-sans disabled:opacity-50";
const FLECHA = { mejor: "Mejor que la anterior", igual: "Igual que la anterior", peor: "Peor que la anterior" } as const;
const TONO = { mejor: "text-verde-profundo", igual: "text-tinta-suave", peor: "text-alerta-texto" } as const;

export function ValoracionesClinicas({ patientId, patientNombre, puedeBorrar = true, onAviso }: { patientId: string; patientNombre: string; puedeBorrar?: boolean; onAviso?: (m: string, error?: boolean) => void }) {
  const { data: lista, isLoading } = useValoracionesClinicas(patientId);
  const { data: cambios } = useHistorialPerfil(patientId);
  const [aplicar, setAplicar] = useState<InstrumentoId | null>(null);
  const [verHistorial, setVerHistorial] = useState(false);
  const borrar = useBorrarValoracionClinica();
  const primer = patientNombre.split(" ")[0];

  const de = (id: InstrumentoId) => (lista ?? []).filter((v) => v.instrumento === id);
  const ultimaBase = (lista ?? []).filter((v) => BASICOS.includes(v.instrumento)).map((v) => v.aplicada_en).sort().pop();
  const proximo = ultimaBase ? new Date(`${ultimaBase}T12:00:00`) : null;
  proximo?.setMonth(proximo.getMonth() + MESES_CONTROL);
  const vencido = proximo ? proximo.getTime() < Date.now() : false;
  const etapa = (lista ?? []).find((v) => DE_ETAPA.includes(v.instrumento));

  return (
    <section className="rounded-3xl border border-borde bg-white p-5 sm:p-6 grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.14em] text-verde-profundo">Seguimiento clínico</p>
          <h3 className="m-0 mt-0.5 font-serif font-normal text-[24px] leading-tight text-tinta">Valoraciones de {primer}</h3>
        </div>
        <p className="m-0 text-[12.5px] text-tinta-tenue">Solo para el equipo · la familia no ve puntajes</p>
      </div>
      <p className={`m-0 rounded-2xl px-4 py-2.5 text-[14px] ${!ultimaBase || vencido ? "bg-aviso text-aviso-texto" : "bg-campo text-tinta-suave"}`}>
        {!ultimaBase
          ? "Falta la línea base: aplicá IQCODE, Lawton y GDS-15 para tener con qué comparar."
          : vencido
            ? `Toca el control de los ${MESES_CONTROL} meses (la última valoración fue el ${fecha(ultimaBase)}).`
            : `Próximo control: ${proximo!.toLocaleDateString("es-CR", { month: "long", year: "numeric" })}.`}
      </p>

      {isLoading ? (
        <p className="m-0 text-[14px] text-tinta-tenue">Cargando…</p>
      ) : (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {BASICOS.map((id) => (
            <FilaInstrumento key={id} id={id} hechas={de(id)} onAplicar={() => setAplicar(id)} />
          ))}
          {DE_FISICO.map((id) => (
            <FilaInstrumento key={id} id={id} hechas={de(id)} onAplicar={() => setAplicar(id)} cadaMeses={MESES_FISICO} />
          ))}
          <li className="grid gap-2 rounded-2xl border border-borde px-4 py-3 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-center">
            <span className="grid">
              <span className="text-[14.5px] font-bold text-tinta">Etapa</span>
              <span className="text-[12.5px] text-tinta-tenue">CDR o GDS/FAST</span>
            </span>
            <span className="text-[14px] text-tinta">
              {etapa ? (
                <>
                  <strong className="font-semibold">Confirmada: {etapa.etapa ? textoValor("etapa", etapa.etapa) : "sin etapa"}</strong>
                  <span className="text-tinta-suave">
                    {" "}
                    · {INSTRUMENTOS[etapa.instrumento].corto} {formatoPuntaje(etapa.instrumento, etapa.puntaje)} · {fecha(etapa.aplicada_en)}
                    {etapa.autor?.nombre ? ` · ${etapa.autor.nombre}` : ""}
                  </span>
                </>
              ) : (
                <span className="text-tinta-suave">Sin confirmar: hoy es la que informó la familia.</span>
              )}
            </span>
            <span className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setAplicar("cdr")} className={`${btn} border-[1.5px] border-borde bg-white text-tinta hover:border-verde-serenidad`}>
                CDR
              </button>
              <button type="button" onClick={() => setAplicar("gds_fast")} className={`${btn} border-[1.5px] border-borde bg-white text-tinta hover:border-verde-serenidad`}>
                GDS/FAST
              </button>
            </span>
          </li>
        </ul>
      )}

      {(cambios ?? []).length > 0 && (
        <div className="grid gap-1.5">
          <p className="m-0 text-[13px] font-semibold uppercase tracking-wide text-tinta-tenue">Cambios del perfil por el cuestionario</p>
          <ul className="m-0 grid list-none gap-1 p-0">
            {(cambios ?? []).slice(0, 5).map((c) => {
              const ejes = (["cognitivo", "fisico", "funcional", "nutricional"] as const).filter((e) => c.antes[e] !== c.despues[e]);
              return (
                <li key={c.id} className="text-[13.5px] text-tinta-suave">
                  {fecha(c.created_at)}: {ejes.map((e) => `${e === "fisico" ? "físico" : e} ${c.antes[e] ? textoValor(e, c.antes[e]) : "sin dato"} → ${c.despues[e] ? textoValor(e, c.despues[e]) : "sin dato"}`).join(", ")}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(lista ?? []).length > 0 && (
        <details open={verHistorial} onToggle={(e) => setVerHistorial((e.target as HTMLDetailsElement).open)}>
          <summary className="cursor-pointer text-[14px] font-semibold text-verde-profundo">Todas las valoraciones ({lista!.length})</summary>
          <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
            {lista!.map((v) => (
              <li key={v.id} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-campo px-3 py-2 text-[13.5px]">
                <span className="text-tinta">
                  <strong className="font-semibold">{INSTRUMENTOS[v.instrumento].corto}</strong> {formatoPuntaje(v.instrumento, v.puntaje)} · {fecha(v.aplicada_en)}
                  {v.momento === "linea_base" ? " · línea base" : ""}
                  {v.autor?.nombre ? ` · ${v.autor.nombre}` : ""}
                  {v.nota ? <span className="block text-tinta-suave">«{v.nota}»</span> : null}
                </span>
                {puedeBorrar && (
                  <button
                    type="button"
                    onClick={() =>
                      window.confirm("¿Borrar esta valoración? Usalo solo si se cargó por error.") &&
                      borrar.mutate(v.id, { onSuccess: () => onAviso?.("Valoración borrada."), onError: (e) => onAviso?.((e as Error).message, true) })
                    }
                    className="border-0 bg-transparent p-0 text-[13px] font-semibold text-tinta-tenue underline decoration-dotted cursor-pointer"
                  >
                    Borrar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {aplicar && <AplicarModal id={aplicar} patientId={patientId} primer={primer} onClose={() => setAplicar(null)} onListo={(m) => { setAplicar(null); onAviso?.(m); }} />}
    </section>
  );
}

function FilaInstrumento({ id, hechas, onAplicar, cadaMeses }: { id: InstrumentoId; hechas: ValoracionClinica[]; onAplicar: () => void; cadaMeses?: number }) {
  const ins = INSTRUMENTOS[id];
  const [u, ant] = hechas;
  const t = u && ant ? tendencia(id, Number(ant.puntaje), Number(u.puntaje)) : null;
  // Con su propio ritmo (la prueba de la silla, cada 3 meses).
  const toca = u && cadaMeses ? new Date(`${u.aplicada_en}T12:00:00`) : null;
  toca?.setMonth(toca.getMonth() + cadaMeses!);
  return (
    <li className="grid gap-2 rounded-2xl border border-borde px-4 py-3 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-center">
      <span className="grid">
        <span className="text-[14.5px] font-bold text-tinta">{ins.corto}</span>
        <span className="text-[12.5px] text-tinta-tenue">{ins.que}</span>
      </span>
      <span className="grid gap-0.5 text-[14px]">
        {u ? (
          <>
            <span className="text-tinta">
              <strong className="font-semibold">{formatoPuntaje(id, Number(u.puntaje))}</strong> · {fecha(u.aplicada_en)}
              {t && <span className={`font-semibold ${TONO[t]}`}> · {FLECHA[t]} ({formatoPuntaje(id, Number(ant.puntaje))})</span>}
            </span>
            {u.resultado && <span className="text-[13px] text-tinta-suave">{u.resultado}</span>}
          </>
        ) : (
          <span className="text-tinta-suave">Sin aplicar{cadaMeses ? ` · se repite cada ${cadaMeses} meses` : ""}</span>
        )}
        {toca && (
          <span className={`text-[13px] ${toca.getTime() < Date.now() ? "font-semibold text-aviso-texto" : "text-tinta-tenue"}`}>
            {toca.getTime() < Date.now() ? "Ya toca repetirla." : `Se repite en ${toca.toLocaleDateString("es-CR", { month: "long", year: "numeric" })}.`}
          </span>
        )}
      </span>
      <button type="button" onClick={onAplicar} className={`${btn} border-[1.5px] border-verde-profundo bg-white text-verde-profundo hover:bg-verde-tenue justify-self-start`}>
        {u ? "Nuevo control" : "Aplicar"}
      </button>
    </li>
  );
}

// `inicial` y `origen`: respuestas propuestas con lo que ya se sabe (MNA-SF,
// src/lib/nutricion.ts) y de dónde salió cada una; la clínica confirma.
export function AplicarModal({ id, patientId, primer, onClose, onListo, inicial, origen }: { id: InstrumentoId; patientId: string; primer: string; onClose: () => void; onListo: (m: string) => void; inicial?: Record<string, string>; origen?: Partial<Record<string, string>> }) {
  const ins = INSTRUMENTOS[id];
  const guardar = useGuardarValoracionClinica();
  const [r, setR] = useState<Record<string, string>>(inicial ?? {});
  const [fechaAp, setFechaAp] = useState(hoyIso());
  const [nota, setNota] = useState("");
  const res = ins.puntuar(r);
  const [etapa, setEtapa] = useState<Etapa | "">("");
  const etapaSugerida = res && ins.etapaDe ? ins.etapaDe(res.puntaje) : null;
  const etapaFinal = (etapa || etapaSugerida || null) as Etapa | null;
  const faltan = ins.items.filter((i) => !r[i.id]).length;

  function enviar() {
    if (!res) return;
    guardar.mutate(
      { patientId, instrumento: id, respuestas: r, puntaje: res.puntaje, resultado: res.resultado, nota, fecha: fechaAp, etapa: ins.etapaDe ? etapaFinal : null },
      { onSuccess: () => onListo(ins.etapaDe ? `Etapa confirmada: ${etapaFinal ? textoValor("etapa", etapaFinal) : ""}.` : `${ins.corto} guardado.`) },
    );
  }

  return (
    <Modal onClose={onClose} size="lg">
      <h3 className="m-0 pr-10 font-serif font-normal text-[24px] text-tinta">{ins.nombre}</h3>
      <p className="m-0 mt-1 text-[14px] text-tinta-suave">{ins.quien}</p>
      <ol className="m-0 mt-4 grid list-none gap-3 p-0">
        {ins.items.map((it, i) => (
          <li key={it.id} className="grid gap-1.5">
            <p id={`it-${it.id}`} className="m-0 text-[14.5px] font-semibold text-tinta">
              {ins.items.length > 1 ? `${i + 1}. ` : ""}
              {it.texto}
            </p>
            {it.numero && (
              <input
                type="number"
                inputMode="numeric"
                min={it.numero.min}
                max={it.numero.max}
                step={1}
                aria-labelledby={`it-${it.id}`}
                value={r[it.id] ?? ""}
                onChange={(e) => setR((x) => ({ ...x, [it.id]: e.target.value }))}
                className="min-h-11 w-28 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[16px] text-tinta"
              />
            )}
            <div role={it.numero ? undefined : "radiogroup"} aria-labelledby={it.numero ? undefined : `it-${it.id}`} className={it.numero ? "hidden" : "flex flex-wrap gap-1.5"}>
              {it.opciones.map((o) => (
                <label key={o.value} className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] px-3 py-1.5 text-[13.5px] ${r[it.id] === o.value ? "border-verde-profundo bg-verde-tenue text-tinta" : "border-borde bg-white text-tinta-suave"}`}>
                  <input type="radio" name={`${id}-${it.id}`} value={o.value} checked={r[it.id] === o.value} onChange={() => setR((x) => ({ ...x, [it.id]: o.value }))} className="h-4 w-4 accent-[#3f6a70]" />
                  {o.label}
                </label>
              ))}
            </div>
            {origen?.[it.id] && <p className="m-0 text-[12.5px] text-tinta-tenue">Propuesto: {origen[it.id]} Confirmalo o cambialo.</p>}
          </li>
        ))}
      </ol>
      <div className="mt-4 grid gap-3 rounded-2xl bg-campo px-4 py-3">
        <p className="m-0 text-[15px] text-tinta" aria-live="polite">
          {res ? (
            <>
              <strong>{formatoPuntaje(id, res.puntaje)}</strong> · {res.resultado}
            </>
          ) : (
            `Faltan ${faltan} ${faltan === 1 ? "respuesta" : "respuestas"}.`
          )}
        </p>
        {ins.etapaDe && res && (
          <label className="grid gap-1 text-[14px] font-semibold text-tinta">
            Etapa para {primer}
            <select value={etapa || etapaSugerida || ""} onChange={(e) => setEtapa(e.target.value as Etapa)} className="min-h-11 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[15px] text-tinta">
              {ETAPAS.map((e) => (
                <option key={e} value={e}>
                  {textoValor("etapa", e)}
                  {e === etapaSugerida ? " (según el puntaje)" : ""}
                </option>
              ))}
            </select>
            <span className="text-[12.5px] font-normal text-tinta-tenue">Al guardar queda como la etapa de {primer} (confirmada por la clínica).</span>
          </label>
        )}
        <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
          <label className="grid gap-1 text-[14px] font-semibold text-tinta">
            Fecha
            <input type="date" value={fechaAp} max={hoyIso()} onChange={(e) => setFechaAp(e.target.value)} className="min-h-11 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[15px] text-tinta" />
          </label>
          <label className="grid gap-1 text-[14px] font-semibold text-tinta">
            Nota (opcional)
            <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Quién respondió, condiciones, observaciones" className="min-h-11 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[15px] text-tinta" />
          </label>
        </div>
        {guardar.isError && <p className="m-0 text-[14px] text-alerta-texto">{(guardar.error as Error).message}</p>}
        <Button variant="principal" onClick={enviar} disabled={!res || guardar.isPending}>
          {guardar.isPending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </Modal>
  );
}
