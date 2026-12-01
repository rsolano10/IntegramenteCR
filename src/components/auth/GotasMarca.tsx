// Las tres gotas del isotipo (la familia, la persona y el equipo) que se
// juntan al entrar: la idea de integración de IntegraMente, dibujada.
// Cada gota es un círculo con una punta que mira al centro, como en el logo.
// Después de juntarse quedan flotando apenas; sin animación si la persona
// pidió menos movimiento (ver .gota en index.css).
const GOTA = "M0 0H50A50 50 0 1 1 0 50Z"; // punta arriba a la izquierda

export function GotasMarca({ className = "", tamano = 220 }: { className?: string; tamano?: number }) {
  return (
    <svg viewBox="0 0 200 200" width={tamano} height={tamano} className={className} aria-hidden="true" focusable="false">
      <g transform="rotate(-8 100 100)">
        {/* El equipo: la grande, punta hacia abajo a la derecha. */}
        <g className="gota" style={{ ["--dx" as string]: "-26px", ["--dy" as string]: "-22px", animationDelay: "0ms" }}>
          <path d={GOTA} transform="translate(104 104) rotate(180) scale(0.92)" fill="#5a989e" />
        </g>
        {/* La persona: punta hacia abajo a la izquierda. */}
        <g className="gota" style={{ ["--dx" as string]: "28px", ["--dy" as string]: "-14px", animationDelay: "140ms" }}>
          <path d={GOTA} transform="translate(116 104) rotate(-90) scale(0.66)" fill="#ebe6ce" />
        </g>
        {/* La familia: punta hacia arriba a la derecha. */}
        <g className="gota" style={{ ["--dx" as string]: "-18px", ["--dy" as string]: "26px", animationDelay: "280ms" }}>
          <path d={GOTA} transform="translate(96 116) rotate(90) scale(0.66)" fill="#f3c272" />
        </g>
      </g>
    </svg>
  );
}
