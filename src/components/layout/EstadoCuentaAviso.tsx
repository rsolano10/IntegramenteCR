import { useState } from "react";
import type { MyPatient } from "../../lib/useMyPatient";
import { iniciarCompra } from "../../lib/pagos";
import { waEquipo } from "../../lib/whatsapp";
import { BotonWhatsApp } from "../ui/BotonWhatsApp";

// Avisos según el estado de la cuenta (Fase 4.1), arriba del contenido de
// la familia o del participante. Nunca bloquean la app (salvo el rechazo):
// el seguimiento al terminar la demo lo hace la clínica a mano.

function diasRestantes(fin: string | null): number {
  if (!fin) return 0;
  return Math.max(0, Math.ceil((new Date(fin).getTime() - Date.now()) / 86_400_000));
}

// Regla de la app: los avisos de la cuenta van solo en Hoy y siempre se
// pueden cerrar con la ✕. Lo cerrado queda guardado en este dispositivo,
// con una clave por aviso: la cuenta regresiva de la semana gratis lleva los
// días en la clave, así vuelve al día siguiente con el número nuevo (y el
// último día no se pierde); los demás, cerrados, no vuelven.
function useCerrado(clave: string): [boolean, () => void] {
  const [cerrado, setCerrado] = useState(() => {
    try {
      return localStorage.getItem(clave) === "1";
    } catch {
      return false;
    }
  });
  const cerrar = () => {
    setCerrado(true);
    try {
      localStorage.setItem(clave, "1");
    } catch {
      // Sin almacenamiento: queda cerrado hasta recargar.
    }
  };
  return [cerrado, cerrar];
}

function BotonCerrar({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Cerrar este aviso"
      className="shrink-0 -my-2.5 -mr-2 w-14 h-14 inline-flex items-center justify-center rounded-full border-0 bg-transparent text-tinta-suave cursor-pointer hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-verde-profundo"
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}

export function AvisoEstadoCuenta({ patient, nombreCuenta }: { patient: MyPatient; nombreCuenta: string }) {
  const [abriendo, setAbriendo] = useState(false);
  const n = diasRestantes(patient.demo_fin);
  // La clave de la revisión es la de siempre: quien ya lo cerró no lo vuelve a ver.
  const clave =
    patient.estado_cuenta === "pendiente_aprobacion"
      ? `im-aviso-revision-cerrado:${patient.id}`
      : patient.estado_cuenta === "en_demo"
        ? `im-aviso-demo-cerrado:${patient.id}:${n}`
        : `im-aviso-demo-fin-cerrado:${patient.id}`;
  const [cerrado, cerrar] = useCerrado(clave);
  const comprar = async () => {
    setAbriendo(true);
    try {
      await iniciarCompra({ nombreCuenta, nombrePaciente: patient.nombre, programa: patient.modalidad === "orientado" ? "orientado" : "autoguiado" });
    } finally {
      setAbriendo(false);
    }
  };
  const boton = (texto: string) => (
    <button
      type="button"
      onClick={comprar}
      disabled={abriendo}
      className="shrink-0 inline-flex items-center justify-center min-h-11 px-5 rounded-full bg-verde-profundo text-white font-semibold text-base border-0 cursor-pointer hover:bg-tinta disabled:opacity-60"
    >
      {texto}
    </button>
  );
  const caja = "rounded-3xl px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center gap-3";

  switch (patient.estado_cuenta) {
    case "pendiente_aprobacion":
      if (!patient.tiene_plan_visible || cerrado) return null;
      return (
        <div className="relative rounded-3xl pl-5 pr-14 py-4 mb-6 bg-verde-tenue border border-borde">
          <p className="m-0 text-base font-semibold text-tinta">Estamos revisando tu cuenta</p>
          <p className="m-0 mt-0.5 text-base leading-relaxed text-tinta-suave">
            Normalmente tarda un día hábil. Cuando la aprobemos te avisamos por WhatsApp o por correo, y empieza tu semana gratis. Mientras tanto, conocé la app con estas actividades de bienvenida.
          </p>
          <div className="absolute top-3.5 right-3.5">
            <BotonCerrar onClick={cerrar} />
          </div>
        </div>
      );
    case "en_demo": {
      if (cerrado) return null;
      return (
        // En una sola línea: que no le robe lugar a lo del día.
        <div className="rounded-2xl pl-4 pr-2 py-2 mb-5 flex items-center gap-2.5 bg-fila-calida border border-mostaza-vital">
          <p className="m-0 flex-1 text-base leading-snug font-semibold text-tinta">
            Semana gratis: {n <= 1 ? "último día" : `te quedan ${n} días`}
          </p>
          <button
            type="button"
            onClick={comprar}
            disabled={abriendo}
            className="shrink-0 inline-flex items-center justify-center min-h-11 px-4 rounded-full bg-verde-profundo text-white font-semibold text-base border-0 cursor-pointer hover:bg-tinta disabled:opacity-60"
          >
            Activar
          </button>
          <BotonCerrar onClick={cerrar} />
        </div>
      );
    }
    case "demo_finalizada":
      if (cerrado) return null;
      return (
        <div className={`${caja} relative pr-14 bg-white border-[1.5px] border-verde-serenidad`}>
          <div className="absolute top-4 right-3.5">
            <BotonCerrar onClick={cerrar} />
          </div>
          <div className="flex-1">
            <p className="m-0 text-base font-semibold text-tinta">Terminó tu semana gratis</p>
            <p className="m-0 mt-0.5 text-base text-tinta-suave">¿Seguimos? Activá tu programa o escribinos con tus dudas.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {boton("Activar mi programa")}
            <BotonWhatsApp href={waEquipo("Terminó mi semana gratis y tengo una consulta.", patient.nombre)} />
          </div>
        </div>
      );
    default:
      return null;
  }
}

export function CuentaRechazada({ patient }: { patient: MyPatient }) {
  return (
    <div className="max-w-[560px] mx-auto pt-4 pb-16">
      <h1 className="font-serif font-normal text-[26px] sm:text-[30px] leading-tight m-0 mb-3">Revisamos la solicitud de {patient.nombre}</h1>
      <p className="m-0 mb-5 text-[16px] leading-relaxed text-tinta-suave">
        Gracias por confiar en IntegraMente. Por ahora no podemos habilitar esta cuenta. El equipo te dejó este mensaje:
      </p>
      {patient.rechazo_motivo && (
        <div className="bg-white border border-borde border-l-4 border-l-verde-serenidad rounded-3xl p-5 mb-6">
          <p className="m-0 text-[16px] leading-relaxed text-tinta whitespace-pre-wrap">{patient.rechazo_motivo}</p>
        </div>
      )}
      <div className="bg-campo border border-borde-suave rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <p className="m-0 flex-1 text-base leading-relaxed text-tinta-suave">¿Querés conversarlo? Con gusto vemos otras alternativas.</p>
        <BotonWhatsApp href={waEquipo("Quisiera conversar sobre la revisión de mi solicitud.", patient.nombre)} />
      </div>
    </div>
  );
}
