import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import type { MyPatient } from "../../lib/useMyPatient";
import { useAvisosCuenta, type AvisoCuenta } from "../../lib/avisosCuenta";
import { usePendingReviews } from "../../lib/usePlan";
import { useFocoAtrapado } from "../../lib/useFocoAtrapado";
import { iniciarCompra } from "../../lib/pagos";
import { waEquipo } from "../../lib/whatsapp";
import { BotonWhatsApp } from "./BotonWhatsApp";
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
  const { data: porEvaluar } = usePendingReviews(patient?.id);
  const { activos, nuevos, marcarVistos, quitar } = useAvisosCuenta(patient, porEvaluar ?? []);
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
  pausa: {
    fondo: "bg-pastilla-fondo text-tinta-suave",
    trazo: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M10 9v6M14 9v6" />
      </>
    ),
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
        <p className="m-0 text-base leading-relaxed text-tinta-suave">{aviso.detalle}</p>
        {(aviso.tipo === "demo" || aviso.tipo === "demo_ultimo" || aviso.tipo === "demo_fin") && (
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={comprar} disabled={abriendo} className={claseBoton}>
              {aviso.tipo === "demo_fin" ? "Activar mi programa" : "Activar"}
            </button>
            {aviso.tipo === "demo_fin" && <BotonWhatsApp variant="outline" href={waEquipo("Terminó mi semana gratis y tengo una consulta.", patient.nombre)} />}
          </div>
        )}
        {aviso.tipo === "evaluar" && aviso.planId && (
          <div className="mt-2">
            <Link to={`/app/revision?plan=${aviso.planId}`} onClick={onIr} className={`${claseBoton} no-underline`}>
              Evaluar la semana
            </Link>
          </div>
        )}
        {aviso.tipo === "pausa" && (
          <div className="mt-2">
            <BotonWhatsApp href={waEquipo("Queremos retomar el programa.", patient.nombre)}>Retomar por WhatsApp</BotonWhatsApp>
          </div>
        )}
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
