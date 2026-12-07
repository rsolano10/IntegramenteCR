import { useEffect, useRef } from "react";
import { aPantalla, encajeCover } from "../../../lib/movimiento/pose/pantalla";
import type { PoseFrame } from "../../../lib/movimiento/pose/tipos";
import type { EstadoSimon } from "../../../lib/movimiento/simon/juego";
import { ICONO, letraLado, type IconoMov } from "../../../lib/movimiento/simon/movimientos";

// Piezas visuales de Simón dice: íconos propios de cada movimiento (sin
// rostros), la ruleta, las marcas sobre el cuerpo y el confeti. Colores de
// la marca: verde serenidad lo que salió o lo que falta sumar, mostaza lo que
// hay que ajustar. Nunca rojo ni cruces.

const VERDE = "#6a969c";
const PROFUNDO = "#3f6a70";
const MOSTAZA = "#f4d096";
const TINTA = "#1f3338";

// Figurita sentada con el gesto de cada movimiento (24x24, trazo).
export function IconoMovimiento({ tipo, size = 24, className = "" }: { tipo: IconoMov; size?: number; className?: string }) {
  const brazo = (d: string) => <path d={d} />;
  const cuerpo = (
    <>
      <circle cx="12" cy="5" r="2.2" fill="currentColor" stroke="none" />
      <path d="M12 8v7" />
    </>
  );
  const piernas = <path d="M12 15l-3 1.5V21M12 15l3 1.5V21" />;
  let gesto = null;
  let pies = piernas;
  switch (tipo) {
    case "brazo":
      gesto = (
        <>
          {brazo("M12 9.5l3.5-2.5L17 2.5")}
          {brazo("M12 9.5L9 12.5l-.5 2.5")}
        </>
      );
      break;
    case "brazos":
      gesto = brazo("M7 2.5L8.5 7 12 9.5 15.5 7 17 2.5");
      break;
    case "cabeza":
      gesto = brazo("M10.3 3.4L8 7l4 2.5 4-2.5-2.3-3.6");
      break;
    case "aplauso":
      gesto = brazo("M11.4 1.6L9.5 7 12 9.5 14.5 7l-1.9-5.4");
      break;
    case "rodilla":
      gesto = brazo("M12 9.5L9 12.5l-.5 2.5M12 9.5l3 3 .5 2.5");
      pies = <path d="M12 15l-3 1.5V21M12 15l4-1.5 1 4" />;
      break;
    case "hombro":
      gesto = brazo("M12 9.5l3 3-4.5-2.8M12 9.5L9 12.5l-.5 2.5");
      break;
    case "avion":
      gesto = brazo("M4 9h16");
      break;
    case "inclinar":
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="15" cy="5.5" r="2.2" fill="currentColor" stroke="none" />
          <path d="M14.2 8.4L12 15M13.6 10.2l-4 2.3M13.6 10.2l3.4 2.6" />
          {piernas}
        </svg>
      );
    case "combo":
      gesto = brazo("M12 9.5l3.5-2.5L17 2.5M12 9.5L9 12.5l-.5 2.5");
      pies = <path d="M12 15l-4-1.5-1 4M12 15l3 1.5V21" />;
      break;
    case "cruzar":
      gesto = brazo("M12 9.5l3.5-2.5L17 2.5M12 9.5H4.5");
      break;
    case "abrazo":
      gesto = brazo("M12 9.5l2.5 3L9 9.4M12 9.5l-2.5 3L15 9.4");
      break;
    case "palmas":
      gesto = brazo("M9 9.5L10 12.5h4l1-3M12 12.5V10.5");
      break;
    case "corazon":
      gesto = (
        <>
          {brazo("M12 9.5L7.5 6.5 9 2.5 12 4l3-1.5 1.5 4z")}
        </>
      );
      break;
    case "manoRodilla":
      gesto = brazo("M12 9.5l-1.5 3.5-2 3.2M12 9.5l3 3 .5 2.5");
      break;
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {cuerpo}
      {gesto}
      {pies}
    </svg>
  );
}

const RELLENOS = ["#ebe6ce", "rgba(244,208,150,0.6)", "#f5f9f9", "rgba(106,150,156,0.32)"];

