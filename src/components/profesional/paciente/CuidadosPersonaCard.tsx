import type { Answers } from "../../../lib/onboardingSchema";
import { riesgoCaida } from "../../../lib/riesgoCaida";
import { notasSentidos, sentidosDe } from "../../../lib/sentidos";
import { etiquetasMetas } from "../../../lib/metas";
import { cambiosDesempeno, textoCambios } from "../../../lib/desempeno";
import { notasMusculoesqueleticas } from "../../../lib/musculoesqueletico";
import { notasCasa } from "../../../lib/casaSegura";
import { notasSaludDiaria } from "../../../lib/saludDiaria";
import { computeProfiles } from "../../../lib/clinicalEngine";
import { usePerfilRecursos } from "../../../lib/usePerfilRecursos";
import { useChequeosClinica } from "../../../lib/useChequeoCuidador";
import { resumenChequeo } from "../../../lib/chequeoCuidador";
import { waLink } from "../../../lib/whatsapp";
import { BotonWhatsApp } from "../../ui/BotonWhatsApp";

// Lo que la revisión geriátrica pidió tener a la vista al planificar: el
// riesgo de caída (con sus motivos y si la ruta ya la fijó un profesional),
// vista y oído, las metas de la persona y cómo está quien cuida.

const NIVEL = {
  alto: { texto: "Alto", tono: "bg-alerta text-alerta-texto" },
  moderado: { texto: "Moderado", tono: "bg-aviso text-aviso-texto" },
  bajo: { texto: "Bajo", tono: "bg-[#e3efe6] text-[#22663f]" },
} as const;
const CARGA = {
  alta: { texto: "Carga alta", tono: "bg-alerta text-alerta-texto" },
  media: { texto: "Carga media", tono: "bg-aviso text-aviso-texto" },
  baja: { texto: "Carga baja", tono: "bg-[#e3efe6] text-[#22663f]" },
} as const;
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short" }).replace(".", "");

