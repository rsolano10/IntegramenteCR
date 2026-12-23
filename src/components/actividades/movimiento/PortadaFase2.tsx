import { roseton } from "../../../lib/actividades/roseton";
import type { TipoMovimiento } from "../../../lib/movimiento/simon/def";
import { P } from "../pueblo/paleta";
import { PortadaSimon } from "./PortadaSimon";

// Portadas de los juegos de movimiento, en el estilo de «Un día en el pueblo»:
// Simón dice tiene la suya; las de la Fase 2 son una escena chica cada una
// (el yigüirro en una rama, la carreta camino a Sarchí y la lluvia en el
// techo de zinc). Con las mismas etiquetas que Simón dice.
export function PortadaMovimiento({ tipo, className = "", conEtiqueta = true }: { tipo: TipoMovimiento; className?: string; conEtiqueta?: boolean }) {
  if (tipo === "simon-dice") return <PortadaSimon className={className} conEtiqueta={conEtiqueta} />;
  return (
    <div className={`relative overflow-hidden rounded-[22px] ${className}`} style={{ background: P.cal }}>
      {tipo === "yiguirro" ? <Yiguirro /> : tipo === "semaforo" ? <Semaforo /> : tipo === "carretas" ? <Carretas /> : <Lluvia />}
      {conEtiqueta && (
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[15px] font-semibold text-tinta shadow-sm">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <circle cx="12" cy="12.5" r="3.5" />
          </svg>
          Con cámara
        </span>
      )}
      {conEtiqueta && <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[15px] font-medium text-tinta-suave shadow-sm">La imagen no sale de tu dispositivo</span>}
    </div>
  );
}

// Un semáforo de pueblo y la palabra ROJO escrita en verde (así se juega).
function Semaforo() {
  return (
    <svg viewBox="0 0 320 180" className="block h-auto w-full bajo:max-h-[40vh]" role="img" aria-label="Colores del semáforo: un semáforo con sus tres luces y la palabra rojo escrita en verde">
      <rect width="320" height="180" fill={P.cal} />
      <rect x="66" y="150" width="200" height="8" rx="4" fill={P.maderaClara} />
      <rect x="92" y="96" width="8" height="58" fill={P.tierra} />
      <rect x="70" y="22" width="52" height="104" rx="14" fill={P.tierra} />
      <circle cx="96" cy="44" r="12" fill="#d9503f" />
      <circle cx="96" cy="74" r="12" fill="#f2c230" />
      <circle cx="96" cy="104" r="12" fill="#3f9a63" />
      <rect x="146" y="58" width="140" height="56" rx="14" fill={P.tierra} />
      <text x="216" y="97" textAnchor="middle" fontSize="30" fontWeight="800" fontFamily="Manrope, system-ui, sans-serif" fill="#62d38f">ROJO</text>
    </svg>
  );
}

function Yiguirro() {
  return (
    <svg viewBox="0 0 320 180" className="block h-auto w-full bajo:max-h-[40vh]" role="img" aria-label="El yigüirro canta: un pájaro café en una rama, con notas que salen de su pico">
      <rect width="320" height="180" fill={P.cal} />
      <path d="M20 128 C90 118 170 130 300 112" stroke={P.madera} strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M232 116 l18 -22 M90 122 l-10 -18" stroke={P.madera} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="250" cy="90" rx="13" ry="7" fill={P.serenidad} transform="rotate(-35 250 90)" />
      <ellipse cx="78" cy="100" rx="12" ry="6" fill={P.serenidad} transform="rotate(30 78 100)" />
      {/* Yigüirro: cuerpo café con el pecho más claro y pico amarillento */}
      <g transform="translate(150 70)">
        <path d="M-40 30 L-62 44 L-58 30 Z" fill={P.madera} />
        <ellipse cx="0" cy="26" rx="40" ry="26" fill={P.madera} />
        <ellipse cx="12" cy="34" rx="24" ry="16" fill={P.maderaClara} />
        <circle cx="30" cy="4" r="18" fill={P.madera} />
        <circle cx="36" cy="0" r="3.4" fill={P.tierra} />
        <path d="M46 4 L62 0 L46 10 Z" fill={P.mostaza} stroke={P.tierra} strokeWidth="1" />
        <path d="M-6 50 v10 M8 50 v10" stroke={P.tierra} strokeWidth="3" strokeLinecap="round" />
      </g>
      {/* Notas del canto */}
      <g fill={P.profundo}>
        <circle cx="226" cy="52" r="6" />
        <path d="M232 52 V30" stroke={P.profundo} strokeWidth="3" />
        <circle cx="256" cy="38" r="6" />
        <path d="M262 38 V16" stroke={P.profundo} strokeWidth="3" />
        <path d="M232 30 L262 16" stroke={P.profundo} strokeWidth="4" />
      </g>
    </svg>
  );
}

function Rueda({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x - r} ${y - r})`}>
      <circle cx={r} cy={r} r={r} fill={P.mostaza} stroke={P.tierra} strokeWidth="2.5" />
      <svg x={r * 0.08} y={r * 0.08} width={r * 1.84} height={r * 1.84} viewBox="0 0 100 100">
        {roseton({ petalos: 8, anillos: 2, forma: "gota", colores: [P.naranja, P.serenidad, P.grano] }).map((f, i) => (
          <path key={i} d={f.d} fill={f.fill} />
        ))}
      </svg>
    </g>
  );
}

function Carretas() {
  return (
    <svg viewBox="0 0 320 180" className="block h-auto w-full bajo:max-h-[40vh]" role="img" aria-label="El desfile de carretas: una carreta pintada camino a Sarchí">
      <rect width="320" height="180" fill={P.cal} />
      <path d="M0 120 Q80 100 160 116 T320 108 V180 H0 Z" fill={P.beige} />
      <path d="M0 150 H320" stroke={P.tierra} strokeOpacity="0.25" strokeWidth="2" strokeDasharray="10 10" />
      {/* Sarchí: una casita con la iglesia al fondo */}
      <g transform="translate(250 64)">
        <rect x="0" y="26" width="46" height="34" fill={P.cal} stroke={P.tierra} strokeWidth="2" />
        <path d="M-4 28 L23 6 L50 28 Z" fill={P.grano} />
        <rect x="18" y="42" width="10" height="18" fill={P.profundo} />
      </g>
      {/* Carreta */}
      <g transform="translate(70 78)">
        <path d="M-30 40 H-2" stroke={P.maderaOscura} strokeWidth="5" strokeLinecap="round" />
        <rect x="0" y="10" width="96" height="40" rx="4" fill={P.naranja} stroke={P.tierra} strokeWidth="2.5" />
        <path d="M8 18 h80 M8 30 h80 M8 42 h80" stroke={P.mostaza} strokeWidth="3" />
        <Rueda x={48} y={62} r={26} />
      </g>
    </svg>
  );
}

function Lluvia() {
  return (
    <svg viewBox="0 0 320 180" className="block h-auto w-full bajo:max-h-[40vh]" role="img" aria-label="La lluvia en el zinc: gotas que caen en un techo de zinc">
      <rect width="320" height="180" fill={P.cal} />
      {/* Techo de zinc ondulado */}
      <path d="M30 118 L160 70 L290 118 Z" fill={P.serenidad} stroke={P.tierra} strokeWidth="2.5" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 46 + i * 21;
        return <path key={i} d={`M${x} ${118 - Math.max(0, 48 - Math.abs(x - 160) * 0.37)} V118`} stroke={P.profundo} strokeWidth="2" />;
      })}
      <rect x="62" y="118" width="196" height="50" fill={P.beige} stroke={P.tierra} strokeWidth="2" />
      <rect x="146" y="132" width="28" height="36" fill={P.madera} />
      {/* Gotas */}
      {[
        [80, 30],
        [120, 18],
        [200, 26],
        [244, 40],
        [160, 34],
        [100, 58],
        [226, 62],
      ].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y} q5 9 0 12 q-5 -3 0 -12 Z`} fill={P.profundo} />
      ))}
    </svg>
  );
}
