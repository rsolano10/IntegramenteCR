import { medidasCasa } from "../../lib/casaSegura";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { useMyPatient, type MyPatient } from "../../lib/useMyPatient";
import { useParaMi } from "../../lib/useParaMi";
import { useAppStore } from "../../lib/store";
import { planTiers } from "../../lib/mockData";
import { describeAnswer, resolveText, type Answers } from "../../lib/onboardingSchema";
import { respuestasPorTema, respondida } from "../../lib/momentosCuestionario";
import { AcompanantesContenido } from "../../components/familiar/SumarAcompanante";
import { BarraGuardar, Bloque, Campo, Fila, Grupo, PaginaAjustes, Seccion } from "../../components/pagina/Ajustes";
import { claseCampo } from "../../lib/cuenta";
import { tocaRevisarCuestionario } from "../../lib/avisosCuenta";
import { todasLasPendientes } from "../../lib/preguntasCortas";
import { FiguraPersona } from "../../components/pagina/Figuras";

// «Perfil de Rosa»: todo lo de la persona que acompaña la familia, en una
// sola página por secciones. El programa y el resumen para el médico tienen
// su propia pantalla: acá van como filas que llevan a ellas. Si la cuenta es
// de la propia persona («Mi perfil»), todo le habla de vos y no hay nada
// sobre cuidar a alguien.
const ESTADO: Record<string, string> = {
  en_demo: "Semana gratis",
  demo_finalizada: "Terminó la semana gratis",
  inactiva: "En pausa",
  pendiente_aprobacion: "En preparación",
  activa: "Activo",
};

export function PerfilPersona() {
  const { data: persona } = useMyPatient();
  if (!persona) {
    return (
      <PaginaAjustes titulo="Perfil">
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      </PaginaAjustes>
    );
  }
  return <Contenido persona={persona} />;
}

function Contenido({ persona }: { persona: MyPatient }) {
  const primer = persona.nombre.split(" ")[0];
  const paraMi = useParaMi();
  const programa = planTiers.find((t) => t.id === persona.modalidad)?.nombre ?? persona.modalidad;
  const estado = ESTADO[persona.estado_cuenta ?? ""] ?? (persona.plan_status === "pendiente" ? ESTADO.pendiente_aprobacion : ESTADO.activa);

  return (
    <PaginaAjustes
      titulo={paraMi ? "Mi perfil" : `Perfil de ${primer}`}
      bajada="Lo que cambies acá lo ve el equipo."
      figura={<FiguraPersona nombre={persona.nombre} />}
      datos={[
        { etiqueta: "Edad", valor: /^\d+$/.test(persona.edad ?? "") ? `${persona.edad} años` : "Sin dato" },
        { etiqueta: "Programa", valor: programa },
        { etiqueta: "Estado", valor: estado },
      ]}
    >
      <Seccion tono="arena" titulo={paraMi ? "Tus datos" : "Sus datos"}>
        <DatosBasicos persona={persona} />
      </Seccion>

      <Seccion tono="serenidad" titulo={paraMi ? "Tu programa" : "Su programa"}>
        <Grupo>
          <Fila
            titulo={programa}
            detalle={estado}
            to="/app/cuenta/programa"
            icono={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="5" width="16" height="15" rx="3" />
                <path d="M4 10h16M9 3v4M15 3v4" />
              </svg>
            }
          />
          <Fila
            titulo="Resumen para el médico"
            detalle={paraMi ? "Lo que hiciste en casa, en una página para tu consulta." : `Lo que hicieron en casa, en una página para la consulta de ${primer}.`}
            to="/app/resumen-medico"
            icono={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                <path d="M14 3v5h5M9 13h6M9 17h4" />
              </svg>
            }
          />
          {/* Solo a quien cuida a otra persona. */}
          {!paraMi && (
            <Fila
              titulo="¿Cómo estás vos?"
              detalle={`Cuatro preguntas sobre cómo te sentís cuidando a ${primer}. Las ve solo el equipo.`}
              to="/app/cuenta/como-estas"
              icono={
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 19.5s-7-4.3-7-9.3A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.2c0 5-7 9.3-7 9.3z" />
                </svg>
              }
            />
          )}
        </Grupo>
      </Seccion>

      <Seccion tono="mostaza" titulo={paraMi ? "Quiénes te acompañan" : `Quiénes acompañan a ${primer}`}>
        <AcompanantesContenido />
      </Seccion>

      <LoQueContaron persona={persona} paraMi={paraMi} />
    </PaginaAjustes>
  );
}

