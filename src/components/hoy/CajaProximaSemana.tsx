import { useId, type ReactNode } from "react";

// Caja de la marca para los mensajes de estado de Hoy y Mi semana (día libre,
// próxima semana en preparación, semana en revisión). Es la misma caja que el
// avance del día (CajaAvance): verde con degradé, círculos de fondo y una
// ilustración a la izquierda en lugar del anillo. Así todos los estados se
// ven de la misma familia.
export function CajaMarca({
  etiqueta,
  titulo,
  detalle,
  ilustracion,
  large = false,
  children,
}: {
  etiqueta: string;
  titulo: string;
  detalle: ReactNode;
  ilustracion: (lado: number) => ReactNode;
  large?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const lado = large ? 104 : 88;
  return (
    <section
      className="relative overflow-hidden rounded-[26px] px-5 py-5 sm:px-6 text-white flex items-center gap-4.5"
      style={{ backgroundImage: "linear-gradient(140deg, #4f7d83 0%, #3f6a70 55%, #2f5459 100%)" }}
      aria-labelledby={id}
    >
      <span aria-hidden="true" className="absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/[0.07]" />
      <span aria-hidden="true" className="absolute right-10 -bottom-14 w-28 h-28 rounded-full bg-mostaza-vital/15" />
      <span aria-hidden="true" className="relative shrink-0 rounded-[24px] bg-white/10 ring-1 ring-white/15 flex items-center justify-center" style={{ width: lado, height: lado }}>
        {ilustracion(lado)}
      </span>
      <div className="relative min-w-0">
        <p className={`m-0 mb-1 tracking-[0.14em] uppercase font-semibold text-[#e6f0f0] ${large ? "text-base" : "text-[14px]"}`}>{etiqueta}</p>
        <h2 id={id} className={`m-0 font-serif font-normal leading-tight ${large ? "text-[26px]" : "text-[22px]"}`}>
          {titulo}
        </h2>
        <p className={`m-0 mt-1 text-white/85 leading-relaxed ${large ? "text-[18px]" : "text-base"}`}>{detalle}</p>
        {children}
      </div>
    </section>
  );
}

// Calendario con la semana que viene marcada (y un destello: algo nuevo en
// camino).
function Calendario(lado: number) {
  return (
    <>
      <svg width={lado * 0.62} height={lado * 0.62} viewBox="0 0 56 56" fill="none">
        <rect x="4" y="9" width="48" height="43" rx="9" fill="#fff" />
        <path d="M4 18a9 9 0 0 1 9-9h30a9 9 0 0 1 9 9v4H4v-4z" fill="#f4d096" />
        <rect x="15" y="4" width="4.5" height="11" rx="2.25" fill="#e6f0f0" />
        <rect x="36.5" y="4" width="4.5" height="11" rx="2.25" fill="#e6f0f0" />
        {[0, 1, 2].map((c) => (
          <rect key={`a${c}`} x={11 + c * 12.5} y="28" width="9" height="7.5" rx="2.5" fill="#dbe7e8" />
        ))}
        {[0, 1].map((c) => (
          <rect key={`b${c}`} x={11 + c * 12.5} y="39.5" width="9" height="7.5" rx="2.5" fill="#dbe7e8" />
        ))}
        <rect x="36" y="39.5" width="9" height="7.5" rx="2.5" fill="#3f6a70" />
      </svg>
      <svg className="absolute -top-1.5 -right-1.5" width="22" height="22" viewBox="0 0 24 24" fill="#f4d096">
        <path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" />
      </svg>
    </>
  );
}

// Sol tranquilo sobre el horizonte: un día para descansar.
function SolDescanso(lado: number) {
  return (
    <svg width={lado * 0.64} height={lado * 0.64} viewBox="0 0 56 56" fill="none">
      {[-60, -30, 0, 30, 60].map((g) => (
        <path key={g} d="M28 9v-5" stroke="#f4d096" strokeWidth="3" strokeLinecap="round" transform={`rotate(${g} 28 30)`} />
      ))}
      <circle cx="28" cy="30" r="12" fill="#f4d096" />
      <path d="M4 36h48" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M12 44h32" stroke="#e6f0f0" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
}

// «Estamos preparando la próxima semana»: la semana terminó y el equipo
// todavía no publicó la siguiente (Hoy y Mi semana de la familia, Hoy del
// participante en grande), y también cuando la semana ya se evaluó y el
// equipo la está mirando.
export function CajaProximaSemana({ detalle, large = false, children }: { detalle: string; large?: boolean; children?: ReactNode }) {
  return (
    <CajaMarca etiqueta="Próxima semana" titulo="La estamos preparando" detalle={detalle} ilustracion={Calendario} large={large}>
      {children}
    </CajaMarca>
  );
}

// Hoy no hay actividades en el plan.
export function CajaDiaLibre({ titulo = "Un día libre", detalle, large = false, children }: { titulo?: string; detalle: string; large?: boolean; children?: ReactNode }) {
  return (
    <CajaMarca etiqueta="Hoy" titulo={titulo} detalle={detalle} ilustracion={SolDescanso} large={large}>
      {children}
    </CajaMarca>
  );
}
