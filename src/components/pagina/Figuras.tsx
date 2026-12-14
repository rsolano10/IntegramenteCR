import { FiguraGota, FORMA_GOTA } from "./Ajustes";
import { iniciales } from "../../lib/iniciales";

// Ilustraciones de las portadas de la cuenta, en el estilo de las de Hoy:
// formas simples en blanco, mostaza y verde claro sobre la caja verde.
const T = 46;

export function FiguraEscudo() {
  return (
    <FiguraGota>
      <svg width={T} height={T} viewBox="0 0 48 48" fill="none">
        <path d="M24 5l15 5.5v11c0 10-6.6 17.6-15 21.5C15.6 39.1 9 31.5 9 21.5v-11z" fill="#fff" />
        <path d="M24 5l15 5.5v11c0 10-6.6 17.6-15 21.5z" fill="#dbe7e8" />
        <rect x="17.5" y="21" width="13" height="11" rx="2.5" fill="#3f6a70" />
        <path d="M20 21v-2.5a4 4 0 0 1 8 0V21" stroke="#3f6a70" strokeWidth="2.6" />
        <circle cx="24" cy="26.5" r="1.8" fill="#f4d096" />
      </svg>
    </FiguraGota>
  );
}

export function FiguraConversacion() {
  return (
    <FiguraGota>
      <svg width={T} height={T} viewBox="0 0 48 48" fill="none">
        <path d="M6 11a6 6 0 0 1 6-6h17a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6H16l-7 6v-6.4A6 6 0 0 1 6 20z" fill="#fff" />
        <path d="M42 22a5 5 0 0 0-5-5h-2v3a6 6 0 0 1-6 6H20v2a5 5 0 0 0 5 5h9l6 5v-5.3A5 5 0 0 0 42 28z" fill="#f4d096" />
        <circle cx="14" cy="15.5" r="2" fill="#3f6a70" />
        <circle cx="20.5" cy="15.5" r="2" fill="#3f6a70" />
        <circle cx="27" cy="15.5" r="2" fill="#3f6a70" />
      </svg>
    </FiguraGota>
  );
}

export function FiguraCalendario() {
  return (
    <FiguraGota>
      <svg width={T} height={T} viewBox="0 0 56 56" fill="none">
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
    </FiguraGota>
  );
}

// Tres personas juntas, una por cada gota del isotipo.
export function FiguraAcompanan() {
  return (
    <FiguraGota>
      <svg width={T} height={T} viewBox="0 0 48 48" fill="none">
        <circle cx="12" cy="18" r="5" fill="#dbe7e8" />
        <path d="M3 37a9 9 0 0 1 18 0z" fill="#dbe7e8" />
        <circle cx="36" cy="18" r="5" fill="#f4d096" />
        <path d="M27 37a9 9 0 0 1 18 0z" fill="#f4d096" />
        <circle cx="24" cy="15" r="6" fill="#fff" />
        <path d="M13 39a11 11 0 0 1 22 0z" fill="#fff" />
      </svg>
    </FiguraGota>
  );
}

export function FiguraLista() {
  return (
    <FiguraGota>
      <svg width={T} height={T} viewBox="0 0 48 48" fill="none">
        <rect x="9" y="5" width="30" height="38" rx="6" fill="#fff" />
        <rect x="17" y="2.5" width="14" height="6" rx="3" fill="#f4d096" />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <circle cx="16" cy={18 + i * 8} r="2.2" fill="#3f6a70" />
            <rect x="21" y={16.6 + i * 8} width="12" height="2.8" rx="1.4" fill="#dbe7e8" />
          </g>
        ))}
      </svg>
    </FiguraGota>
  );
}

// Un brote que crece: el programa.
export function FiguraBrote() {
  return (
    <FiguraGota>
      <svg width={T} height={T} viewBox="0 0 48 48" fill="none">
        <path d="M24 42V22" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        <path d="M24 26c0-8 6-13 14-13 0 8-6 13-14 13z" fill="#f4d096" />
        <path d="M24 22c0-7-5-11-12-11 0 7 5 11 12 11z" fill="#fff" />
        <path d="M12 42h24" stroke="#dbe7e8" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </FiguraGota>
  );
}

// La persona: sus iniciales en una gota mostaza (la de la familia que la
// acompaña), o su foto si hay.
export function FiguraPersona({ nombre, foto }: { nombre: string; foto?: string | null }) {
  return (
    <span aria-hidden="true" className={`w-[72px] h-[72px] sm:w-20 sm:h-20 ${FORMA_GOTA} overflow-hidden ring-4 ring-white/20 bg-mostaza-vital text-tinta inline-flex items-center justify-center font-serif text-[30px]`}>
      {foto ? <img src={foto} alt="" className="w-full h-full object-cover" /> : iniciales(nombre) || "·"}
    </span>
  );
}