function DatosBasicos({ persona }: { persona: MyPatient }) {
  const qc = useQueryClient();
  const [nombre, setNombre] = useState(persona.nombre);
  const [edad, setEdad] = useState(persona.edad ?? "");
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState("");
  const cambio = nombre.trim() !== persona.nombre || (edad.trim() || null) !== (persona.edad ?? null);

  async function guardar() {
    setError("");
    setGuardado(false);
    if (!nombre.trim()) return setError("El nombre no puede quedar vacío.");
    setGuardando(true);
    const { error: e } = await supabase.from("patients").update({ nombre: nombre.trim(), edad: edad.trim() || null }).eq("id", persona.id);
    setGuardando(false);
    if (e) return setError("No pudimos guardar. Probá de nuevo.");
    setGuardado(true);
    qc.invalidateQueries({ queryKey: ["my-patient"] });
    qc.invalidateQueries({ queryKey: ["my-patients"] });
  }

  return (
    <>
      <Grupo>
        <Bloque className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
          <Campo label="Nombre">
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} className={claseCampo} />
          </Campo>
          <Campo label="Edad">
            <input value={edad} onChange={(e) => setEdad(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" className={claseCampo} />
          </Campo>
        </Bloque>
      </Grupo>
      <BarraGuardar estado={{ cambios: cambio, guardando, guardado: guardado && !cambio, error }} onGuardar={guardar} />
    </>
  );
}

// Lo que contaron al inscribirla, por tema, con «Editar» en cada respuesta.
function LoQueContaron({ persona, paraMi }: { persona: MyPatient; paraMi: boolean }) {
  const navigate = useNavigate();
  const hydrateOnboarding = useAppStore((s) => s.hydrateOnboarding);
  const startQuestionEdit = useAppStore((s) => s.startQuestionEdit);
  const primer = persona.nombre.split(" ")[0];
  const { data: answers, isLoading } = useQuery({
    queryKey: ["onboarding-answers", persona.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("onboarding_answers").select("answers").eq("patient_id", persona.id).single();
      if (error) throw error;
      return data.answers as Answers;
    },
  });
  const { data: revisadoEn } = useQuery({
    queryKey: ["cuestionario-revisado", persona.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("onboarding_answers").select("revisado_en").eq("patient_id", persona.id).maybeSingle();
      if (error) throw error;
      return (data?.revisado_en as string | null) ?? null;
    },
  });
  const toca = persona.estado_cuenta === "activa" && tocaRevisarCuestionario(revisadoEn);
  const medidas = medidasCasa(answers?.seguridad_casa);
  const pendientes = answers && Object.keys(answers).length > 0 ? todasLasPendientes(answers).length : 0;
  const grupos = answers ? respuestasPorTema(answers) : [];

  function editar(questionId: string) {
    if (answers) hydrateOnboarding(answers);
    startQuestionEdit(questionId);
    navigate(`/app/perfil/${questionId}`);
  }

  return (
    <Seccion tono="arena" titulo={paraMi ? "Lo que nos contaste" : `Lo que nos contaron de ${primer}`} descripcion="Con esto el equipo arma el plan. Abrí cada tema para ver las respuestas; si algo cambió, tocá «Editar».">
      {isLoading ? (
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      ) : grupos.length === 0 ? (
        <p className="m-0 text-base text-tinta-suave">Todavía no hay respuestas guardadas.</p>
      ) : (
        <>
        {medidas.length > 0 && <CasaSegura medidas={medidas} />}
        {pendientes > 0 && (
          <Grupo className="mb-1">
            <Fila
              titulo="Lo que falta contar"
              detalle={pendientes === 1 ? "Queda 1 pregunta corta, para cuando quieras." : `Quedan ${pendientes} preguntas cortas, para cuando quieras.`}
              to="/app/cuenta/preguntas?todas=1"
            />
          </Grupo>
        )}
        {toca && <RevisionSeisMeses patientId={persona.id} primer={primer} paraMi={paraMi} />}
        <Grupo>
          {grupos.map((g) => (
            <details key={g.module} className="group">
              <summary className="flex min-h-[68px] cursor-pointer list-none items-center gap-4 px-5 sm:px-6 py-4 [&::-webkit-details-marker]:hidden hover:bg-verde-tenue">
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold leading-snug text-tinta">{capitalizar(g.module)}</span>
                  <span className="block text-base text-tinta-suave">{cuantas(g.questions.filter((q) => respondida(q, answers!)).length, g.questions.length)}</span>
                </span>
                <span aria-hidden className="shrink-0 text-xl text-tinta-suave transition-transform group-open:rotate-90">›</span>
              </summary>
              <div className="divide-y divide-borde-suave border-t border-borde-suave bg-fila-calida">
                {g.questions.map((q) => (
                  <div key={q.id} className="flex items-start gap-4 px-5 sm:px-6 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-base leading-snug text-tinta-suave">{answers ? resolveText(q.title, answers) : ""}</p>
                      <p className="m-0 mt-1 text-[17px] font-semibold leading-snug text-tinta">{answers ? describeAnswer(q, answers) : ""}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => editar(q.id)}
                      className="shrink-0 min-h-11 px-3 -mr-2 border-0 bg-transparent font-sans text-base font-semibold text-verde-profundo cursor-pointer rounded-xl hover:bg-verde-tenue"
                    >
                      {answers && respondida(q, answers) ? "Editar" : "Responder"}
                    </button>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </Grupo>
        </>
      )}
    </Seccion>
  );
}

// Una medida sencilla por cada cosa que marcaron de la casa.
function CasaSegura({ medidas }: { medidas: string[] }) {
  return (
    <div className="mb-4 rounded-[20px] border border-borde bg-white px-5 sm:px-6 py-5 grid gap-2">
      <h3 className="m-0 text-[17px] font-semibold leading-snug text-tinta">Para que la casa sea más segura</h3>
      <ul className="m-0 pl-5 grid gap-1.5 text-base leading-relaxed text-tinta">
        {medidas.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  );
}

// Cada seis meses: repasar las respuestas. Editar una ya cuenta como revisado;
// si no cambió nada, «Sigue todo igual» lo deja registrado.
function RevisionSeisMeses({ patientId, primer, paraMi }: { patientId: string; primer: string; paraMi: boolean }) {
  const qc = useQueryClient();
  const { hash } = useLocation();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (hash === "#revision-6-meses") document.getElementById("revision-6-meses")?.scrollIntoView({ block: "center" });
  }, [hash]);
  const confirmar = async () => {
    setGuardando(true);
    setError(false);
    const { error: e } = await supabase.rpc("confirmar_cuestionario_vigente", { p_patient: patientId });
    setGuardando(false);
    if (e) return setError(true);
    qc.invalidateQueries({ queryKey: ["cuestionario-revisado", patientId] });
  };
  return (
    <div id="revision-6-meses" className="mb-4 rounded-[20px] border border-riesgo-borde bg-fila-calida px-5 sm:px-6 py-5 grid gap-2">
      <h3 className="m-0 text-[17px] font-semibold leading-snug text-tinta">Revisión de los seis meses</h3>
      <p className="m-0 text-base leading-relaxed text-tinta-suave">
        {paraMi
          ? "Mirá sobre todo tu memoria, tus actividades de todos los días, cómo te movés, el ánimo, la comida y la salud."
          : `Mirá sobre todo la memoria, las actividades de todos los días, cómo se mueve, el ánimo, la comida y la salud de ${primer}.`}{" "}
        Si algo cambió, tocá «Editar» en esa respuesta. Si sigue todo igual, avisanos acá.
      </p>
      <div className="mt-1">
        <button
          type="button"
          onClick={confirmar}
          disabled={guardando}
          className="inline-flex items-center justify-center min-h-11 px-5 rounded-full bg-verde-profundo text-white font-semibold text-base border-0 cursor-pointer hover:bg-tinta disabled:opacity-60 font-sans"
        >
          {guardando ? "Guardando…" : "Sigue todo igual"}
        </button>
      </div>
      {error && (
        <p role="alert" className="m-0 text-base text-riesgo-texto">
          No se pudo guardar. Probá de nuevo en un momento.
        </p>
      )}
    </div>
  );
}

function cuantas(respondidas: number, total: number): string {
  const r = respondidas === 1 ? "1 respuesta" : `${respondidas} respuestas`;
  return respondidas === total ? r : `${r} de ${total}`;
}

function capitalizar(t: string): string {
  const m = t.toLowerCase();
  return m.charAt(0).toUpperCase() + m.slice(1);
}
