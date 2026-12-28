// La etiqueta dibujada (dónde buscarla) y el medidor de tres gotas.

const GOTA = "M0 0H50A50 50 0 1 1 0 50Z";

export function EtiquetaDibujo({ mirando = false, className = "" }: { mirando?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 320 210" aria-hidden="true" className={`block w-full ${className}`}>
      <ellipse cx="160" cy="196" rx="112" ry="9" fill="#7a5418" opacity="0.13" />
      {/* El paquete, de atrás */}
      <path d="M78 20h164l-7 12 7 12v146a6 6 0 0 1-6 6H84a6 6 0 0 1-6-6V44l7-12Z" fill="#f4d096" stroke="#7a5418" strokeWidth="4" strokeLinejoin="round" />
      <path d="M85 32h150" stroke="#7a5418" strokeWidth="3" strokeDasharray="5 5" />
      {/* La tabla */}
      <rect x="104" y="56" width="112" height="124" rx="7" fill="#fff" stroke="#1f3338" strokeWidth="3.5" />
      <path d="M114 74h62" stroke="#1f3338" strokeWidth="6" strokeLinecap="round" />
      <path d="M104 86h112" stroke="#1f3338" strokeWidth="3" />
      <g stroke="#b9b29a" strokeWidth="4" strokeLinecap="round">
        <path d="M114 99h40M190 99h16M114 113h52M194 113h12M114 160h46M192 160h14" />
      </g>
      <rect x="109" y="122" width="102" height="27" rx="7" fill="#f9e6bd" className={mirando ? "animate-pulse motion-reduce:animate-none" : ""} />
      <path d="M116 136h34M188 136h16" stroke="#7a5418" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

const TONO = { poca: ["#5c7d45", 1], algo: ["#b98a3a", 2], mucha: ["#a8492f", 3] } as const;
export function Medidor({ nivel, tam = 26 }: { nivel: keyof typeof TONO | null; tam?: number }) {
  const [color, llenas] = nivel ? TONO[nivel] : ["#948d76", 0];
  return (
    <span aria-hidden="true" className="inline-flex gap-1">
      {[1, 2, 3].map((i) => (
        <svg key={i} width={tam} height={Math.round(tam * 1.19)} viewBox="-6 -27 112 133">
          <path d={GOTA} transform="rotate(45 50 50)" fill={i <= llenas ? color : "none"} stroke={color} strokeWidth="8" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}
