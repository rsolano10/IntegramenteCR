import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePreferenciasAvisos, type Participante } from "../../lib/usePreferenciasAvisos";
import { supabase } from "../../lib/supabase";
import { esNativa } from "../../lib/plataforma";
import { pedirReprogramarAvisos } from "../../lib/avisosLocales";
import { PREFERENCIAS_POR_DEFECTO, type Preferencias } from "../../lib/avisosPlan";
import { PillToggle } from "./PillToggle";
import { Bloque, FilaInterruptor, Grupo } from "../pagina/Ajustes";

// Mi cuenta → Avisos: cómo avisa la app del teléfono. Se ve en la app, o en
// la web si la cuenta ya tiene un teléfono con la app (para cambiarlo desde
// la computadora). El participante no lo ve: su teléfono lo decide la familia.

export function PreferenciasAvisos() {
  const { data } = usePreferenciasAvisos(true);
  const queryClient = useQueryClient();
  const [prefs, setPrefs] = useState<Preferencias>(PREFERENCIAS_POR_DEFECTO);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!data) return;
    const p = data.prefs;
    setPrefs({ resumen: p.resumen, actividad: p.actividad, cierre: p.cierre, comida: p.comida ?? 1, anticipacion: p.anticipacion === 15 ? 15 : 0, canal: p.canal });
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
      p_comida: siguiente.comida,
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
    <>
      <Grupo>
        <Bloque className="grid gap-2.5">
          <p className="m-0 text-[17px] font-semibold text-tinta">Dónde recibís los recordatorios</p>
          <PillToggle
            value={prefs.canal}
            onChange={(v) => guardar({ ...prefs, canal: v })}
            options={[
              { value: "app", label: "En la app" },
              { value: "whatsapp", label: "Por WhatsApp" },
            ]}
          />
          <p className="m-0 text-base leading-relaxed text-tinta-suave">
            {enApp ? "Te llegan a este teléfono. Si en unos días no abrís la app, vuelven por WhatsApp." : "Te llegan solo por WhatsApp; la app no avisa."}
          </p>
        </Bloque>
        {enApp && (
          <>
            <FilaInterruptor titulo="Resumen de la mañana" detalle="A las 7:30 a.m., las actividades del día en un vistazo." checked={prefs.resumen} onChange={(v) => guardar({ ...prefs, resumen: v })} />
            <FilaInterruptor titulo="A la hora de cada actividad" detalle="Con «Empezar» y «En 30 min» en el mismo aviso." checked={prefs.actividad} onChange={(v) => guardar({ ...prefs, actividad: v })}>
              {prefs.actividad && (
                <PillToggle
                  value={String(prefs.anticipacion) as "0" | "15"}
                  onChange={(v) => guardar({ ...prefs, anticipacion: v === "15" ? 15 : 0 })}
                  options={[
                    { value: "0", label: "A la hora" },
                    { value: "15", label: "15 minutos antes" },
                  ]}
                />
              )}
            </FilaInterruptor>
            <FilaInterruptor titulo="Cierre del día" detalle="A las 7:00 p.m., qué dejar a mano para mañana y lo que quedó por anotar." checked={prefs.cierre} onChange={(v) => guardar({ ...prefs, cierre: v })} />
            <FilaInterruptor titulo="Comida y agua" detalle="Un recordatorio para anotar cuánto comió y los vasos de agua. Si ya está anotado, no suena." checked={prefs.comida > 0} onChange={(v) => guardar({ ...prefs, comida: v ? 1 : 0 })}>
              {prefs.comida > 0 && (
                <PillToggle
                  value={String(prefs.comida) as "1" | "2"}
                  onChange={(v) => guardar({ ...prefs, comida: v === "2" ? 2 : 1 })}
                  options={[
                    { value: "1", label: "1:30 p.m." },
                    { value: "2", label: "1:30 y 8:00 p.m." },
                  ]}
                />
              )}
            </FilaInterruptor>
          </>
        )}
        {participantes.map((p) => (
          <FilaInterruptor
            key={p.patient_id}
            titulo={`Avisos en el teléfono de ${p.nombre.split(" ")[0]}`}
            detalle="Si usa la app en su teléfono: un aviso simple a la hora de cada actividad, y qué preparar."
            checked={p.activo}
            onChange={(v) => guardarParticipante(p.patient_id, v)}
          />
        ))}
      </Grupo>
      {error && <p className="m-0 text-base text-alerta-texto">{error}</p>}
    </>
  );
}
