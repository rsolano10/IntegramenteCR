import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { esNativa } from "../../lib/plataforma";
import { pedirReprogramarAvisos } from "../../lib/avisosLocales";
import { PREFERENCIAS_POR_DEFECTO, type Preferencias } from "../../lib/avisosPlan";
import { PillToggle } from "./PillToggle";

// Mi cuenta → Avisos: cómo avisa la app del teléfono. Se ve en la app, o en
// la web si la cuenta ya tiene un teléfono con la app (para cambiarlo desde
// la computadora). El participante no lo ve: su teléfono lo decide la familia.

interface Participante {
  patient_id: string;
  nombre: string;
  activo: boolean;
}
interface Respuesta extends Preferencias {
  participantes: Participante[];
}

function usePreferenciasAvisos(habilitado: boolean) {
  return useQuery({
    queryKey: ["preferencias-avisos"],
    enabled: habilitado,
    queryFn: async () => {
      const [{ data, error }, { count }] = await Promise.all([
        supabase.rpc("preferencias_avisos"),
        supabase.from("push_tokens").select("token", { count: "exact", head: true }),
      ]);
      if (error) throw error;
      return { prefs: data as Respuesta, conTelefono: (count ?? 0) > 0 };
    },
  });
}

export function PreferenciasAvisos() {
  const { data } = usePreferenciasAvisos(true);
  const queryClient = useQueryClient();
  const [prefs, setPrefs] = useState<Preferencias>(PREFERENCIAS_POR_DEFECTO);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!data) return;
    const p = data.prefs;
    setPrefs({ resumen: p.resumen, actividad: p.actividad, cierre: p.cierre, anticipacion: p.anticipacion === 15 ? 15 : 0, canal: p.canal });
    setParticipantes(p.participantes ?? []);
  }, [data]);
  if (!data || (!esNativa && !data.conTelefono && !participantes.length)) return null;

  async function guardar(siguiente: Preferencias) {
    const anterior = prefs;
    setPrefs(siguiente);
    setError("");
    const { error: e } = await supabase.rpc("guardar_preferencias_avisos", {
      p_resumen: siguiente.resumen,
      p_actividad: siguiente.actividad,
      p_cierre: siguiente.cierre,
      p_anticipacion: siguiente.anticipacion,
      p_canal: siguiente.canal,
    });
    if (e) {
      setPrefs(anterior);
      setError("No pudimos guardar el cambio. Probá de nuevo.");
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["preferencias-avisos"] });
    pedirReprogramarAvisos();
  }

  async function guardarParticipante(id: string, activo: boolean) {
    setParticipantes((xs) => xs.map((x) => (x.patient_id === id ? { ...x, activo } : x)));
    setError("");
    const { error: e } = await supabase.rpc("guardar_avisos_participante", { p_patient_id: id, p_activo: activo });
    if (e) {
      setParticipantes((xs) => xs.map((x) => (x.patient_id === id ? { ...x, activo: !activo } : x)));
      setError("No pudimos guardar el cambio. Probá de nuevo.");
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["preferencias-avisos"] });
  }

  const enApp = prefs.canal === "app";
  return (
    <section className="grid gap-3">
      <div className="grid gap-2">
        <p className="m-0 text-[15px] font-semibold text-tinta">Dónde recibís los recordatorios</p>
        <PillToggle
          value={prefs.canal}
          onChange={(v) => guardar({ ...prefs, canal: v })}
          options={[
            { value: "app", label: "En la app" },
            { value: "whatsapp", label: "Por WhatsApp" },
          ]}
        />
        <p className="m-0 text-[13px] leading-relaxed text-tinta-tenue">
          {enApp
            ? "Te llegan a este teléfono. Si en unos días no abrís la app, vuelven por WhatsApp."
            : "Te llegan solo por WhatsApp; la app no avisa."}
        </p>
      </div>
      {enApp && (
        <div className="grid gap-2.5">
          <Fila titulo="Resumen de la mañana" detalle="A las 7:30 a.m., las actividades del día en un vistazo." checked={prefs.resumen} onChange={(v) => guardar({ ...prefs, resumen: v })} />
          <Fila titulo="A la hora de cada actividad" detalle="Con «Empezar» y «En 30 min» en el mismo aviso." checked={prefs.actividad} onChange={(v) => guardar({ ...prefs, actividad: v })}>
            {prefs.actividad && (
              <div className="mt-3">
                <PillToggle
                  value={String(prefs.anticipacion) as "0" | "15"}
                  onChange={(v) => guardar({ ...prefs, anticipacion: v === "15" ? 15 : 0 })}
                  options={[
                    { value: "0", label: "A la hora" },
                    { value: "15", label: "15 minutos antes" },
                  ]}
                />
              </div>
            )}
          </Fila>
          <Fila titulo="Cierre del día" detalle="A las 7:00 p.m., qué dejar a mano para mañana y lo que quedó por anotar." checked={prefs.cierre} onChange={(v) => guardar({ ...prefs, cierre: v })} />
        </div>
      )}
      {participantes.map((p) => (
        <Fila
          key={p.patient_id}
          titulo={`Avisos en el teléfono de ${p.nombre.split(" ")[0]}`}
          detalle="Si usa la app en su teléfono: un aviso simple a la hora de cada actividad, y qué preparar."
          checked={p.activo}
          onChange={(v) => guardarParticipante(p.patient_id, v)}
        />
      ))}
      {error && <p className="m-0 text-[13.5px] text-alerta-texto">{error}</p>}
    </section>
  );
}

function Fila({ titulo, detalle, checked, onChange, children }: { titulo: string; detalle: string; checked: boolean; onChange: (v: boolean) => void; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-borde p-4.5">
      <label className="flex items-start justify-between gap-4 cursor-pointer">
        <span>
          <span className="block text-[15px] font-semibold text-tinta">{titulo}</span>
          <span className="block mt-0.5 text-[13.5px] leading-relaxed text-tinta-tenue">{detalle}</span>
        </span>
        <span className="relative shrink-0 mt-0.5">
          <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
          <span className="block w-11 h-6 rounded-full bg-borde-campo peer-checked:bg-verde-serenidad transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-verde-serenidad/50" />
          <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
        </span>
      </label>
      {children}
    </div>
  );
}
