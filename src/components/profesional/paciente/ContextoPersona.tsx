import { useState } from "react";
import type { Answers } from "../../../lib/onboardingSchema";
import { riesgoCaida } from "../../../lib/riesgoCaida";
import { etiquetasMusculoesqueleticas, notasMusculoesqueleticas } from "../../../lib/musculoesqueletico";
import { etiquetasMetas } from "../../../lib/metas";
import { notasSentidos, sentidosDe } from "../../../lib/sentidos";
import { notasCasa } from "../../../lib/casaSegura";
import { notasSaludDiaria } from "../../../lib/saludDiaria";
import { cambiosDesempeno } from "../../../lib/desempeno";
import { computeProfiles } from "../../../lib/clinicalEngine";
import { usePerfilRecursos } from "../../../lib/usePerfilRecursos";
import { useChequeosClinica } from "../../../lib/useChequeoCuidador";
import { CuidadosPersonaCard } from "./CuidadosPersonaCard";
import { PerfilRecursosCard } from "./PerfilRecursosCard";

const RIESGO = { alto: "Riesgo alto", moderado: "Riesgo moderado", bajo: "Riesgo bajo" } as const;
const CARGA = { alta: "Con mucha carga", media: "Con algo de carga", baja: "Con poca carga" } as const;
const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const enLista = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

// Lo que hay que saber de la persona al planificar, en una sola franja: lo
// que cambia qué se le puede asignar, a la vista; los motivos, las notas y
// los controles (etapa, ruta, supervisión, nutrición), a un toque. Lo que no
// entra en la franja se nombra: nada queda escondido sin avisar.
export function ContextoPersona({ patientId, nombre, answers }: { patientId: string; nombre: string; answers: Answers | null }) {
  const [abierto, setAbierto] = useState(false);
  const { data: perfil } = usePerfilRecursos(patientId);
  const { data: chequeos } = useChequeosClinica();
  const primer = nombre.split(" ")[0];
  if (!answers && !perfil) return null;

  const celdas: { titulo: string; dato: string; nota: string; alerta?: boolean }[] = [];
  const tambien: string[] = [];
  if (answers) {
    const riesgo = riesgoCaida(answers);
    celdas.push({
      titulo: "Caídas",
      dato: RIESGO[riesgo.nivel],
      nota: perfil?.ruta === "rojo" ? "Solo actividades sentadas." : riesgo.motivos.length ? `${riesgo.motivos[0]}.` : "Sin factores en el cuestionario.",
      alerta: riesgo.nivel === "alto",
    });
    const huesos = etiquetasMusculoesqueleticas(answers.antecedentes_medicos);
    if (huesos.length) celdas.push({ titulo: "Huesos y articulaciones", dato: enLista(huesos), nota: huesos.length === 1 ? capital(notasMusculoesqueleticas(answers.antecedentes_medicos)[0].split(": ")[1] ?? "") : "Mirá qué evitar en el detalle.", alerta: true });
    if (notasSentidos(sentidosDe(answers.vista_oido, answers.antecedentes_medicos)).length) tambien.push("vista y oído");
    if (notasCasa(answers.seguridad_casa).length) tambien.push("la casa");
    if (notasSaludDiaria(answers).length) tambien.push("salud del día a día");
    if (cambiosDesempeno(answers, computeProfiles(answers).funcional)) tambien.push("cambios en sus actividades");
    if (answers.manejo_medicamentos && answers.manejo_medicamentos !== "no_toma" && answers.medicamentos_riesgo_caida === undefined) tambien.push("medicamentos sin responder");
  }
  // Si cuidan varias personas, la que está con más carga.
  const orden = { alta: 0, media: 1, baja: 2 } as const;
  const cuidador = (chequeos ?? []).filter((c) => c.patient_id === patientId).sort((a, b) => orden[a.carga] - orden[b.carga])[0];
  if (cuidador)
    celdas.push({
      titulo: cuidador.cuidador ? `Quien cuida: ${cuidador.cuidador.split(" ")[0]}` : "Quien cuida",
      dato: CARGA[cuidador.carga],
      nota: cuidador.carga === "alta" ? "Conviene una semana liviana y más actividades sin ayuda." : "Según lo que contó este mes.",
      alerta: cuidador.carga === "alta",
    });
  const metas = answers ? etiquetasMetas(answers.metas_funcionales, answers.metas_funcionales_otra) : [];
  if (metas.length) celdas.push({ titulo: "Quiere seguir", dato: metas.join(", "), nota: "Elegí algo que lo sostenga." });
  if (perfil && !perfil.supervision) tambien.push("falta saber cuánta supervisión necesita");

  return (
    <section aria-labelledby="contexto-persona" className="rounded-caja border border-borde bg-white px-5 py-4 sm:px-7 grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="contexto-persona" className="m-0 text-lectura font-bold text-tinta">
          Para tener en cuenta con {primer}
        </h2>
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          aria-controls="contexto-detalle"
          className="min-h-11 border-0 bg-transparent p-0 text-base font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer"
        >
          {abierto ? "Ver menos" : "Ver y ajustar"}
        </button>
      </div>
      {celdas.length > 0 && (
        <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
          {celdas.map((c) => (
            <div key={c.titulo}>
              <dt className="text-nota text-tinta-suave">{c.titulo}</dt>
              <dd className={`m-0 text-base font-bold ${c.alerta ? "text-alerta-texto" : "text-tinta"}`}>{c.dato}</dd>
              <dd className="m-0 text-nota leading-snug text-tinta">{c.nota}</dd>
            </div>
          ))}
        </dl>
      )}
      {!abierto && tambien.length > 0 && <p className="m-0 text-nota text-tinta-suave">También en el detalle: {enLista(tambien)}.</p>}
      {abierto && (
        <div id="contexto-detalle" className="grid gap-4 border-t border-borde-suave pt-4">
          <CuidadosPersonaCard patientId={patientId} nombre={nombre} answers={answers} />
          <PerfilRecursosCard patientId={patientId} />
        </div>
      )}
    </section>
  );
}
