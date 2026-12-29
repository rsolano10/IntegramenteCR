import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import type { MyPatient } from "../../lib/useMyPatient";
import { useAvisosCuenta, type AvisoCuenta } from "../../lib/avisosCuenta";
import { useFuentesAvisos } from "../../lib/useFuentesAvisos";
import { useEstadoAvisos } from "../../lib/useEstadoAvisos";
import { useFocoAtrapado } from "../../lib/useFocoAtrapado";
import { sinCortarHora } from "../../lib/cita";
import { rutaNutricion } from "../../lib/areas";
import { iniciarCompra } from "../../lib/pagos";
import { waEquipo } from "../../lib/whatsapp";
import { BotonWhatsApp } from "./BotonWhatsApp";
import { BotonesCita } from "../nutricion/BotonesCita";
import { PesoDelMes } from "../nutricion/PesoDelMes";
import { FORMA_GOTA } from "../pagina/Ajustes";

// La campana del encabezado, a la izquierda de la cuenta: los avisos de la
// cuenta (semana gratis, revisión, fin de la prueba) sin ocupar lugar en
// Hoy ni en Mi semana.
//   - El numerito cuenta los avisos nuevos (mostaza, no rojo: la marca es
//     calma). Se apaga al abrir; lo abierto queda marcado como «Nuevo»
//     mientras el panel está abierto.
//   - Computadora: desplegable bajo la campana. Celular: hoja desde abajo,
//     al alcance del pulgar (como el menú de la cuenta).
//   - Ventana accesible: foco adentro, Esc cierra y el foco vuelve a la campana.
export function CampanaAvisos({ patient, nombreCuenta }: { patient: MyPatient | null | undefined; nombreCuenta: string }) {
  const fuentes = useFuentesAvisos(patient);
  const { activos, nuevos, marcarVistos, quitar } = useAvisosCuenta(patient, fuentes);
  const [open, setOpen] = useState(false);
  const [ancho, setAncho] = useState(false);
  // Los que eran nuevos al abrir: conservan su marca mientras el panel está abierto.
  const [nuevosAlAbrir, setNuevosAlAbrir] = useState<string[]>([]);
  const hojaRef = useRef<HTMLDivElement>(null);
  const desplegableRef = useRef<HTMLDivElement>(null);
  const tituloId = useId();
  useFocoAtrapado(hojaRef, open && !ancho);
  useFocoAtrapado(desplegableRef, open && ancho);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const abrir = () => {
    if (open) return setOpen(false);
    setAncho(window.matchMedia("(min-width: 640px)").matches);
    setNuevosAlAbrir(nuevos.map((a) => a.id));
    setOpen(true);
    marcarVistos();
  };

  // Un aviso del teléfono sobre la cuenta (la semana gratis) abre la app con
  // la campana desplegada: ?avisos=1.
  const [params, setParams] = useSearchParams();
  const pedida = params.get("avisos") === "1" && activos.length > 0;
  useEffect(() => {
    if (!pedida) return;
    setParams(
      (p) => {
        p.delete("avisos");
        return p;
      },
      { replace: true },
    );
    setAncho(window.matchMedia("(min-width: 640px)").matches);
    setOpen(true);
    marcarVistos();
  }, [pedida, setParams, marcarVistos]);

  const n = nuevos.length;
  const etiqueta = n === 0 ? "Avisos, ninguno nuevo" : n === 1 ? "Avisos, 1 nuevo" : `Avisos, ${n} nuevos`;

  const panel = (enHoja: boolean) => (
    <>
      <div className={`flex items-center justify-between gap-3 ${enHoja ? "px-5 pt-2" : "px-5 pt-4"} pb-3`}>
        <h2 id={tituloId} className="m-0 font-serif font-normal text-[24px] leading-tight text-tinta">
          Avisos
        </h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="min-h-11 px-3 -mr-2 rounded-full border-0 bg-transparent font-sans text-base font-semibold text-verde-profundo cursor-pointer hover:bg-verde-tenue"
        >
          Cerrar
        </button>
      </div>
      {activos.length === 0 ? (
        <AlDia />
      ) : (
        <ul className={`list-none m-0 grid gap-3 ${enHoja ? "px-4" : "px-3"} pb-4 max-h-[min(70vh,520px)] overflow-y-auto overscroll-contain`}>
          {activos.map((a) => (
            <li key={a.id}>
              <TarjetaAviso aviso={a} nuevo={nuevosAlAbrir.includes(a.id)} patient={patient!} nombreCuenta={nombreCuenta} onQuitar={() => quitar(a)} onIr={() => setOpen(false)} />
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={abrir}
        aria-label={etiqueta}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tour="avisos"
        className="relative w-[52px] h-[52px] inline-flex items-center justify-center rounded-full border-[1.5px] border-borde bg-white text-verde-profundo cursor-pointer hover:border-verde-serenidad focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
          <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
        </svg>
        {n > 0 && (
          <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-6 h-6 px-1.5 rounded-full bg-mostaza-vital text-tinta text-[14px] font-bold leading-6 text-center ring-2 ring-fondo-papel">
            {n > 9 ? "9+" : n}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Computadora: desplegable. */}
          <button type="button" aria-label="Cerrar avisos" tabIndex={-1} onClick={() => setOpen(false)} className="hidden sm:block fixed inset-0 z-30 cursor-default border-none bg-transparent p-0" />
          <div
            ref={desplegableRef}
            role="dialog"
            aria-labelledby={tituloId}
            className="hidden sm:block absolute right-0 top-[calc(100%+10px)] z-40 w-[380px] bg-white border border-borde rounded-[22px] shadow-elevada overflow-hidden"
          >
            {panel(false)}
          </div>
          {/* Celular: hoja desde abajo (al body: el encabezado desenfocado encerraría lo fijo). */}
          {createPortal(
            <div className="sm:hidden fixed inset-0 z-50">
              <button type="button" aria-label="Cerrar avisos" tabIndex={-1} onClick={() => setOpen(false)} className="absolute inset-0 border-none bg-tinta/40 p-0 cursor-default" />
              <div ref={hojaRef} role="dialog" aria-modal="true" aria-labelledby={tituloId} className="hoja-menu fixed bottom-0 inset-x-0 bg-white rounded-t-[28px] shadow-elevada overflow-hidden pb-3">
                <span aria-hidden="true" className="block mx-auto mt-2.5 mb-1 w-10 h-1.5 rounded-full bg-borde" />
                {panel(true)}
              </div>
            </div>,
            document.body,
          )}
        </>
      )}
    </div>
  );
}

const ICONO: Record<AvisoCuenta["tipo"], { fondo: string; trazo: React.ReactNode }> = {
  revision: {
    fondo: "bg-seccion-fria text-verde-profundo",
    trazo: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4l2.5 2" />
      </>
    ),
  },
  demo: {
    fondo: "bg-aviso text-aviso-texto",
    trazo: (
      <>
        <rect x="4.5" y="5.5" width="15" height="14" rx="3" />
        <path d="M4.5 10h15M9 3.5v4M15 3.5v4" />
        <path d="m9.5 14.5 1.8 1.8 3.4-3.6" />
      </>
    ),
  },
  demo_ultimo: {
    fondo: "bg-mostaza-vital text-tinta",
    trazo: (
      <>
        <circle cx="12" cy="13" r="7" />
        <path d="M12 9.5V13l2.2 1.6M9.5 3.5h5" />
      </>
    ),
  },
  evaluar: {
    fondo: "bg-seccion-fria text-verde-profundo",
    trazo: (
      <>
        <rect x="5.5" y="4.5" width="13" height="16" rx="2.5" />
        <path d="M9 4.5V3.5h6v1M8.8 11.5l1.6 1.6 3-3.2M9 16.5h6" />
      </>
    ),
  },
  dia_comida: {
    fondo: "bg-mostaza-vital text-tinta",
    trazo: <path d="M8 3.5v5.2a2.6 2.6 0 0 1-5.2 0V3.5M5.4 3.5v17M18.5 20.5v-17c-2.6 1.5-4 4.6-4 8.5v2h4" />,
  },
  cita: {
    fondo: "bg-seccion-fria text-verde-profundo",
    trazo: <path d="M5 6h14v13.5H5V6ZM5 10h14M9 3.8v4M15 3.8v4" />,
  },
  peso: {
    fondo: "bg-seccion-fria text-verde-profundo",
    trazo: <path d="M5 5h14v14H5V5ZM8.5 9.5a5 5 0 0 1 7 0L12 12.5" />,
  },
  mensaje: {
    fondo: "bg-seccion-fria text-verde-profundo",
    trazo: (
      <>
        <path d="M5 6h14v10H9l-4 3.5V6z" />
        <path d="M9 10h6M9 13h4" />
      </>
    ),
  },
  semana_nueva: {
    fondo: "bg-aviso text-aviso-texto",
    trazo: (
      <>
        <rect x="4.5" y="5.5" width="15" height="14" rx="3" />
        <path d="M4.5 10h15M9 3.5v4M15 3.5v4" />
        <path d="M12 12.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" />
      </>
    ),
  },
  telefono: {
    fondo: "bg-pastilla-fondo text-tinta-suave",
    trazo: (
      <>
        <rect x="7" y="3" width="10" height="18" rx="2.5" />
        <path d="M11 18h2M4 4l16 16" />
      </>
    ),
  },
  pausa: {
    fondo: "bg-pastilla-fondo text-tinta-suave",
    trazo: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M10 9v6M14 9v6" />
      </>
    ),
  },
  cuestionario: {
    fondo: "bg-aviso text-aviso-texto",
    trazo: (
      <>
        <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
        <path d="M9 9h6M9 13h6M9 17h3" />
      </>
    ),
  },
  preguntas: {
    fondo: "bg-seccion-fria text-verde-profundo",
    trazo: (
      <>
        <path d="M5 5h14v11h-7l-4 3.5V16H5z" />
        <path d="M10.2 9.2a1.9 1.9 0 1 1 2.6 1.8c-.6.2-.8.5-.8 1.1M12 13.8v.1" />
      </>
    ),
  },
  cuidador: {
    fondo: "bg-aviso text-aviso-texto",
    trazo: <path d="M12 19.5s-7-4.3-7-9.3A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.2c0 5-7 9.3-7 9.3z" />,
  },
  demo_fin: {
    fondo: "bg-aviso text-aviso-texto",
    trazo: (
      <>
        <path d="M12 20V11" />
        <path d="M12 13c0-4.5 3.4-7.5 7.5-7.5 0 4.5-3.4 7.5-7.5 7.5z" />
        <path d="M12 11c0-3.8-2.8-6.3-6.5-6.3 0 3.8 2.8 6.3 6.5 6.3z" />
      </>
    ),
  },
};

function TarjetaAviso({ aviso, nuevo, patient, nombreCuenta, onQuitar, onIr }: { aviso: AvisoCuenta; nuevo: boolean; patient: MyPatient; nombreCuenta: string; onQuitar: () => void; onIr: () => void }) {
  const [abriendo, setAbriendo] = useState(false);
  const comprar = async () => {
    setAbriendo(true);
    try {
      await iniciarCompra({ nombreCuenta, nombrePaciente: patient.nombre, programa: patient.modalidad === "orientado" ? "orientado" : "autoguiado" });
    } finally {
      setAbriendo(false);
    }
  };
  const icono = ICONO[aviso.tipo];
  const claseBoton = "inline-flex items-center justify-center min-h-11 px-5 rounded-full bg-verde-profundo text-white font-semibold text-base border-0 cursor-pointer hover:bg-tinta disabled:opacity-60 font-sans";
  return (
    <article className={`relative rounded-[20px] border pl-4 ${aviso.claveQuitar ? "pr-12" : "pr-4"} py-4 flex gap-3.5 ${nuevo ? "bg-fila-calida border-riesgo-borde" : "bg-white border-borde"}`}>
      <span aria-hidden="true" className={`w-11 h-11 shrink-0 ${FORMA_GOTA} ${icono.fondo} inline-flex items-center justify-center`}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {icono.trazo}
        </svg>
      </span>
      <div className="min-w-0 grid gap-1">
        {nuevo && <span className="justify-self-start rounded-full bg-mostaza-vital px-2.5 py-0.5 text-[14px] font-bold text-tinta">Nuevo</span>}
        <h3 className="m-0 text-[17px] font-semibold leading-snug text-tinta">{aviso.titulo}</h3>
        <p className="m-0 text-base leading-relaxed text-tinta-suave">{sinCortarHora(aviso.detalle)}</p>
        {(aviso.tipo === "demo" || aviso.tipo === "demo_ultimo" || aviso.tipo === "demo_fin") && (
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={comprar} disabled={abriendo} className={claseBoton}>
              {aviso.tipo === "demo_fin" ? "Activar mi programa" : "Activar"}
            </button>
          </div>
        )}
        {aviso.tipo === "evaluar" && aviso.planId && (
          <div className="mt-2">
            <Link to={`/app/revision?plan=${aviso.planId}`} onClick={onIr} className={`${claseBoton} no-underline`}>
              Evaluar la semana
            </Link>
          </div>
        )}
        {aviso.tipo === "dia_comida" && aviso.fecha && (
          <div className="mt-2">
            <Link to={`${rutaNutricion("dia", false)}?fecha=${aviso.fecha}`} onClick={onIr} className={`${claseBoton} no-underline`}>
              Evaluar el día
            </Link>
          </div>
        )}
        {aviso.tipo === "cita" && aviso.cita && (
          <div className="mt-2">
            <BotonesCita cita={aviso.cita} nombre={patient.nombre} />
          </div>
        )}
        {aviso.tipo === "peso" && <PesoDelMes patientId={patient.id} pregunta={aviso.detalle} />}
        {aviso.tipo === "pausa" && (
          <div className="mt-2">
            <BotonWhatsApp href={waEquipo("Queremos retomar el programa.", patient.nombre)}>Retomar por WhatsApp</BotonWhatsApp>
          </div>
        )}
        {(aviso.tipo === "mensaje" || aviso.tipo === "semana_nueva") && aviso.planId && (
          <div className="mt-2">
            <Link to={aviso.tipo === "mensaje" ? `/app/resumen?plan=${aviso.planId}` : "/app/plan"} onClick={onIr} className={`${claseBoton} no-underline`}>
              {aviso.tipo === "mensaje" ? "Leer el mensaje" : "Ver la semana"}
            </Link>
          </div>
        )}
        {aviso.tipo === "cuidador" && (
          <div className="mt-2">
            <Link to="/app/cuenta/como-estas" onClick={onIr} className={`${claseBoton} no-underline`}>
              Responder
            </Link>
          </div>
        )}
        {aviso.tipo === "preguntas" && (
          <div className="mt-2">
            <Link to="/app/cuenta/preguntas" onClick={onIr} className={`${claseBoton} no-underline`}>
              Responder
            </Link>
          </div>
        )}
        {aviso.tipo === "cuestionario" && (
          <div className="mt-2">
            <Link to="/app/cuenta/persona#revision-6-meses" onClick={onIr} className={`${claseBoton} no-underline`}>
              Revisar
            </Link>
          </div>
        )}
        {aviso.tipo === "telefono" && !aviso.bloqueados && <ActivarTelefono clase={claseBoton} />}
        {aviso.nota && <p className="m-0 mt-1.5 text-[14px] leading-snug text-tinta-tenue">{aviso.nota}</p>}
      </div>
      {aviso.claveQuitar && (
      <button
        type="button"
        onClick={onQuitar}
        aria-label={`Quitar el aviso «${aviso.titulo}»`}
        className="absolute top-1.5 right-1.5 w-11 h-11 inline-flex items-center justify-center rounded-full border-0 bg-transparent text-tinta-suave cursor-pointer hover:bg-borde-suave/60"
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      )}
    </article>
  );
}

// Sin avisos: las tres gotas del isotipo, tranquilas.
function AlDia() {
  const gota = "M0 0H50A50 50 0 1 1 0 50Z";
  return (
    <div className="px-6 pt-2 pb-7 grid justify-items-center text-center gap-2">
      <svg aria-hidden="true" viewBox="0 0 200 200" width="88" height="88">
        <g transform="rotate(-8 100 100)">
          <path d={gota} transform="translate(104 104) rotate(180) scale(0.92)" fill="#6a969c" />
          <path d={gota} transform="translate(116 104) rotate(-90) scale(0.66)" fill="#ebe6ce" />
          <path d={gota} transform="translate(96 116) rotate(90) scale(0.66)" fill="#f4d096" />
        </g>
      </svg>
      <p className="m-0 font-serif text-[22px] text-tinta">Estás al día</p>
      <p className="m-0 text-base leading-relaxed text-tinta-suave max-w-[26em]">Cuando haya algo de tu cuenta o del programa, te avisamos acá.</p>
    </div>
  );
}

// «Activar»: pide el permiso de avisos del teléfono (al activarse, el aviso se va solo).
function ActivarTelefono({ clase }: { clase: string }) {
  const { activar } = useEstadoAvisos();
  const [pidiendo, setPidiendo] = useState(false);
  return (
    <div className="mt-2">
      <button
        type="button"
        disabled={pidiendo}
        onClick={async () => {
          setPidiendo(true);
          await activar();
          setPidiendo(false);
        }}
        className={clase}
      >
        Activar avisos
      </button>
    </div>
  );
}
