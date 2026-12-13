import { DIFICULTADES, dificultadLabel, type Dificultad } from "../../lib/actividades/nivelSugerido";

// La única calificación de las actividades: una pregunta («¿Qué tan fácil
// les resultó?», o «te» si habla con la propia persona) y una escala
// (Fácil / Más o menos / Difícil). Opcional: se puede desmarcar tocando de
// nuevo. Lo que perciben, nunca un puntaje. Va en una sola pantalla por
// actividad (el cierre del juego o el de la sesión, no los dos) y nunca en
// las actividades extra, que no guardan nada (D3).
export function CalificacionFacil({
  valor,
  onElegir,
  deVos = false,
  large = false,
  ayuda = "Opcional. Nos ayuda a elegir las próximas actividades.",
}: {
  valor: Dificultad | null;
  onElegir: (v: Dificultad | null) => void;
  deVos?: boolean;
  large?: boolean;
  ayuda?: string | null;
}) {
  const titulo = deVos ? "¿Qué tan fácil te resultó?" : "¿Qué tan fácil les resultó?";
  return (
    <fieldset className="m-0 p-0 border-0 grid gap-2 w-full">
      <legend className={`w-full p-0 mb-1 font-semibold text-tinta [text-wrap:balance] ${large ? "text-[20px]" : "text-[17px]"}`}>{titulo}</legend>
      {ayuda && <p className={`m-0 -mt-1 mb-1 text-tinta-tenue [text-wrap:pretty] ${large ? "text-[18px]" : "text-base"}`}>{ayuda}</p>}
      <div className="flex gap-2" role="radiogroup" aria-label={titulo}>
        {DIFICULTADES.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={valor === d}
            onClick={() => onElegir(valor === d ? null : d)}
            className={`flex-1 min-h-14 px-3 rounded-2xl border-2 font-sans font-semibold leading-tight whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-verde-profundo ${
              large ? "text-[19px]" : "text-[17px]"
            } ${valor === d ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta hover:border-verde-serenidad"}`}
          >
            {dificultadLabel[d]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