// Ruleta con los movimientos del nivel. Gira (anguloRuleta) y marca uno arriba.
export function Ruleta({ e, diametro, centro }: { e: EstadoSimon; diametro: number; centro?: string }) {
  const n = e.ruleta.length;
  const seg = 360 / n;
  const r = 100;
  const detenida = e.fase !== "girando" && !!e.movimiento;
  const arco = (a0: number, a1: number) => {
    const p = (a: number) => [r + Math.cos((a * Math.PI) / 180) * r, r + Math.sin((a * Math.PI) / 180) * r];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M${r} ${r}L${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}Z`;
  };
  return (
    <div className="relative shrink-0 rounded-full bg-fondo-papel p-[6%] shadow-[0_10px_30px_-18px_rgba(31,51,56,0.6)]" style={{ width: diametro, height: diametro }} aria-hidden="true">
      <svg viewBox="-6 -14 212 220" className="w-full h-full overflow-visible">
        <g transform={`rotate(${e.anguloRuleta} 100 100)`}>
          {e.ruleta.map((m, i) => {
            const mid = -90 + i * seg;
            const a = (mid * Math.PI) / 180;
            const x = r + Math.cos(a) * r * 0.64;
            const y = r + Math.sin(a) * r * 0.64;
            const letra = letraLado(m);
            return (
              <g key={m}>
                <path d={arco(mid - seg / 2, mid + seg / 2)} fill={RELLENOS[i % RELLENOS.length]} stroke="#e4dfc7" strokeWidth="1" />
                <g transform={`translate(${x} ${y}) rotate(${mid + 90})`} color={TINTA}>
                  <g transform="translate(-12 -15)">
                    <IconoMovimiento tipo={ICONO[m]} size={24} />
                  </g>
                  {letra && (
                    <text y="17" textAnchor="middle" fontSize="11" fontWeight="800" fontFamily="Manrope, system-ui, sans-serif" fill={TINTA}>
                      {letra}
                    </text>
                  )}
                </g>
              </g>
            );
          })}
          <circle cx="100" cy="100" r="99" fill="none" stroke="#e4dfc7" strokeWidth="2" />
        </g>
        {detenida && (
          <path d={arco(-90 - seg / 2, -90 + seg / 2)} fill="none" stroke={PROFUNDO} strokeWidth="5" strokeLinejoin="round" />
        )}
        <circle cx="100" cy="100" r="20" fill="#fff" stroke="#e4dfc7" />
        {centro && (
          <text x="100" y="106" textAnchor="middle" fontSize="18" fontWeight="800" fontFamily="Manrope, system-ui, sans-serif" fill={PROFUNDO}>
            {centro}
          </text>
        )}
        <path d="M88 -12h24l-12 16z" fill={PROFUNDO} />
      </svg>
    </div>
  );
}

// Anillo pulsante sobre las articulaciones (port de JointMarks), 2,4 s,
// siguiendo al cuerpo en vivo. Sin cruces.
export function MarcasCuerpo({ e, poseRef, videoRef }: { e: EstadoSimon; poseRef: React.RefObject<PoseFrame | null>; videoRef: React.RefObject<HTMLVideoElement | null> }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const marcas = useRef(e.marcas);
  marcas.current = e.marcas;
  useEffect(() => {
    let id = 0;
    const dibujar = () => {
      const c = lienzo.current;
      const v = videoRef.current;
      const p = poseRef.current;
      const m = marcas.current;
      if (c) {
        const rect = c.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (c.width !== Math.round(rect.width * dpr)) {
          c.width = Math.round(rect.width * dpr);
          c.height = Math.round(rect.height * dpr);
        }
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, rect.width, rect.height);
          const t = m ? performance.now() / 1000 - m.desde : 99;
          if (m && p && v && t < 2.4) {
            const enc = encajeCover(v.videoWidth, v.videoHeight, rect.width, rect.height);
            const fade = t < 1.8 ? 1 : Math.max(0, 1 - (t - 1.8) / 0.6);
            const pulso = 1 + 0.15 * Math.sin(t * 9);
            const color = m.tipo === "bien" ? VERDE : MOSTAZA;
            const radio = Math.min(rect.width, rect.height) * 0.045 * pulso;
            for (const j of m.joints) {
              const pt = p.joints[j];
              if (!pt) continue;
              const P = aPantalla(pt, enc);
              ctx.globalAlpha = 0.25 * fade;
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(P.x, P.y, radio, 0, Math.PI * 2);
              ctx.fill();
              ctx.globalAlpha = fade;
              ctx.strokeStyle = color;
              ctx.lineWidth = Math.max(4, radio * 0.18);
              ctx.stroke();
            }
            ctx.globalAlpha = 1;
          }
        }
      }
      id = requestAnimationFrame(dibujar);
    };
    id = requestAnimationFrame(dibujar);
    return () => cancelAnimationFrame(id);
  }, [poseRef, videoRef]);
  return <canvas ref={lienzo} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}

// Confeti liviano desde los costados (2,2 s). Nunca con movimiento reducido.
export function Confeti({ desde }: { desde: number | null }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (desde === null) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const colores = [MOSTAZA, VERDE, PROFUNDO, "#ebe6ce"];
    let id = 0;
    const inicio = performance.now();
    const rnd = (i: number, k: number) => {
      const x = Math.sin(i * 97 + k * 31) * 43758.5453;
      return x - Math.floor(x);
    };
    const dibujar = () => {
      const c = lienzo.current;
      if (!c) return;
      const rect = c.getBoundingClientRect();
      c.width = rect.width;
      c.height = rect.height;
      const ctx = c.getContext("2d");
      const t = (performance.now() - inicio) / 1000;
      if (!ctx || t > 2.2) {
        ctx?.clearRect(0, 0, c.width, c.height);
        return;
      }
      ctx.clearRect(0, 0, c.width, c.height);
      for (let i = 0; i < 48; i++) {
        const izq = i % 2 === 0;
        const x0 = izq ? rnd(i, 1) * 0.2 : 1 - rnd(i, 1) * 0.2;
        const vx = (izq ? 1 : -1) * (0.02 + rnd(i, 2) * 0.08);
        const vy = -0.25 - rnd(i, 3) * 0.35;
        const x = (x0 + vx * t) * c.width;
        const y = (0.35 + vy * t + 0.55 * t * t) * c.height;
        const w = Math.min(c.width, c.height) * (0.012 + rnd(i, 4) * 0.012);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * (4 + rnd(i, 5) * 6) + rnd(i, 6) * 6);
        ctx.globalAlpha = t < 1.6 ? 1 : Math.max(0, 1 - (t - 1.6) / 0.6);
        ctx.fillStyle = colores[i % colores.length];
        ctx.fillRect(-w / 2, -w / 4, w, w / 2);
        ctx.restore();
      }
      id = requestAnimationFrame(dibujar);
    };
    id = requestAnimationFrame(dibujar);
    return () => cancelAnimationFrame(id);
  }, [desde]);
  return <canvas ref={lienzo} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
