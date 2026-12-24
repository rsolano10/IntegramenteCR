import { useId } from "react";

// La gota del isotipo (un círculo con una esquina en punta).
const GOTA = "M0 0H50A50 50 0 1 1 0 50Z";
function Gota({ x, y, lado, giro, color, opacidad = 1 }: { x: number; y: number; lado: number; giro: number; color: string; opacidad?: number }) {
  return <path d={GOTA} fill={color} opacity={opacidad} transform={`translate(${x} ${y}) rotate(${giro} ${lado / 2} ${lado / 2}) scale(${lado / 100})`} />;
}

// La cocina de Clara: una olla en el fuego y, en el vapor, las tres gotas de
// Clara. El fondo sigue a los costados para que en pantallas anchas la
// escena se vea completa. Mismo trazo y grano que las ilustraciones de las actividades.
function Cocina() {
  const id = useId();
  return (
    <svg viewBox="0 0 360 230" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false" className="block h-full w-full overflow-visible">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbeccb" />
          <stop offset="1" stopColor="#f1c67f" />
        </linearGradient>
        <filter id={`${id}g`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.2  0 0 0 0 0.22  0 0 0 0.08 0" />
        </filter>
      </defs>
      <rect x="-400" width="1160" height="230" fill={`url(#${id}f)`} />
      {/* La luz de la ventana, en forma de gota. */}
      <Gota x={92} y={8} lado={176} giro={45} color="#fffaf0" opacidad={0.62} />
      {/* El vapor: Clara. */}
      <g className="cocina-vapor">
        <Gota x={148} y={24} lado={44} giro={180} color="#6a969c" />
        <Gota x={196} y={32} lado={31} giro={-90} color="#ebe6ce" />
        <Gota x={154} y={73} lado={31} giro={90} color="#e8b857" />
      </g>
      {/* Mesa */}
      <rect x="-400" y="196" width="1160" height="34" fill="#c9ab7a" />
      <rect x="-400" y="196" width="1160" height="5" fill="#1f3338" opacity="0.16" />
      {/* Olla */}
      <g stroke="#1f3338" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M117 140h-13a9 9 0 0 0 0 18h13M243 140h13a9 9 0 0 1 0 18h-13" fill="none" />
        <path d="M116 126h128v46a26 26 0 0 1-26 26h-76a26 26 0 0 1-26-26Z" fill="#3f6a70" />
        <rect x="108" y="117" width="144" height="14" rx="7" fill="#6a969c" />
      </g>
      <path d="M130 142v28a13 13 0 0 0 9 12" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="6" strokeLinecap="round" />
      {/* Lo que hay en la casa */}
      <g stroke="#1f3338" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="296" cy="180" r="19" fill="#c0664f" />
        <path d="M296 162c-2-7 2-10 7-12M296 163c-6-5-11-4-14-2M296 163c5-4 10-3 13 0" fill="none" stroke="#5c7d45" />
        <path d="M34 178c4 14 38 22 58-6 3-4 1-9-4-7-16 7-32 9-46 4-6-2-10 2-8 9Z" fill="#e8b857" />
        <path d="M330 199c-9-20-3-38 10-46 9 14 9 32-10 46Z" fill="#a9c49f" />
      </g>
      <rect x="-400" width="1160" height="230" filter={`url(#${id}g)`} />
    </svg>
  );
}

// Estimulación cognitiva: las fichas de un juego de memoria sobre la mesa,
// con las gotas de la marca.
function Cognitiva() {
  const id = useId();
  const ficha = (x: number, y: number, giro: number, fondo: string, dibujo: React.ReactNode) => (
    <g transform={`translate(${x} ${y}) rotate(${giro})`}>
      <rect x="-32" y="-41" width="64" height="82" rx="13" fill={fondo} stroke="#1f3338" strokeWidth="4.5" />
      {dibujo}
    </g>
  );
  return (
    <svg viewBox="0 0 360 230" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false" className="block h-full w-full overflow-visible">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dfeae8" />
          <stop offset="1" stopColor="#9fbfc1" />
        </linearGradient>
        <filter id={`${id}g`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.2  0 0 0 0 0.22  0 0 0 0.08 0" />
        </filter>
      </defs>
      <rect x="-400" width="1160" height="230" fill={`url(#${id}f)`} />
      <Gota x={92} y={8} lado={176} giro={45} color="#f7fbfa" opacidad={0.62} />
      <rect x="-400" y="196" width="1160" height="34" fill="#c9ab7a" />
      <rect x="-400" y="196" width="1160" height="5" fill="#1f3338" opacity="0.16" />
      {ficha(98, 146, -9, "#ffffff", <Gota x={-19} y={-19} lado={38} giro={45} color="#e8b857" />)}
      {ficha(180, 126, 3, "#3f6a70", (
        <g>
          <Gota x={-21} y={-22} lado={23} giro={180} color="#a9c8c9" />
          <Gota x={3} y={-19} lado={17} giro={-90} color="#ebe6ce" />
          <Gota x={-15} y={4} lado={17} giro={90} color="#e8b857" />
        </g>
      ))}
      {ficha(262, 146, 10, "#ffffff", <Gota x={-19} y={-19} lado={38} giro={45} color="#e8b857" />)}
      <g stroke="#1f3338" strokeWidth="4" strokeLinejoin="round">
        <rect x="20" y="172" width="25" height="25" rx="5" fill="#a9c49f" />
        <circle cx="327" cy="184" r="13" fill="#c0664f" />
      </g>
      <rect x="-400" width="1160" height="230" filter={`url(#${id}g)`} />
    </svg>
  );
}

// Mirar mi plato: el plato servido sobre la mesa, desde arriba.
function PlatoEnMesa() {
  const id = useId();
  return (
    <svg viewBox="0 0 360 230" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" className="block h-full w-full overflow-visible">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e3ecdc" />
          <stop offset="1" stopColor="#b7cba9" />
        </linearGradient>
        <filter id={`${id}g`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.2  0 0 0 0 0.22  0 0 0 0.08 0" />
        </filter>
      </defs>
      <rect x="-400" y="-60" width="1160" height="350" fill={`url(#${id}f)`} />
      <g stroke="#1f3338" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M46 58v30a11 11 0 0 0 22 0V58M57 58v118" />
        <path d="M306 176V58c-13 9-19 29-19 53v12h19" fill="#f7fbfa" />
        <circle cx="180" cy="116" r="93" fill="#fffdf6" />
      </g>
      <circle cx="180" cy="116" r="70" fill="#f6ecd2" />
      <g stroke="#1f3338" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        {/* Ensalada, arroz y una pieza de pollo */}
        <path d="M172 54c-34 4-56 32-55 62 1 28 22 52 55 57 6-14-6-22 1-36 7-15-7-23 0-39 5-14-8-26-1-44Z" fill="#a9c49f" />
        <path d="M134 92c10 2 17 9 20 19M130 126c11-3 20 0 27 8" fill="none" stroke="#5c7d45" />
        <circle cx="150" cy="76" r="9" fill="#c0664f" />
        <circle cx="146" cy="152" r="9" fill="#c0664f" />
        <path d="M188 58c32 3 52 24 54 50-20 9-40 2-54-1-3-16-1-33 0-49Z" fill="#fff" />
        <path d="M200 74h1M214 86h1M205 96h1M226 98h1M196 88h1" stroke="#c9ab7a" />
        <path d="M190 126c16-8 40-9 47 3 8 15-10 38-30 41-14 2-22-6-21-18 1-10-3-22 4-26Z" fill="#e8b857" />
        <path d="M204 142c6-5 14-6 20-3" fill="none" stroke="#7a5418" />
      </g>
      <rect x="-400" y="-60" width="1160" height="350" filter={`url(#${id}g)`} />
    </svg>
  );
}

const ESCENAS = { cocina: Cocina, cognitiva: Cognitiva, plato: PlatoEnMesa };

export function EscenaHerramienta({ id }: { id: keyof typeof ESCENAS }) {
  const E = ESCENAS[id];
  return <E />;
}
