import { useRef, useState } from "react";
import { conUnidad } from "../../lib/composicion";
import { aFecha } from "../../lib/menuNutricion";

// La historia de una métrica: una línea sola, con el primer y el último valor
// escritos. Al pasar el dedo o el mouse se lee cada punto; los números están
// siempre en la tabla de al lado, para quien no ve el dibujo.
export interface Punto {
  fecha: string;
  valor: number;
}
const f = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "2-digit" }).replace(".", "");

export function LineaMetrica({ clave, label, puntos, rango }: { clave: string; label: string; puntos: Punto[]; rango?: [number, number] | null }) {
  const [activo, setActivo] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  if (puntos.length < 2) return null;
  const W = 340;
  const H = 128;
  const X = 14;
  const vals = puntos.map((p) => p.valor);
  const [lo, hi] = [Math.min(...vals), Math.max(...vals)];
  // Un piso de escala: un cambio chico no se dibuja como si fuera enorme.
  const piso = Math.max(hi * 0.06, 1);
  const medio = (lo + hi) / 2;
  const alto = Math.max(hi - lo, piso);
  const y0 = medio - alto / 2;
  const t = puntos.map((p) => aFecha(p.fecha).getTime());
  const x = (i: number) => X + ((t[i] - t[0]) / Math.max(1, t[t.length - 1] - t[0])) * (W - 2 * X);
  const y = (v: number) => H - 32 - ((v - y0) / alto) * (H - 66);
  // La franja solo si algún valor cae adentro; si no, quedaría cortada en el borde.
  const conFranja = !!rango && hi >= rango[0] && lo <= rango[1];
  const n = puntos.length - 1;
  const tope = (v: number) => Math.max(4, Math.min(H - 24, y(v)));
  const mover = (cx: number) => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((cx - r.left) / r.width) * W;
    setActivo(puntos.reduce((m, _, i) => (Math.abs(x(i) - px) < Math.abs(x(m) - px) ? i : m), 0));
  };
  const a = activo != null ? puntos[activo] : null;
  return (
    <figure className="m-0 grid gap-1">
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="mx-auto block w-full max-w-[560px] touch-pan-y"
        role="img"
        aria-label={`${label}: de ${conUnidad(clave, vals[0])} el ${f(puntos[0].fecha)} a ${conUnidad(clave, vals[n])} el ${f(puntos[n].fecha)}, en ${puntos.length} mediciones`}
        onPointerMove={(e) => mover(e.clientX)}
        onPointerDown={(e) => mover(e.clientX)}
        onPointerLeave={() => setActivo(null)}
      >
        {conFranja && <rect x="0" width={W} y={tope(rango![1])} height={Math.max(0, tope(rango![0]) - tope(rango![1]))} fill="var(--color-seccion-fria)" opacity="0.6" />}
        <line x1="0" x2={W} y1={H - 24} y2={H - 24} stroke="var(--color-borde)" />
        {activo != null && <line x1={x(activo)} x2={x(activo)} y1="6" y2={H - 24} stroke="var(--color-verde-serenidad)" strokeDasharray="3 3" />}
        <polyline points={puntos.map((p, i) => `${x(i)},${y(p.valor)}`).join(" ")} fill="none" stroke="var(--color-verde-profundo)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {puntos.map((p, i) => (
          <circle key={`${p.fecha}-${i}`} cx={x(i)} cy={y(p.valor)} r={i === activo ? 6 : 4.5} fill="var(--color-verde-profundo)" stroke="#fff" strokeWidth="2" />
        ))}
        <g fontSize="14" fontWeight="600" fill="var(--color-tinta)">
          <text x="2" y={y(vals[0]) - 11}>{conUnidad(clave, vals[0])}</text>
          <text x={W - 2} y={y(vals[n]) - 11} textAnchor="end">{conUnidad(clave, vals[n])}</text>
        </g>
        <g fontSize="13" fill="var(--color-tinta-suave)">
          <text x="2" y={H - 7}>{f(puntos[0].fecha)}</text>
          <text x={W - 2} y={H - 7} textAnchor="end">{f(puntos[n].fecha)}</text>
        </g>
      </svg>
      <figcaption aria-hidden="true" className="min-h-6 text-[15px] text-tinta-suave">
        {a ? `${f(a.fecha)}: ${conUnidad(clave, a.valor)}` : conFranja ? "La franja es el rango del informe." : ""}
      </figcaption>
    </figure>
  );
}
