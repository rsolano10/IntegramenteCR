import { NIVELES_AYUDA, cambiosDesempeno, textoCambios } from "../../lib/desempeno";
import { useMemo, useState } from "react";
import { describeAnswer, questions, resolveText, type Answers } from "../../lib/onboardingSchema";
import { CRITERIOS, CRUCE_EJE, PREGUNTAS_EJE, explicarEje, type Motivo } from "../../lib/expedienteEje";
import { ejeLabel, textoValor, useItemsRevision, type Eje } from "../../lib/revisiones";
import { useDecidirValoracion, useExpedienteEje, type ExpedienteEje as Datos, type TareaEquipo } from "../../lib/tareasEquipo";
import { textoEdad } from "../../lib/edad";

// Valorar un eje: lo que necesita quien revisa para decidir, y nada más.
//   La pregunta → por qué el motor dio ese color (con la respuesta textual)
//   → las respuestas del cuestionario de ese eje → lo que pasó en casa →
//   los criterios → una decisión clara (confirmo / debería ser / necesito
//   verla). Los otros ejes no aparecen, salvo el color de los que cruzan
//   (por ejemplo, el cognitivo para la doble tarea del físico).

const PUNTO: Record<string, string> = { verde: "bg-semaforo-verde", amarillo: "bg-semaforo-amarillo", rojo: "bg-semaforo-rojo" };
const ETAPAS = ["preventivo", "dcl", "leve", "moderada", "avanzada"];
const COLORES = ["verde", "amarillo", "rojo"];
const BASE = new Set(["nombre_participante", "tratamiento_preferido", "tratamiento_genero", "rol_respondente"]);
const ALERTA: Record<string, string> = { caida: "Aviso de caída", cambio: "Aviso de cambio repentino", extravio: "Aviso de extravío", maltrato: "Aviso de maltrato", ideacion: "Aviso de riesgo emocional" };
const RESPALDOS = ["Las respuestas del cuestionario", "Lo que pasó en casa", "Una sesión o consulta con la persona", "Lo que contó la familia u otro profesional"];
const nombreEje = (e: Eje) => (e === "etapa" ? "la etapa" : `el eje ${ejeLabel(e).toLowerCase()}`);
const delEje = (e: Eje) => (e === "etapa" ? "de la etapa" : `del eje ${ejeLabel(e).toLowerCase()}`);
const fecha = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" }) : null);

function Valor({ eje, valor }: { eje: Eje; valor: string | null | undefined }) {
  if (!valor) return <span className="font-bold text-tinta-tenue">Sin dato</span>;
  if (eje === "etapa")
    return (
      <span className="inline-flex flex-wrap gap-1">
        {valor.split(",").map((v) => (
          <span key={v} className="rounded-full bg-tinta px-2.5 py-0.5 text-[13px] font-semibold text-white">
            {textoValor("etapa", v)}
          </span>
        ))}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 font-bold text-tinta">
      <span aria-hidden="true" className={`h-3.5 w-3.5 rounded-full ${PUNTO[valor] ?? "bg-borde"}`} />
      {textoValor(eje, valor)}
    </span>
  );
}

export function ExpedienteEje({ t, onAviso }: { t: TareaEquipo; onAviso: (texto: string, error?: boolean) => void }) {
  const { data: x, isLoading, error } = useExpedienteEje(t.id);
  if (isLoading) return <p className="m-0 text-[15px] text-tinta-tenue">Cargando el expediente…</p>;
  if (error || !x) return <p className="m-0 rounded-2xl bg-alerta px-4 py-3 text-[14px] text-alerta-texto">No pudimos cargar el expediente: {(error as Error | null)?.message ?? "sin datos"}.</p>;
  return <Expediente t={t} x={x} onAviso={onAviso} />;
}