export function CuidadosPersonaCard({ patientId, nombre, answers }: { patientId: string; nombre: string; answers: Answers | null }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const { data: chequeos } = useChequeosClinica();
  if (!answers) return null;
  const primer = nombre.split(" ")[0];
  const riesgo = riesgoCaida(answers);
  const sentidos = notasSentidos(sentidosDe(answers.vista_oido, answers.antecedentes_medicos));
  const metas = etiquetasMetas(answers.metas_funcionales, answers.metas_funcionales_otra);
  const cambios = cambiosDesempeno(answers, computeProfiles(answers).funcional);
  const huesos = notasMusculoesqueleticas(answers.antecedentes_medicos);
  const casa = notasCasa(answers.seguridad_casa);
  const deEsta = (chequeos ?? []).filter((c) => c.patient_id === patientId);
  const rutaFijada = !!perfil?.rutaOverride;
  const sinMedicamentos = answers.manejo_medicamentos && answers.manejo_medicamentos !== "no_toma" && answers.medicamentos_riesgo_caida === undefined;

  return (
    <section aria-labelledby="cuidados-persona" className="mb-5 rounded-3xl border border-borde bg-white px-5 py-4 grid gap-4">
      <h2 id="cuidados-persona" className="m-0 text-[15.5px] font-semibold text-tinta">
        Vida diaria, seguridad y metas de {primer}
      </h2>

      {/* Terapia ocupacional: sigue haciéndolo sin ayuda, pero distinto. */}
      {cambios && (
        <div className="grid gap-1 rounded-2xl bg-aviso px-4 py-3">
          <p className="m-0 text-[14.5px] font-semibold text-aviso-texto">
            {cambios.temprano ? "Cambio temprano en sus actividades, todavía sin necesitar ayuda" : "Cambió la forma de hacer sus actividades"}
          </p>
          <p className="m-0 text-[14px] leading-snug text-tinta">{textoCambios(cambios)}</p>
          <p className="m-0 text-[13.5px] leading-snug text-tinta-suave">No cambia el semáforo. Conviene buscar la causa: dolor, ánimo, vista, memoria o la casa.</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-1.5">
          <p className="m-0 flex flex-wrap items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.1em] text-tinta-tenue">
            Riesgo de caída
            <span className={`rounded-full px-2.5 py-0.5 text-[12.5px] normal-case tracking-normal ${NIVEL[riesgo.nivel].tono}`}>{NIVEL[riesgo.nivel].texto}</span>
          </p>
          {riesgo.motivos.length > 0 ? (
            <ul className="m-0 pl-5 grid gap-0.5 text-[14px] leading-snug text-tinta">
              {riesgo.motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-[14px] text-tinta-suave">Sin factores en el cuestionario.</p>
          )}
          {riesgo.nivel === "alto" && (
            <p className="m-0 text-[13.5px] leading-snug text-tinta-suave">
              {rutaFijada
                ? "La ruta física ya la fijó un profesional en «Perfil para recursos»."
                : "Por eso la ruta física quedó en rojo: solo actividades sentadas. Si un profesional lo valoró, fijá la ruta a mano en «Perfil para recursos»."}
            </p>
          )}
          {sinMedicamentos && <p className="m-0 text-[13.5px] leading-snug text-tinta-suave">Falta saber qué medicamentos toma: la familia puede responderlo en el perfil de {primer}.</p>}
        </div>

        <div className="grid content-start gap-3">
          <div className="grid gap-1.5">
            <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.1em] text-tinta-tenue">Lo que quiere seguir haciendo</p>
            {metas.length ? (
              <ul className="m-0 flex flex-wrap gap-1.5 p-0 list-none">
                {metas.map((m) => (
                  <li key={m} className="rounded-full bg-seccion-fria px-3 py-1 text-[13.5px] font-semibold text-verde-profundo">
                    {m}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-[14px] text-tinta-suave">Todavía no lo contaron.</p>
            )}
          </div>
          {[
            { titulo: "Huesos y articulaciones", notas: huesos },
            { titulo: "La casa", notas: casa },
            { titulo: "Para tener en cuenta", notas: notasSaludDiaria(answers) },
          ].map(
            (b) =>
              b.notas.length > 0 && (
                <div key={b.titulo} className="grid gap-1.5">
                  <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.1em] text-tinta-tenue">{b.titulo}</p>
                  <ul className="m-0 pl-5 grid gap-0.5 text-[14px] leading-snug text-tinta">
                    {b.notas.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </div>
              ),
          )}
          {sentidos.length > 0 && (
            <div className="grid gap-1.5">
              <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.1em] text-tinta-tenue">Vista y oído</p>
              <ul className="m-0 pl-5 grid gap-0.5 text-[14px] leading-snug text-tinta">
                {sentidos.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-2 border-t border-borde-suave pt-3">
        <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.1em] text-tinta-tenue">Cómo está quien cuida (último mes)</p>
        {deEsta.length === 0 ? (
          <p className="m-0 text-[14px] text-tinta-suave">Todavía no respondió «¿Cómo estás vos?» este mes. Se lo pregunta la app una vez por mes.</p>
        ) : (
          deEsta.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="text-[14px] font-semibold text-tinta">{c.cuidador ?? "Quien cuida"}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${CARGA[c.carga].tono}`}>{CARGA[c.carga].texto}</span>
              <span className="text-[13.5px] text-tinta-suave">
                {resumenChequeo(c.respuestas)} · {fecha(c.created_at)}
              </span>
              {c.comentario && <p className="m-0 basis-full text-[14px] italic text-tinta">«{c.comentario}»</p>}
              {c.carga !== "baja" && c.whatsapp && (
                <BotonWhatsApp variant="outline" href={waLink(c.whatsapp, `Hola, ${(c.cuidador ?? "").split(" ")[0]}. Te escribimos del equipo de IntegraMente: vimos lo que nos contaste y queremos saber cómo estás.`)}>
                  Escribirle
                </BotonWhatsApp>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
