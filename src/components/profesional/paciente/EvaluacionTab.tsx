import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { preguntasIngreso } from "../../../lib/iaClinica";
import { CambiosCuestionario } from "./CambiosCuestionario";
import { describeAnswer, questions, resolveText, type Answers } from "../../../lib/onboardingSchema";
import { respuestasPorTema } from "../../../lib/momentosCuestionario";
import { sinEvaluar } from "../../../lib/sinEvaluar";
import { todasLasPendientes } from "../../../lib/preguntasCortas";
import { computeActiveAlerts } from "../../../lib/alertsEngine";
import { buildFinalSummary, buildResumenClinico } from "../../../lib/finalSummary";
import { Button } from "../../ui/Button";
import { RejectPanel } from "./RejectPanel";
import type { PatientRow } from "../../../lib/patients";

// Evaluación inicial: todo lo que la familia respondió, en solo lectura y
// fácil de recorrer, con la decisión (aceptar / rechazar) siempre a mano en
// la columna derecha. Nada de esto es editable desde acá — son las
// respuestas de la familia, no datos de la clínica.
export function EvaluacionTab({
  patient,
  answers,
  loadingAnswers,
  onAccept,
  onRejected,
  onStartAssisted,
  readOnly = false,
}: {
  patient: PatientRow;
  // Paciente ya activo: el perfil inicial queda como referencia, sin la
  // columna de decisión.
  readOnly?: boolean;
  answers: Answers | null;
  loadingAnswers: boolean;
  onAccept: () => void;
  onRejected: (message: string) => void;
  onStartAssisted: () => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const hasAnswers = !!answers && Object.keys(answers).length > 0;

  return (
    <div className={`grid gap-6 items-start ${readOnly ? "max-w-[900px]" : "lg:grid-cols-[minmax(0,1fr)_340px]"}`}>
      <div className="grid gap-5 min-w-0">
        {loadingAnswers ? (
          <div className="bg-white border border-borde rounded-3xl p-8 text-center text-tinta-tenue text-[15px]">Cargando el cuestionario…</div>
        ) : !hasAnswers && readOnly ? (
          <div className="bg-white border border-borde rounded-3xl p-7 text-[15px] text-tinta-suave">Sin cuestionario.</div>
        ) : !hasAnswers ? (
          <div className="bg-white border border-borde rounded-3xl p-7">
            <h3 className="font-serif font-normal text-[22px] m-0 mb-2">Todavía no hay cuestionario</h3>
            <p className="m-0 mb-4 text-[15px] leading-relaxed text-tinta-suave">
              Podés llenarlo en consulta con la persona.
            </p>
            <Button variant="ink" dense onClick={onStartAssisted}>
              Llenarlo ahora
            </Button>
          </div>
        ) : (
          <>
            {readOnly && <CambiosCuestionario patientId={patient.id} answers={answers!} />}
            <ResumenPerfil answers={answers!} />
            <AlertasActivas answers={answers!} />
            <SinEvaluar answers={answers!} />
            <Cuestionario answers={answers!} />
          </>
        )}
      </div>

      {!readOnly && (
      <aside className="lg:sticky lg:top-24 grid gap-4">
        <div className="bg-white border border-borde rounded-3xl p-5 sm:p-6 shadow-elevada">
          {!rejecting ? (
            <>
              <h3 className="font-serif font-normal text-[22px] m-0 mb-2">¿Aceptamos a {patient.nombre.split(" ")[0]}?</h3>
              {hasAnswers && <ParaDecidirIngreso patientId={patient.id} answers={answers!} />}
              <div className="grid gap-2.5">
                <Button variant="ink" fullWidth onClick={onAccept} disabled={!hasAnswers}>
                  Aceptar y armar la semana
                </Button>
                <Button variant="secondary" fullWidth onClick={() => setRejecting(true)} className="text-alerta-texto">
                  Rechazar
                </Button>
              </div>
            </>
          ) : (
            <RejectPanel patientId={patient.id} patientNombre={patient.nombre} onCancel={() => setRejecting(false)} onRejected={onRejected} />
          )}
        </div>
      </aside>
      )}
    </div>
  );
}

const tituloDe = (id: string, answers: Answers) => resolveText(questions.find((q) => q.id === id)?.title, answers) ?? id;

// Lo justo para decidir: cuánto hay para mirar y qué preguntar en la llamada.
function ParaDecidirIngreso({ patientId, answers }: { patientId: string; answers: Answers }) {
  const alertas = useMemo(() => computeActiveAlerts(answers), [answers]);
  const ejes = useMemo(() => sinEvaluar(answers), [answers]);
  const preguntas = useMutation({
    mutationFn: () =>
      preguntasIngreso(patientId, {
        resumen: buildResumenClinico(answers),
        alertas: alertas.map((a) => a.etiqueta),
        sin_responder: ejes.flatMap((e) => e.claves.map((k) => tituloDe(k, answers))),
      }),
  });
  const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
  return (
    <div className="mb-5 grid gap-2">
      <p className="m-0 text-base text-tinta">
        {alertas.length ? n(alertas.length, "alerta", "alertas") : "Sin alertas"}
        {" · "}
        {ejes.length ? n(ejes.length, "tema sin evaluar", "temas sin evaluar") : "nada sin evaluar"}
      </p>
      {preguntas.data ? (
        <div role="status">
          <p className="m-0 text-base font-bold text-tinta">Para preguntar</p>
          <ol className="m-0 grid gap-1.5 pl-5 text-base leading-snug text-tinta">
            {preguntas.data.datos.preguntas.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          <p className="m-0 mt-1 text-nota text-tinta-suave">Con IA. Revisalas.</p>
        </div>
      ) : (
        <button
          type="button"
          disabled={preguntas.isPending}
          onClick={() => preguntas.mutate()}
          className="min-h-11 justify-self-start border-0 bg-transparent p-0 font-sans text-base font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer disabled:opacity-60"
        >
          {preguntas.isPending ? "Preparando…" : "Qué preguntar antes (IA)"}
        </button>
      )}
      {preguntas.isError && <p role="alert" className="m-0 text-base text-alerta-texto">{(preguntas.error as Error).message}</p>}
    </div>
  );
}

function ResumenPerfil({ answers }: { answers: Answers }) {
  const resumen = useMemo(() => buildFinalSummary(answers), [answers]);
  const clinico = useMemo(() => buildResumenClinico(answers), [answers]);
  return (
    <section className="bg-verde-tenue border border-borde rounded-3xl p-5 sm:p-7">
      <h3 className="m-0 mb-3 text-lectura font-bold text-tinta">Resumen</h3>
      <dl className="m-0 grid gap-2.5 sm:grid-cols-[150px_1fr] sm:gap-x-5">
        {clinico.map((f) => (
          <div key={f.etiqueta} className="contents">
            <dt className="text-[13.5px] font-bold text-tinta-suave">{f.etiqueta}</dt>
            <dd className="m-0 -mt-1.5 sm:mt-0 text-[15px] leading-relaxed text-tinta">{f.texto}.</dd>
          </div>
        ))}
      </dl>
      <details className="mt-4">
        <summary className="cursor-pointer text-[13.5px] font-semibold text-verde-profundo">Lo que leyó la familia</summary>
        <p className="m-0 mt-2 text-[14.5px] leading-relaxed text-tinta-suave">{resumen}</p>
      </details>
    </section>
  );
}

// §14 — cada alerta activa con su origen y acciones sugeridas. Solo informa
// a la clínica; nunca bloquea nada del lado de la familia.
function AlertasActivas({ answers }: { answers: Answers }) {
  const activas = computeActiveAlerts(answers);
  if (activas.length === 0) {
    return (
      <section className="flex items-center gap-3 bg-white border border-borde rounded-2xl px-5 py-4">
        <span className="w-8 h-8 rounded-full bg-fila-fria text-semaforo-verde-texto flex items-center justify-center shrink-0">✓</span>
        <p className="m-0 text-[15px] text-tinta-suave">Sin alertas.</p>
      </section>
    );
  }
  return (
    <section className="bg-white border-[1.5px] border-riesgo-borde rounded-3xl p-5 sm:p-6">
      <h3 className="m-0 mb-3 text-lectura font-bold text-riesgo-texto">Alertas ({activas.length})</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {activas.map((alerta) => (
          <div key={alerta.codigo} className="rounded-2xl bg-riesgo border border-riesgo-borde p-4">
            <p className="m-0 mb-1 text-[15px] font-bold text-riesgo-texto">{alerta.etiqueta}</p>
            <ul className="m-0 pl-4 text-[13.5px] text-riesgo-texto leading-relaxed">
              {alerta.acciones.map((accion) => (
                <li key={accion}>{accion}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

// Lo que todavía no se sabe: sin respuesta o «No lo sé». No es una buena
// noticia ni una mala, por eso va aparte del semáforo.
function SinEvaluar({ answers }: { answers: Answers }) {
  const ejes = sinEvaluar(answers);
  const pendientes = todasLasPendientes(answers).length;
  if (ejes.length === 0 && pendientes === 0) return null;
  const titulo = (id: string) => tituloDe(id, answers);
  return (
    <section className="bg-white border border-borde rounded-3xl p-5 sm:p-6">
      <h3 className="m-0 mb-2 text-lectura font-bold text-tinta">Sin evaluar</h3>
      {ejes.length > 0 && (
        <>
          <p className="m-0 mb-3 text-[14.5px] leading-relaxed text-tinta-suave">Preguntalo antes de subir el nivel.</p>
          <dl className="m-0 grid gap-3">
            {ejes.map((e) => (
              <div key={e.eje}>
                <dt className="text-[14px] font-bold text-tinta">{e.nombre}</dt>
                <dd className="m-0">
                  <ul className="m-0 mt-1 pl-4 text-[14px] leading-relaxed text-tinta-suave">
                    {e.claves.map((k) => (
                      <li key={k}>{titulo(k)}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {pendientes > 0 && (
        <p className="m-0 mt-3 text-[14px] leading-relaxed text-tinta-suave">
          {pendientes === 1 ? "1 pregunta corta" : `${pendientes} preguntas cortas`} por responder en la app.
        </p>
      )}
    </section>
  );
}

function Cuestionario({ answers }: { answers: Answers }) {
  const groups = useMemo(() => respuestasPorTema(answers), [answers]);
  const [open, setOpen] = useState<Set<string>>(() => new Set(groups.slice(0, 1).map((g) => g.module)));
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filtered = groups
    .map((g) => ({
      ...g,
      rows: g.questions
        .map((qq) => ({ id: qq.id, pregunta: resolveText(qq.title, answers) ?? "", respuesta: describeAnswer(qq, answers) }))
        .filter((r) => !q || r.pregunta.toLowerCase().includes(q) || r.respuesta.toLowerCase().includes(q)),
    }))
    .filter((g) => g.rows.length > 0);

  const allOpen = filtered.every((g) => open.has(g.module));

  function toggle(module: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(module)) next.delete(module);
      else next.add(module);
      return next;
    });
  }

  return (
    <section className="bg-white border border-borde rounded-3xl overflow-hidden">
      <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-borde-suave flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-lectura font-bold text-tinta">Cuestionario completo</h3>
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <input aria-label="Buscar en las respuestas"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar…"
            className="flex-1 sm:w-56 min-h-10 px-3.5 rounded-full border-[1.5px] border-borde-campo bg-campo font-sans text-[14px] text-tinta"
          />
          <button
            type="button"
            onClick={() => setOpen(allOpen ? new Set() : new Set(filtered.map((g) => g.module)))}
            className="shrink-0 text-[13px] font-semibold text-verde-profundo underline decoration-dotted cursor-pointer bg-transparent border-none"
          >
            {allOpen ? "Cerrar todo" : "Abrir todo"}
          </button>
        </div>
      </div>
      {filtered.length === 0 && <p className="m-0 px-6 py-6 text-[14px] text-tinta-tenue">Sin resultados.</p>}
      {filtered.map((g) => {
        const isOpen = open.has(g.module) || !!q;
        return (
          <div key={g.module} className="border-b border-borde-suave last:border-b-0">
            <button
              type="button"
              onClick={() => toggle(g.module)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-transparent border-none cursor-pointer text-left font-sans hover:bg-campo"
            >
              <span className="font-serif text-[18px] text-tinta">{g.module}</span>
              <span className="flex items-center gap-3 text-[13px] text-tinta-tenue">
                {g.rows.length} {g.rows.length === 1 ? "respuesta" : "respuestas"}
                <span aria-hidden="true" className={`transition-transform ${isOpen ? "rotate-180" : ""}`}>
                  ⌄
                </span>
              </span>
            </button>
            {isOpen && (
              <dl className="m-0 px-5 sm:px-6 pb-4 grid gap-0">
                {g.rows.map((r) => (
                  <div key={r.id} className="grid sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-1 sm:gap-5 py-2.5 border-t border-borde-suave first:border-t-0">
                    <dt className="text-[14px] text-tinta-tenue leading-snug">{r.pregunta}</dt>
                    <dd className="m-0 text-[14.5px] text-tinta font-medium leading-snug">{r.respuesta}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        );
      })}
    </section>
  );
}
