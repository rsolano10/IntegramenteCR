import { useInicioCuenta } from "../../lib/cuenta";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../../lib/store";
import { describeAnswer, resolveText } from "../../lib/onboardingSchema";
import { respuestasPorTema } from "../../lib/momentosCuestionario";
import { getPatientName } from "../../lib/patient";
import { BotonVolver } from "../../components/ui/BotonVolver";

export function PerfilResumen() {
  const navigate = useNavigate();
  const inicio = useInicioCuenta();
  const answers = useAppStore((s) => s.onboarding2);
  const startQuestionEdit = useAppStore((s) => s.startQuestionEdit);
  const groups = respuestasPorTema(answers);

  function editQuestion(questionId: string) {
    startQuestionEdit(questionId);
    navigate(`/app/perfil/${questionId}`);
  }

  return (
    <div className="im-in max-w-[760px] mx-auto px-5 py-10 pb-16 sm:px-8 lg:py-14 lg:pb-20">
      <BotonVolver respaldo={inicio} className="mb-2" />
      <p className="m-0 mb-2.5 text-base font-semibold text-tinta-suave">Perfil funcional</p>
      <h1 className="font-serif font-normal text-[28px] sm:text-[36px] leading-[1.15] m-0 mb-3">
        Lo que respondiste sobre {getPatientName(answers)}
      </h1>
      <p className="m-0 mb-8 text-base sm:text-[17px] leading-relaxed text-tinta-suave max-w-[52em]">
        Esto es lo que usamos para armar el plan y el filtro de seguridad. Si algo cambió, tocá «Editar» junto a esa respuesta.
        No hace falta repetir todo el cuestionario.
      </p>

      <div className="grid gap-4">
        {groups.map((g) => (
          <div key={g.module} className="bg-white border border-borde rounded-3xl p-5 sm:p-7">
            <h2 className="font-serif font-normal text-xl sm:text-[22px] m-0 mb-4">{g.module}</h2>
            <div className="grid gap-3">
              {g.questions.map((q) => (
                <div
                  key={q.id}
                  className="grid sm:grid-cols-[1.1fr_1fr_auto] gap-1 sm:gap-4 items-start py-2.5 border-t border-borde-suave first:border-t-0 first:pt-0"
                >
                  <span className="text-base text-tinta-tenue leading-snug">{resolveText(q.title, answers)}</span>
                  <span className="text-base text-tinta font-medium leading-snug">{describeAnswer(q, answers)}</span>
                  <button
                    type="button"
                    onClick={() => editQuestion(q.id)}
                    className="justify-self-start sm:justify-self-end inline-flex items-center min-h-11 -my-2.5 border-none bg-transparent p-0 font-sans text-base font-semibold text-verde-profundo underline decoration-dotted cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
                  >
                    Editar<span className="sr-only">: {resolveText(q.title, answers)}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
