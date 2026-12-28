// Los platos dibujados de Nutrición: cuánto se comió, y cómo está repartido.

const sector = (cx: number, cy: number, r: number, desde: number, hasta: number) => {
  const a0 = desde * 2 * Math.PI;
  const a1 = Math.min(hasta * 2 * Math.PI, a0 + 2 * Math.PI - 0.001);
  const pt = (a: number) => `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`;
  return `M${cx} ${cy} L${pt(a0)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(a1)} Z`;
};

// La parte que se comió, de 0 a 100 (null: sin anotar).
export function PlatoPorcion({ valor, tam = 48 }: { valor: number | null; tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 48 48" aria-hidden="true" className="block h-auto max-w-full">
      {valor == null ? (
        <circle cx="24" cy="24" r="20" fill="none" stroke="var(--color-borde-control)" strokeWidth="1.8" strokeDasharray="3 4" />
      ) : (
        <>
          <circle cx="24" cy="24" r="22" fill="#fff" stroke="#b98a3a" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="15.5" fill="#fbf1da" />
          {valor > 0 && <path d={sector(24, 24, 15.5, 0, valor / 100)} fill="#d39a35" />}
        </>
      )}
    </svg>
  );
}

export const PARTES = [
  { k: "verduras", label: "Verduras y frutas", color: "#8fb083" },
  { k: "proteina", label: "Proteína", color: "#c0664f" },
  { k: "harinas", label: "Harinas y granos", color: "#e8b857" },
] as const;

// El plato servido, visto desde arriba, con los cubiertos. Vacío o con las
// partes que vio Clara.
export function PlatoServido({ partes, mirando = false, className = "" }: { partes?: Record<(typeof PARTES)[number]["k"], number>; mirando?: boolean; className?: string }) {
  const total = partes ? PARTES.reduce((s, x) => s + (partes[x.k] ?? 0), 0) : 0;
  let acum = 0;
  return (
    <svg viewBox="0 0 320 240" aria-hidden="true" className={`block w-full ${className}`}>
      <g stroke="#7a5418" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M24 64v28a11 11 0 0 0 22 0V64M35 64v112" />
        <path d="M290 176V64c-13 8-19 27-19 50v12h19" />
      </g>
      <ellipse cx="160" cy="127" rx="103" ry="101" fill="#7a5418" opacity="0.13" />
      <circle cx="160" cy="120" r="100" fill="#fff" stroke="#e3cf9f" strokeWidth="2.5" />
      <circle cx="160" cy="120" r="74" fill="#fdf9ee" stroke="#ecdfbd" strokeWidth="2" />
      {partes &&
        total > 0 &&
        PARTES.filter((x) => partes[x.k] > 0).map((x) => {
          const d = sector(160, 120, 70, acum / total, (acum + partes[x.k]) / total);
          acum += partes[x.k];
          return <path key={x.k} d={d} fill={x.color} stroke="#fdf9ee" strokeWidth="4" strokeLinejoin="round" />;
        })}
      {mirando && <circle cx="160" cy="120" r="87" fill="none" stroke="#b98a3a" strokeWidth="6" strokeLinecap="round" strokeDasharray="110 437" className="plato-mirando" />}
    </svg>
  );
}

// En palabras: es un cálculo a ojo, no un porcentaje exacto.
export function fraccion(x: number) {
  if (x < 0.05) return "nada";
  if (x < 0.18) return "poquito";
  if (x < 0.3) return "un cuarto";
  if (x < 0.42) return "un tercio";
  if (x < 0.56) return "la mitad";
  if (x < 0.7) return "más de la mitad";
  if (x < 0.9) return "casi todo";
  return "todo";
}
