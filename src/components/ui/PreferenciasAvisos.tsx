import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePreferenciasAvisos, type Participante } from "../../lib/usePreferenciasAvisos";
import { supabase } from "../../lib/supabase";
import { esNativa } from "../../lib/plataforma";
import { leerPreferencias, pedirReprogramarAvisos } from "../../lib/avisosLocales";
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
    setPrefs(leerPreferencias(p));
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
      // Sin tocarla, la comida sigue en automático (objetivo de nutrición).
      p_comida: siguiente.comida === anterior.comida ? null : siguiente.comida,
      p_silencio_desde: siguiente.silencio_desde,
      p_silencio_hasta: siguiente.silencio_hasta,
      p_cierre_hora: siguiente.cierre_hora,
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
            {enApp
              ? "Como mucho cuatro por día. Si pasan unos días sin abrir la app, te avisamos menos."
              : "Un solo mensaje por día, a las 8:00 a.m., con la próxima actividad. La app no avisa. Para recibirlos, «Recordatorios por WhatsApp» tiene que estar encendido."}
          </p>
        </Bloque>
        {enApp && (
          <>
            <FilaInterruptor titulo="Resumen de la mañana" detalle="A las 7:30 a.m., solo si hay actividades sin hora." checked={prefs.resumen} onChange={(v) => guardar({ ...prefs, resumen: v })} />
            <FilaInterruptor titulo="Las actividades del día" detalle="Hasta tres, cada una a su hora. Si hay más, un aviso para la mañana, otro para la tarde y otro para la noche." checked={prefs.actividad} onChange={(v) => guardar({ ...prefs, actividad: v })}>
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
            <FilaInterruptor titulo="Cierre del día" detalle="Qué dejar a mano para mañana y lo que quedó por anotar." checked={prefs.cierre} onChange={(v) => guardar({ ...prefs, cierre: v })}>
              {prefs.cierre && (
                <PillToggle
                  value={String(prefs.cierre_hora)}
                  onChange={(v) => guardar({ ...prefs, cierre_hora: Number(v), silencio_desde: Math.max(prefs.silencio_desde, Number(v) + 1) })}
                  options={[18, 19, 20].map((h) => ({ value: String(h), label: `${h - 12} p.m.` }))}
                />
              )}
            </FilaInterruptor>
            <FilaInterruptor titulo="Comida y agua" detalle="Un recordatorio para anotar cuánto comió y los vasos de agua. Si ya está anotado, no suena. Con menú de Nutrición, llega solo al completar las comidas del día." checked={prefs.comida > 0} onChange={(v) => guardar({ ...prefs, comida: v ? 1 : 0 })}>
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
            <Bloque className="grid gap-2.5">
              <p className="m-0 text-[17px] font-semibold text-tinta">Horas de silencio</p>
              <p className="m-0 text-base leading-relaxed text-tinta-suave">En ese rato no suena nada, salvo si la persona que acompañás toca «Necesito ayuda».</p>
              <p className="m-0 text-base text-tinta">Desde las</p>
              <PillToggle
                value={String(prefs.silencio_desde)}
                onChange={(v) => guardar({ ...prefs, silencio_desde: Number(v), cierre_hora: Math.min(prefs.cierre_hora, Number(v) - 1) })}
                options={[20, 21, 22].map((h) => ({ value: String(h), label: `${h - 12} p.m.` }))}
              />
              <p className="m-0 text-base text-tinta">Hasta las</p>
              <PillToggle value={String(prefs.silencio_hasta)} onChange={(v) => guardar({ ...prefs, silencio_hasta: Number(v) })} options={[6, 7, 8].map((h) => ({ value: String(h), label: `${h} a.m.` }))} />
            </Bloque>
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