function Expediente({ t, x, onAviso }: { t: TareaEquipo; x: Datos; onAviso: (texto: string, error?: boolean) => void }) {
  const eje = x.eje;
  const a = x.respuestas as Answers;
  const actual = eje === "etapa" ? (x.valor.ajuste ?? (x.valor.derivadas ?? []).join(",")) || null : (x.valor.ajuste ?? x.valor.motor ?? null);
  const motor = eje === "etapa" ? (x.valor.derivadas ?? []).join(",") || null : (x.valor.motor ?? null);
  const ajustado = !!x.valor.ajuste && x.valor.ajuste !== motor;
  const motivos = useMemo(() => (eje === "etapa" ? [] : explicarEje(a, eje)), [a, eje]);
  const cambios = cambiosDesempeno(a, motor);
  const claveMotivo = new Set(motivos.flatMap((m) => m.claves));
  const primer = x.persona?.nombre.split(" ")[0] ?? "";
  const abierta = t.estado === "pendiente" || t.estado === "en_curso";

  const filas = PREGUNTAS_EJE[eje]
    .filter((k) => !BASE.has(k) && a[k] !== undefined && a[k] !== "" && !(Array.isArray(a[k]) && (a[k] as string[]).length === 0))
    .map((k) => questions.find((q) => q.id === k))
    .filter((q): q is (typeof questions)[number] => !!q && q.type !== "info");

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
      <div className="grid gap-4 min-w-0">
        {/* La pregunta */}
        <section className="rounded-[22px] border border-borde bg-white px-5 py-4 grid gap-2">
          <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.14em] text-verde-profundo">Lo que hay que decidir</p>
          <h3 className="m-0 font-serif font-normal text-[24px] leading-tight text-tinta">
            ¿Está bien {nombreEje(eje)} de {primer}?
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14.5px]">
            <span className="text-tinta-suave">Hoy:</span>
            <Valor eje={eje} valor={actual} />
            <span className="text-[13px] text-tinta-tenue">
              {ajustado ? `Ajuste de la clínica (el cuestionario da ${motor ? motor.split(",").map((v) => textoValor(eje, v)).join(", ") : "sin dato"})` : eje === "etapa" ? "Del diagnóstico informado" : "Calculado del cuestionario"}
            </span>
          </div>
          <p className="m-0 text-[13px] text-tinta-tenue">
            {[x.persona?.edad ? textoEdad(x.persona.edad) : null, x.respondido_en ? `Cuestionario del ${fecha(x.respondido_en)}` : "Sin cuestionario"].filter(Boolean).join(" · ")}
          </p>
          {Object.keys(x.cruce ?? {}).length > 0 && (
            <p className="m-0 flex flex-wrap items-center gap-2 text-[13.5px] text-tinta-suave">
              {eje === "fisico" || eje === "cognitivo" ? "Para la doble tarea:" : "Para tener en cuenta:"}
              {CRUCE_EJE[eje].map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-campo px-2.5 py-0.5">
                  {ejeLabel(c)} <Valor eje={c} valor={x.cruce[c] ?? null} />
                </span>
              ))}
            </p>
          )}
        </section>

        {/* Por qué */}
        <section className="rounded-[22px] border border-borde bg-white px-5 py-4 grid gap-3">
          <h4 className="m-0 font-serif font-normal text-[20px] text-tinta">{eje === "etapa" ? "De dónde sale la etapa" : `Por qué el cuestionario da ${motor ? textoValor(eje, motor).toLowerCase() : "este valor"}`}</h4>
          {eje === "etapa" ? (
            <p className="m-0 text-[14.5px] leading-relaxed text-tinta-suave">La etapa no se calcula con reglas de color: sale del diagnóstico que informó la familia. Revisá abajo las respuestas de diagnóstico y de cognición.</p>
          ) : motivos.length === 0 ? (
            <p className="m-0 text-[14.5px] text-tinta-suave">Ninguna respuesta cumple un criterio amarillo o rojo: por eso es verde.</p>
          ) : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {motivos.map((m, i) => (
                <MotivoFila key={i} m={m} a={a} />
              ))}
            </ul>
          )}
        </section>

        {/* Terapia ocupacional: la señal temprana, aparte del color */}
        {eje === "funcional" && cambios && (
          <section className="rounded-[22px] border border-borde bg-aviso px-5 py-4 grid gap-1">
            <h4 className="m-0 font-serif font-normal text-[20px] text-aviso-texto">{cambios.temprano ? "Señal temprana: cambió la forma de hacerlo" : "Cambió la forma de hacerlo"}</h4>
            <p className="m-0 text-[14.5px] leading-relaxed text-tinta">{textoCambios(cambios)}</p>
            <p className="m-0 text-[13.5px] leading-relaxed text-tinta-suave">No cambia el color por sí sola. Puede venir de dolor, ánimo, vista, memoria o la casa.</p>
          </section>
        )}

        {/* Las respuestas del eje */}
        <section className="rounded-[22px] border border-borde bg-white overflow-hidden">
          <div className="px-5 pt-4 pb-2">
            <h4 className="m-0 font-serif font-normal text-[20px] text-tinta">Lo que respondió la familia</h4>
            <p className="m-0 mt-0.5 text-[13px] text-tinta-tenue">Solo las preguntas {delEje(eje)}, tal como las respondieron.</p>
          </div>
          {filas.length === 0 ? (
            <p className="m-0 px-5 pb-4 text-[14px] text-tinta-suave">No hay respuestas para este eje.</p>
          ) : (
            <dl className="m-0 px-5 pb-3">
              {filas.map((q) => (
                <div key={q.id} className={`grid gap-1 py-2.5 border-t border-borde-suave sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] sm:gap-5 ${claveMotivo.has(q.id) ? "bg-mostaza-vital/15 -mx-5 px-5" : ""}`}>
                  <dt className="text-[14px] leading-snug text-tinta-tenue">{resolveText(q.title, a)}</dt>
                  <dd className="m-0 text-[14.5px] font-medium leading-snug text-tinta">{describeAnswer(q, a)}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* En casa */}
        <EnCasa x={x} />
      </div>

      <div className="grid gap-4 xl:sticky xl:top-4">
        <Decision t={t} eje={eje} actual={actual} abierta={abierta} onAviso={onAviso} />
        <Criterios eje={eje} actual={actual} />
      </div>
    </div>
  );
}

function MotivoFila({ m, a }: { m: Motivo; a: Answers }) {
  return (
    <li className="grid gap-1 rounded-2xl bg-campo px-3.5 py-2.5">
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-wide text-tinta-suave">
        <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${PUNTO[m.nivel]}`} />
        Criterio {m.nivel}
      </span>
      {m.nota && <span className="text-[14px] font-semibold text-tinta">{m.nota}</span>}
      {m.claves.map((k) => {
        const q = questions.find((x) => x.id === k);
        if (!q) return null;
        return (
          <span key={k} className="text-[14px] leading-snug text-tinta-suave">
            {resolveText(q.title, a)} → <strong className="font-semibold text-tinta">{describeAnswer(q, a)}</strong>
          </span>
        );
      })}
    </li>
  );
}

function EnCasa({ x }: { x: Datos }) {
  const act = x.actividades;
  const ayudas = NIVELES_AYUDA.filter((n) => act?.ayuda?.[n.valor]).map((n) => `${act!.ayuda![n.valor]} ${n.clinica}`);
  const hay = (act && act.total > 0) || x.movimiento || x.alertas.length > 0 || x.historial.length > 0;
  return (
    <section className="rounded-[22px] border border-borde bg-white px-5 py-4 grid gap-3">
      <h4 className="m-0 font-serif font-normal text-[20px] text-tinta">Lo que pasó en casa</h4>
      {!hay && <p className="m-0 text-[14px] text-tinta-suave">Todavía no hay actividades de esta área ni avisos en las últimas semanas.</p>}
      {act && act.total > 0 && (
        <div className="grid gap-1.5">
          <p className="m-0 text-[14.5px] text-tinta">
            Últimas 4 semanas, actividades de esta área: <strong>{act.total}</strong> asignadas · {act.hechas} hechas · {act.parcial} en parte · {act.no} no se pudieron
            {act.dificiles ? ` · ${act.dificiles} le resultaron difíciles` : ""}.
          </p>
          {ayudas.length > 0 && <p className="m-0 text-[14.5px] text-tinta">Ayuda en las de Vida diaria: {ayudas.join(" · ")}.</p>}
          {act.comentarios.length > 0 && (
            <ul className="m-0 grid list-none gap-1 p-0">
              {act.comentarios.map((c, i) => (
                <li key={i} className="text-[13.5px] text-tinta-suave">
                  <span className="font-semibold text-tinta">{c.titulo}:</span> «{c.comentario}»
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {x.movimiento && (
        <p className="m-0 text-[14.5px] text-tinta">
          Juegos de movimiento con cámara (90 días): <strong>{x.movimiento.sesiones}</strong>
          {x.movimiento.sesiones > 0 ? ` · ${x.movimiento.casa} en casa · ${x.movimiento.consultorio} en el consultorio · la última el ${fecha(x.movimiento.ultima)}` : ""}. El detalle está en la ficha, pestaña Movimiento.
        </p>
      )}
      {x.alertas.length > 0 && (
        <ul className="m-0 grid list-none gap-1 p-0">
          {x.alertas.map((al, i) => (
            <li key={i} className="text-[14px] font-semibold text-alerta-texto">
              {ALERTA[al.tipo] ?? al.tipo} · {fecha(al.fecha)}
            </li>
          ))}
        </ul>
      )}
      {x.historial.length > 0 && (
        <div className="grid gap-1.5">
          <p className="m-0 text-[13px] font-semibold uppercase tracking-wide text-tinta-tenue">Valoraciones anteriores de este eje</p>
          <ul className="m-0 grid list-none gap-1 p-0">
            {x.historial.map((h, i) => (
              <li key={i} className="text-[13.5px] text-tinta-suave">
                {fecha(h.fecha)} · {h.autor ?? "Equipo"}
                {h.area ? ` (${h.area})` : ""}: {h.valor ? `propuso ${textoValor(x.eje, h.valor)}` : "comentó"}
                {h.texto ? `: «${h.texto}»` : ""} · {h.estado === "aceptada" ? "aceptada" : h.estado === "descartada" ? "descartada" : h.estado === "abierta" ? "sin decidir" : h.estado}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Criterios({ eje, actual }: { eje: Eje; actual: string | null }) {
  const c = CRITERIOS[eje];
  const actuales = (actual ?? "").split(",");
  return (
    <details className="rounded-[22px] border border-borde bg-white px-4 py-3" open>
      <summary className="cursor-pointer font-serif text-[19px] text-tinta">Criterios {delEje(eje)}</summary>
      <ul className="m-0 mt-3 grid list-none gap-2 p-0">
        {c.niveles.map((n) => (
          <li key={n.valor} className={`grid gap-1 rounded-2xl px-3 py-2.5 text-[13.5px] leading-snug ${actuales.includes(n.valor) ? "border-2 border-verde-profundo bg-white" : "bg-campo"}`}>
            <Valor eje={eje} valor={n.valor} />
            <span className="text-tinta-suave">{n.criterios}</span>
            {n.implica && (
              <span className="text-tinta">
                <strong className="font-semibold">Implica:</strong> {n.implica}
              </span>
            )}
          </li>
        ))}
      </ul>
      {c.notas.map((n) => (
        <p key={n} className="m-0 mt-2 text-[13px] leading-snug text-tinta-tenue">
          {n}
        </p>
      ))}
      <p className="m-0 mt-2 text-[12px] text-tinta-tenue">Fuente: reglas clínicas del programa (general_rules).</p>
    </details>
  );
}

function Decision({ t, eje, actual, abierta, onAviso }: { t: TareaEquipo; eje: Eje; actual: string | null; abierta: boolean; onAviso: (texto: string, error?: boolean) => void }) {
  const decidir = useDecidirValoracion();
  const [tipo, setTipo] = useState<"confirma" | "cambia" | "presencial" | null>(null);
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [respaldo, setRespaldo] = useState<string[]>([]);
  const opciones = (eje === "etapa" ? ETAPAS : COLORES).filter((v) => v !== actual);
  const { data: items } = useItemsRevision("valoracion", !abierta && t.decision?.tipo === "cambia" ? t.patient_id : null);
  const propuesta = (items ?? []).find((i) => i.tarea_id === t.id && i.clase === "sugerencia");

  if (!abierta) {
    const d = t.decision;
    return (
      <section className="rounded-[22px] border border-borde bg-white px-4 py-4 grid gap-1.5">
        <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.14em] text-verde-profundo">Tu respuesta</p>
        <p className="m-0 text-[15px] font-semibold text-tinta">
          {t.estado === "cancelada"
            ? "La coordinación canceló el pedido."
            : d?.tipo === "confirma"
              ? `Confirmaste ${d.actual ? textoValor(eje, d.actual) : "el valor"}.`
              : d?.tipo === "cambia"
                ? `Propusiste ${d.valor ? textoValor(eje, d.valor) : "otro valor"} (era ${d.actual ? textoValor(eje, d.actual) : "sin dato"}).`
                : d?.tipo === "presencial"
                  ? "Pediste verla en persona."
                  : "Respondida."}
        </p>
        {t.respuesta && <p className="m-0 text-[14px] text-tinta-suave">«{t.respuesta}»</p>}
        {d?.respaldo?.length ? <p className="m-0 text-[13px] text-tinta-tenue">Con base en: {d.respaldo.join(", ").toLowerCase()}.</p> : null}
        {propuesta && (
          <p className={`m-0 mt-1 rounded-xl px-3 py-2 text-[14px] font-semibold ${propuesta.estado === "aceptada" ? "bg-verde-tenue text-verde-profundo" : "bg-campo text-tinta-suave"}`}>
            {propuesta.estado === "aceptada"
              ? `La coordinación lo aceptó${propuesta.decidida_nombre ? ` (${propuesta.decidida_nombre})` : ""}: ahora es ${d?.valor ? textoValor(eje, d.valor) : "el valor que propusiste"}.`
              : propuesta.estado === "descartada"
                ? `La coordinación lo mantuvo como estaba${propuesta.decidida_nombre ? ` (${propuesta.decidida_nombre})` : ""}.`
                : "La coordinación todavía no lo decidió."}
          </p>
        )}
      </section>
    );
  }

  const listo = tipo === "confirma" || (tipo === "cambia" && !!valor && !!motivo.trim()) || (tipo === "presencial" && !!motivo.trim());
  function enviar() {
    if (!tipo) return;
    decidir.mutate(
      { tareaId: t.id, decision: tipo, valor: tipo === "cambia" ? valor : null, motivo, respaldo },
      {
        onSuccess: () => onAviso(tipo === "confirma" ? "Listo: confirmaste la valoración." : "Enviado a la coordinación."),
        onError: (e) => onAviso((e as Error).message, true),
      },
    );
  }
  const opcion = (id: typeof tipo, titulo: string, detalle?: string) => (
    <label className={`flex cursor-pointer gap-3 rounded-2xl border-[1.5px] px-3.5 py-3 ${tipo === id ? "border-verde-profundo bg-verde-tenue/40" : "border-borde bg-white"}`}>
      <input type="radio" name={`decision-${t.id}`} checked={tipo === id} onChange={() => setTipo(id)} className="mt-1 h-5 w-5 accent-[#3f6a70]" />
      <span className="grid gap-0.5">
        <span className="text-[15px] font-semibold text-tinta">{titulo}</span>
        {detalle && <span className="text-[13px] text-tinta-tenue">{detalle}</span>}
      </span>
    </label>
  );

  return (
    <section className="rounded-[22px] border-2 border-verde-profundo bg-white px-4 py-4 grid gap-3">
      <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.14em] text-verde-profundo">Tu decisión</p>
      {opcion("confirma", `Confirmo: ${actual ? actual.split(",").map((v) => textoValor(eje, v)).join(", ") : "sin dato"}`, "Queda como revisado por tu área.")}
      {opcion("cambia", "Debería ser otro valor", "La coordinación decide si lo ajusta.")}
      {tipo === "cambia" && (
        <select value={valor} onChange={(e) => setValor(e.target.value)} aria-label="Valor que proponés" className="min-h-11 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[15px] text-tinta">
          <option value="">Elegí…</option>
          {opciones.map((o) => (
            <option key={o} value={o}>
              {textoValor(eje, o)}
            </option>
          ))}
        </select>
      )}
      {opcion("presencial", "Necesito verla en persona", "Antes de decidir, una sesión o consulta.")}
      {tipo && (
        <>
          <textarea
            aria-label={tipo === "confirma" ? "Nota (opcional)" : "Por qué"}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={3}
            placeholder={tipo === "confirma" ? "Una nota para la coordinación (opcional)" : tipo === "cambia" ? "Por qué: qué respuesta, qué viste en casa o en una sesión…" : "Qué necesitás ver o preguntar"}
            className="w-full resize-y rounded-xl border-[1.5px] border-borde-campo bg-white px-3 py-2 font-sans text-[14.5px] text-tinta"
          />
          {tipo !== "presencial" && (
            <fieldset className="m-0 grid gap-1.5 border-0 p-0">
              <legend className="mb-1 p-0 text-[13px] font-semibold text-tinta-suave">En qué te basás</legend>
              {RESPALDOS.map((r) => (
                <label key={r} className="flex cursor-pointer items-center gap-2 text-[14px] text-tinta">
                  <input type="checkbox" checked={respaldo.includes(r)} onChange={(e) => setRespaldo((v) => (e.target.checked ? [...v, r] : v.filter((x) => x !== r)))} className="h-5 w-5 accent-[#3f6a70]" />
                  {r}
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
      <button
        type="button"
        onClick={enviar}
        disabled={!listo || decidir.isPending}
        className="min-h-12 rounded-full border-0 bg-verde-profundo px-5 text-[16px] font-bold text-white cursor-pointer hover:bg-tinta disabled:cursor-not-allowed disabled:opacity-50"
      >
        {decidir.isPending ? "Enviando…" : tipo === "confirma" ? "Confirmar" : "Enviar a la coordinación"}
      </button>
    </section>
  );
}

// Al costado del calendario: los criterios del eje de quien revisa, con el
// nivel de esta persona marcado (para revisar una semana con ese lente).
export function CriteriosDelArea({ ejes, valores }: { ejes: Eje[]; valores: Partial<Record<Eje, string | null>> }) {
  if (ejes.length === 0) return null;
  return (
    <div className="grid gap-3">
      {ejes.map((e) => {
        const actual = valores[e] ?? null;
        const nivel = CRITERIOS[e].niveles.find((n) => (actual ?? "").split(",").includes(n.valor));
        return (
          <details key={e} className="rounded-[22px] border border-borde bg-white px-4 py-3">
            <summary className="cursor-pointer text-[15px] font-semibold text-tinta">
              <span className="inline-flex flex-wrap items-center gap-2">
                {e === "etapa" ? "Etapa" : `Eje ${ejeLabel(e).toLowerCase()}`}: <Valor eje={e} valor={actual} />
              </span>
            </summary>
            {nivel ? (
              <div className="mt-2 grid gap-1 text-[13.5px] leading-snug">
                <span className="text-tinta-suave">{nivel.criterios}</span>
                {nivel.implica && (
                  <span className="text-tinta">
                    <strong className="font-semibold">Implica:</strong> {nivel.implica}
                  </span>
                )}
              </div>
            ) : (
              <p className="m-0 mt-2 text-[13.5px] text-tinta-suave">Sin valoración todavía.</p>
            )}
          </details>
        );
      })}
    </div>
  );
}
