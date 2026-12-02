import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";

// Conformidad (CSAT): una pregunta al mes, al final de Hoy. Solo a familias
// con al menos 14 días en el programa y 3 actividades registradas (lo
// decide csat_pendiente). «Ahora no» la guarda como descartada: vuelve el
// mes siguiente. El resultado se ve en Administración → Uso.
const ESCALA = [1, 2, 3, 4, 5] as const;

export function PreguntaConformidad() {
  const queryClient = useQueryClient();
  const { data: pendiente } = useQuery({
    queryKey: ["csat-pendiente"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("csat_pendiente");
      if (error) throw error;
      return data === true;
    },
    staleTime: 60 * 60 * 1000,
  });
  const [gracias, setGracias] = useState(false);
  const [guardando, setGuardando] = useState(false);

  async function responder(valor: number | null) {
    setGuardando(true);
    const { error } = await supabase.rpc("responder_csat", { p_valor: valor });
    setGuardando(false);
    if (error) return;
    if (valor === null) {
      queryClient.setQueryData(["csat-pendiente"], false);
      return;
    }
    setGracias(true);
    window.setTimeout(() => queryClient.setQueryData(["csat-pendiente"], false), 2500);
  }

  if (!pendiente) return null;
  return (
    <section className="rounded-[20px] border border-borde bg-white px-4 py-4 sm:px-5" aria-live="polite">
      {gracias ? (
        <p className="m-0 text-[15px] font-semibold text-semaforo-verde-texto">¡Gracias por contarnos!</p>
      ) : (
        <>
          <p className="m-0 text-[15.5px] font-semibold text-tinta">¿Qué tan conforme estás con IntegraMente en Casa?</p>
          <div className="mt-3 grid grid-cols-5 gap-2" role="radiogroup" aria-label="De 1 (nada conforme) a 5 (muy conforme)">
            {ESCALA.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={false}
                disabled={guardando}
                onClick={() => responder(n)}
                className="min-h-12 rounded-xl border-[1.5px] border-borde bg-white font-sans text-[17px] font-semibold text-tinta cursor-pointer hover:border-verde-serenidad hover:bg-verde-tenue disabled:opacity-60"
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[12.5px] text-tinta-tenue">
            <span>Nada conforme</span>
            <span>Muy conforme</span>
          </div>
          <button type="button" disabled={guardando} onClick={() => responder(null)} className="mt-2 min-h-10 border-0 bg-transparent p-0 font-sans text-[14px] font-semibold text-tinta-suave underline decoration-dotted cursor-pointer">
            Ahora no
          </button>
        </>
      )}
    </section>
  );
}
