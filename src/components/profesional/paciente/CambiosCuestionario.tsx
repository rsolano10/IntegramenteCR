import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { cambiosEnPalabras, type CambioGuardado } from "../../../lib/cambiosCuestionario";
import type { Answers } from "../../../lib/onboardingSchema";

// Qué respondió distinto la familia desde la última vez, de lo más nuevo a
// lo más viejo. Solo lo que cambió desde que se guarda (migración 20270107000000).
export function CambiosCuestionario({ patientId, answers }: { patientId: string; answers: Answers }) {
  const { data } = useQuery({
    queryKey: ["cuestionario-cambios", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cuestionario_cambios").select("cambios, created_at").eq("patient_id", patientId).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return (data ?? []) as { cambios: CambioGuardado[]; created_at: string }[];
    },
  });
  const veces = (data ?? []).map((v) => ({ fecha: v.created_at, cambios: cambiosEnPalabras(v.cambios, answers) })).filter((v) => v.cambios.length);
  if (!veces.length) return null;
  return (
    <section className="rounded-3xl border border-borde bg-white p-5 sm:p-6">
      <h3 className="m-0 mb-2 text-lectura font-bold text-tinta">Qué cambió</h3>
      {veces.slice(0, 3).map((v) => (
        <Vez key={v.fecha} {...v} />
      ))}
      {veces.length > 3 && (
        <details>
          <summary className="min-h-11 py-2 cursor-pointer text-base font-semibold text-verde-profundo">Cambios anteriores ({veces.length - 3})</summary>
          {veces.slice(3).map((v) => (
            <Vez key={v.fecha} {...v} />
          ))}
        </details>
      )}
    </section>
  );
}

function Vez({ fecha, cambios }: { fecha: string; cambios: { id: string; pregunta: string; antes: string; despues: string }[] }) {
  return (
    <div className="border-t border-borde-suave py-3">
      <p className="m-0 text-nota text-tinta-suave">{new Date(fecha).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" })}</p>
      <dl className="m-0 grid gap-2">
        {cambios.map((c) => (
          <div key={c.id}>
            <dt className="text-base text-tinta-suave">{c.pregunta}</dt>
            <dd className="m-0 text-base text-tinta">
              {c.antes} → <strong>{c.despues}</strong>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
