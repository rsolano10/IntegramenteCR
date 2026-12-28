import { useState } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { CalendarIllustration, CalendarSyncActions } from "./CalendarSyncCard";
import { marcarCalendarioSuscrito, marcarSemanaVista } from "../../lib/calendarPrompt";
import type { PlanDay } from "../../lib/mockData";
import { esNativa } from "../../lib/plataforma";
import { useEstadoAvisos } from "../../lib/useEstadoAvisos";
import type { EstadoAvisos } from "../../lib/avisosLocales";

// Cada vez que la clínica publica una semana nueva: un resumen de lo que
// trae y la opción de sumarla al calendario del teléfono. Deja de aparecer
// para siempre en cuanto la persona agrega el calendario (la suscripción
// trae las semanas siguientes sola); "Ahora no" solo la cierra hasta la
// próxima semana. También disponible desde el menú del nombre.
// En la app instalable no se ofrece el calendario: el teléfono ya avisa
// solo. Ahí la hoja aparece una única vez, para pedir el permiso de avisos
// en el momento justo (ver FamiliarShell).
export function NuevaSemanaModal(props: {
  userId: string;
  planId: string;
  patientId: string;
  patientNombre: string;
  plan: PlanDay[];
  onClose: () => void;
}) {
  return esNativa ? <NuevaSemanaApp {...props} /> : <NuevaSemanaWeb {...props} />;
}

function resumen(plan: PlanDay[]) {
  const total = plan.reduce((n, d) => n + d.tasks.length, 0);
  const conHora = plan.reduce((n, d) => n + d.tasks.filter((t) => t.hora).length, 0);
  const dias = plan.filter((d) => d.tasks.length > 0).length;
  return { total, conHora, dias, texto: `${total} ${total === 1 ? "actividad" : "actividades"} repartidas en ${dias} ${dias === 1 ? "día" : "días"}.` };
}

function NuevaSemanaApp({
  userId,
  planId,
  patientNombre,
  plan,
  onClose,
}: {
  userId: string;
  planId: string;
  patientNombre: string;
  plan: PlanDay[];
  onClose: () => void;
}) {
  const { activar } = useEstadoAvisos();
  const [resultado, setResultado] = useState<EstadoAvisos | null | "pidiendo">(null);
  const { texto } = resumen(plan);

  function cerrar() {
    marcarSemanaVista(userId, planId);
    onClose();
  }

  return (
    <Modal onClose={cerrar}>
      <CampanaIlustracion />
      <p className="m-0 mb-1 text-base text-verde-profundo font-semibold">Semana nueva</p>
      <h2 data-foco-inicial tabIndex={-1} className="font-serif font-normal text-seccion sm:text-titulo leading-tight m-0 mb-2 text-balance outline-none">La semana de {patientNombre.split(" ")[0]} ya está lista</h2>
      <p className="m-0 mb-5 text-base leading-relaxed text-tinta-suave">
        {texto} ¿Te avisamos en este teléfono? A la hora de cada actividad, con un resumen en la mañana y lo que hay que preparar en la noche.
      </p>
      {resultado === "activos" ? (
        <>
          <div className="rounded-fila bg-fila-fria border border-borde-suave p-4 mb-4">
            <p className="m-0 text-base font-semibold text-semaforo-verde-texto">✓ Listo</p>
            <p className="m-0 mt-0.5 text-base text-tinta-suave">Te vamos a avisar a la hora de cada actividad, también en las próximas semanas.</p>
          </div>
          <Button variant="principal" fullWidth onClick={cerrar}>Ver la semana</Button>
        </>
      ) : resultado === "bloqueados" || resultado === "sin-pedir" ? (
        <>
          <div className="rounded-fila bg-campo border border-borde-suave p-4 mb-4">
            <p className="m-0 text-base leading-relaxed text-tinta-suave">
              Quedaron apagados. Si cambiás de idea, activalos en Ajustes del teléfono → IntegraMente → Notificaciones.
            </p>
          </div>
          <Button variant="principal" fullWidth onClick={cerrar}>Ver la semana</Button>
        </>
      ) : (
        <div className="grid gap-2.5">
          <Button
            variant="principal"
            fullWidth
            disabled={resultado === "pidiendo"}
            onClick={async () => {
              setResultado("pidiendo");
              setResultado(await activar());
            }}
          >
            Sí, avisame
          </Button>
          <Button variant="secondary" fullWidth onClick={cerrar}>
            Ahora no
          </Button>
          <p className="m-0 mt-1 text-center text-base text-tinta-tenue">Podés cambiarlo cuando quieras en Mi cuenta → Avisos.</p>
        </div>
      )}
    </Modal>
  );
}

function CampanaIlustracion() {
  return (
    <div aria-hidden="true" className="w-16 h-16 rounded-fila bg-verde-tenue border border-borde flex items-center justify-center mb-4 text-verde-profundo">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" />
        <path d="M10 19a2 2 0 0 0 4 0" />
        <circle cx="18.5" cy="5" r="2.2" fill="#f3c272" stroke="none" />
      </svg>
    </div>
  );
}

function NuevaSemanaWeb({
  userId,
  planId,
  patientId,
  patientNombre,
  plan,
  onClose,
}: {
  userId: string;
  planId: string;
  patientId: string;
  patientNombre: string;
  plan: PlanDay[];
  onClose: () => void;
}) {
  const [agregado, setAgregado] = useState(false);
  const { total, conHora, dias } = resumen(plan);

  function cerrar() {
    marcarSemanaVista(userId, planId);
    onClose();
  }

  return (
    <Modal onClose={cerrar}>
      <CalendarIllustration />
      <p className="m-0 mb-1 text-base text-verde-profundo font-semibold">Semana nueva</p>
      <h2 data-foco-inicial tabIndex={-1} className="font-serif font-normal text-seccion sm:text-titulo leading-tight m-0 mb-2 text-balance outline-none">La semana de {patientNombre.split(" ")[0]} ya está lista</h2>
      <p className="m-0 mb-5 text-base leading-relaxed text-tinta-suave">
        {total} {total === 1 ? "actividad" : "actividades"} repartidas en {dias} {dias === 1 ? "día" : "días"}.
        {conHora > 0 && !agregado && " ¿Querés recibir un aviso en tu teléfono a la hora de cada una?"}
      </p>

      {agregado ? (
        <div className="rounded-fila bg-fila-fria border border-borde-suave p-4 mb-4">
          <p className="m-0 text-base font-semibold text-semaforo-verde-texto">✓ Listo</p>
          <p className="m-0 mt-0.5 text-base text-tinta-suave">Las próximas semanas se van a sumar solas a tu calendario.</p>
        </div>
      ) : (
        <div className="mb-4">
          <CalendarSyncActions
            patientId={patientId}
            onAdded={() => {
              marcarCalendarioSuscrito(userId);
              setAgregado(true);
            }}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-borde-suave">
        <p className="m-0 text-base text-tinta-tenue">Podés hacerlo después desde el menú con tu nombre.</p>
        <div className="flex flex-1 items-center justify-between gap-3 sm:flex-none">
          {!agregado && (
            <button
              type="button"
              onClick={() => {
                marcarCalendarioSuscrito(userId);
                cerrar();
              }}
              className="min-h-11 px-1 text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer bg-transparent border-none"
            >
              Ya lo tengo
            </button>
          )}
          <Button variant={agregado ? "principal" : "secondary"} dense onClick={cerrar}>
            {agregado ? "Ver la semana" : "Ahora no"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
