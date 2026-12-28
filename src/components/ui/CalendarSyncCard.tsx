import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { Button } from "./Button";
import { esNativa, plataforma } from "../../lib/plataforma";
import { activarCalendario, calendarioActivo, desactivarCalendario, type ResultadoCalendario } from "../../lib/integracionesNativas";

// The .ics feed itself lives in supabase/functions/calendar-feed — these
// components just surface the subscribe link. `calendar_feed_token` is
// covered by the existing "patients: linked read" RLS policy.
function useCalendarUrls(patientId: string) {
  const { data: token, isFetching, refetch } = useQuery({
    queryKey: ["calendar-feed-token", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("patients").select("calendar_feed_token").eq("id", patientId).single();
      if (error) throw error;
      if (!data.calendar_feed_token) throw new Error("Sin enlace del calendario");
      return data.calendar_feed_token as string;
    },
    // Sin conexión falla enseguida (en vez de quedar en pausa): así se puede
    // decir qué pasó y ofrecer Reintentar.
    retry: 1,
    networkMode: "always",
  });
  if (!token) return { urls: null, cargando: isFetching, reintentar: refetch };
  const httpsUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/calendar-feed?token=${token}`;
  // webcal:// opens the phone's own "add subscription" screen directly
  // instead of downloading a file — same live feed, different scheme.
  return { urls: { httpsUrl, webcalUrl: httpsUrl.replace(/^https:\/\//, "webcal://") }, cargando: false, reintentar: refetch };
}

interface AccionesProps {
  patientId: string;
  onAdded?: () => void;
}

// En la app instalable, el calendario del propio teléfono (sin suscripción
// ni enlaces); en la web, la suscripción al calendario de la clínica.
export const CalendarSyncActions: (props: AccionesProps) => React.ReactElement = esNativa ? CalendarioTelefono : CalendarSyncActionsWeb;

function CalendarioTelefono({ onAdded }: AccionesProps) {
  const [activo, setActivo] = useState(calendarioActivo);
  const [resultado, setResultado] = useState<ResultadoCalendario | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function agregar() {
    setOcupado(true);
    const r = await activarCalendario();
    setOcupado(false);
    setResultado(r);
    if (r === "listo") {
      setActivo(true);
      onAdded?.();
    }
  }

  async function quitar() {
    setOcupado(true);
    await desactivarCalendario();
    setOcupado(false);
    setResultado(null);
    setActivo(false);
  }

  const rutaPermiso = plataforma === "ios" ? "Ajustes → IntegraMente → Calendarios" : "Ajustes → Aplicaciones → IntegraMente → Permisos → Calendario";
  return (
    <div className="grid gap-3">
      {activo ? (
        <>
          <p className="m-0 text-base leading-relaxed text-tinta" role="status">
            Están en el calendario «IntegraMente» de tu teléfono y se actualizan solas cuando cambia el plan.
          </p>
          <div>
            <Button variant="secondary" dense onClick={quitar} disabled={ocupado}>
              Quitar del calendario
            </Button>
          </div>
        </>
      ) : (
        <>
          <div>
            <Button onClick={agregar} disabled={ocupado}>
              {ocupado ? "Agregando…" : "Agregar a mi calendario"}
            </Button>
          </div>
          {resultado === "sin-permiso" && (
            <p className="m-0 text-base leading-relaxed text-tinta" role="alert">
              El teléfono no dio permiso para usar el calendario. Si querés agregarlas, permitilo en {rutaPermiso} y volvé a tocar el botón.
            </p>
          )}
          {resultado === "error" && (
            <p className="m-0 text-base leading-relaxed text-tinta" role="alert">
              No pudimos agregarlas. Probá de nuevo en un rato.
            </p>
          )}
        </>
      )}
      <p className="m-0 text-base leading-relaxed text-tinta-tenue">Se agregan las actividades que tienen hora. Los avisos siguen llegando desde la app.</p>
    </div>
  );
}

function CalendarSyncActionsWeb({ patientId, onAdded }: AccionesProps) {
  const { urls, cargando, reintentar } = useCalendarUrls(patientId);
  const [copied, setCopied] = useState(false);
  const zona = useRef<HTMLDivElement>(null);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(urls!.httpsUrl);
      setCopied(true);
      onAdded?.();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be denied — nothing else to do.
    }
  }

  // La misma zona en los tres estados: al reintentar, el botón desaparece y
  // el foco queda acá en vez de perderse.
  return (
    <div ref={zona} tabIndex={-1} className="grid gap-3 outline-none">
      {urls ? (
        <>
          <div className="flex gap-2.5 flex-wrap">
            {/* Button only routes internally (`to`) — a webcal:// href stays an
                <a>, styled exactly like the "principal" Button. */}
            <a
              href={urls.webcalUrl}
              onClick={onAdded}
              className="inline-flex items-center justify-center rounded-full font-sans font-semibold transition-colors cursor-pointer min-h-[48px] px-5 text-base bg-verde-profundo text-white hover:bg-tinta no-underline"
            >
              Agregar a mi calendario
            </a>
            <Button variant="secondary" dense onClick={copyLink}>
              {copied ? "¡Copiado!" : "Copiar enlace"}
            </Button>
          </div>
          <p className="m-0 text-base leading-relaxed text-tinta-tenue">
            Se agregan las actividades que tienen hora, con un aviso a esa hora.
            {!esNativa && " En Google Calendar desde la computadora, pegá el enlace en «Otros calendarios → Desde URL»."}
          </p>
        </>
      ) : cargando ? (
        <p role="status" className="m-0 flex min-h-12 items-center gap-3 rounded-full bg-seccion-fria px-5 text-base font-semibold text-tinta">
          <span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-full border-[2.5px] border-verde-profundo border-t-transparent motion-safe:animate-spin" />
          Preparando tu calendario…
        </p>
      ) : (
        <div role="alert" className="grid justify-items-start gap-3 rounded-fila border border-riesgo-borde bg-aviso p-4">
          <div>
            <p className="m-0 text-base font-semibold text-tinta">No pudimos preparar el calendario</p>
            <p className="m-0 mt-1 text-base leading-relaxed text-tinta-suave">Revisá tu conexión y probá de nuevo. La semana ya está guardada.</p>
          </div>
          <Button
            dense
            onClick={() => {
              zona.current?.focus({ preventScroll: true });
              reintentar();
            }}
          >
            Reintentar
          </Button>
        </div>
      )}
    </div>
  );
}

export function CalendarIllustration() {
  return (
    <div aria-hidden="true" className="w-16 h-16 rounded-2xl bg-verde-tenue border border-borde flex flex-col overflow-hidden mb-4">
      <div className="h-4 bg-verde-serenidad" />
      <div className="flex-1 grid grid-cols-3 gap-1 p-1.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className={`rounded-sm ${i === 4 ? "bg-mostaza-vital" : "bg-beige-serenidad"}`} />
        ))}
      </div>
    </div>
  );
}

// Inline variant — the participant's avatar menu (ParticipantShell).
export function CalendarSyncCard({ patientId }: { patientId: string }) {
  return (
    <div className="border-[1.5px] border-verde-serenidad bg-verde-tenue rounded-fila p-4.5">
      <p className="m-0 mb-1 text-base font-semibold text-verde-profundo">Avisos en tu teléfono</p>
      <p className="m-0 mb-3 text-base leading-relaxed text-tinta">
        Agregá el plan a tu calendario para recibir un aviso a la hora exacta de cada actividad.
      </p>
      <CalendarSyncActions patientId={patientId} />
    </div>
  );
}
