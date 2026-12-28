// El fondo de Mi semana y Mi menú (las lomas toman el color del área): cielo, sol, lomas y árboles. El cielo acompaña la
// semana: amanece el primer día y atardece el último. Solo decora.

const CIELO: [string, string][] = [
  ["#f9dcb0", "#fbf1dc"],
  ["#d3e4e2", "#fbf3df"],
  ["#bfdcdf", "#f4f1e2"],
  ["#b8d8dc", "#f1f1e6"],
  ["#bfdcdf", "#f6efdc"],
  ["#d3e0d8", "#f9e9c6"],
  ["#efb676", "#fbe6bd"],
];

const Arbol = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 38" className={`absolute ${className}`} fill="var(--arbol, var(--color-verde-profundo))">
    <path d="M0 26C0 8 12 0 12 0s12 8 12 26a12 12 0 0 1-24 0z" />
  </svg>
);

// `avance`: de 0 (primer día) a 1 (último).
export function PaisajeSemana({ avance, sinSol = false }: { avance: number; sinSol?: boolean }) {
  const [arriba, abajo] = CIELO[Math.round(avance * 6)]!;
  const tarde = avance === 1;
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none" style={{ backgroundImage: `linear-gradient(${arriba}, ${abajo} 72%)` }}>
      {(tarde || !sinSol) && (
        <span
          className={`absolute rounded-full ring-white/40 ${tarde ? "right-[12%] top-[34%] w-20 h-20 ring-[26px] bg-[#e08f3e]" : "right-5 top-4 w-11 h-11 ring-[14px] max-[359px]:right-3 max-[359px]:top-3 max-[359px]:w-8 max-[359px]:h-8 max-[359px]:ring-[9px] bg-[#edbf5f]"}`}
        />
      )}
      <svg viewBox="0 0 336 250" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 w-full h-[250px]">
        <path fill="var(--loma-1, #c3d8d8)" d="M0 32C60-8 120 2 180 24S290-8 336 8V250H0z" />
        <path fill="var(--loma-2, #a5c3c4)" d="M0 78C80 36 150 82 220 60S310 46 336 54V250H0z" />
        <path fill="var(--loma-3, #7fa7aa)" d="M0 128C70 102 160 146 230 118S310 110 336 114V250H0z" />
        <path fill="var(--loma-4, #5f8f95)" d="M0 212C90 184 190 230 336 198V250H0z" />
      </svg>
      <Arbol className="right-[4%] bottom-[164px] w-6" />
      <Arbol className="right-[11%] bottom-[158px] w-[18px]" />
      <Arbol className="left-[7%] bottom-[146px] w-5" />
    </div>
  );
}

// La meta del camino. El último día (o con la semana completa) hay luz.
export function CasaMeta({ encendida }: { encendida: boolean }) {
  return (
    <svg viewBox="0 0 62 58" className="w-[62px] h-[58px] -mt-1.5" aria-hidden="true">
      {encendida && <path d="M47 9c-5-3 3-5-1-9" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />}
      <path fill="#a8703a" d="M43 9h7v14h-7z" />
      <path fill="#fff" d="M11 26h40v30H11z" />
      <path fill="#dcd5bb" d="M39 26h12v30H39z" />
      <path fill="#c98a4a" d="M3 29 31 6l28 23z" />
      <path fill="#a8703a" d="M31 6l28 23H40z" />
      <path fill="var(--color-verde-profundo)" d="M25 38h11v18H25z" />
      <path fill={encendida ? "#f4c25e" : "#bcd3d3"} d="M15 34h7v8h-7zM41 34h7v8h-7z" />
    </svg>
  );
}
