import { roseton } from "../../../lib/actividades/roseton";
import { P } from "../pueblo/paleta";

// Portada de Simón dice: una silla del pueblo, una figura sentada sin rostro
// con un brazo arriba y la ruleta pintada como rosetón de carreta. Con la
// etiqueta «Con cámara». Estilo de «Un día en el pueblo» (Ornamento.tsx).
export function PortadaSimon({ className = "", conEtiqueta = true }: { className?: string; conEtiqueta?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-[22px] ${className}`} style={{ background: P.cal }}>
      <svg viewBox="0 0 320 180" className="block h-auto w-full bajo:max-h-[40vh]" role="img" aria-label="Simón dice: una persona sentada levanta un brazo junto a una ruleta">
        <rect width="320" height="180" fill={P.cal} />
        <rect y="138" width="320" height="42" fill={P.beige} />
        <path d="M0 138h320" stroke={P.tierra} strokeOpacity="0.25" strokeWidth="2" />
        {/* Ruleta: rosetón de carreta */}
        <g transform="translate(196 22)">
          <circle cx="50" cy="50" r="54" fill={P.mostaza} stroke={P.tierra} strokeWidth="3" />
          <svg x="4" y="4" width="92" height="92" viewBox="0 0 100 100">
            {roseton({ petalos: 8, anillos: 2, forma: "gota", colores: [P.naranja, P.serenidad, P.grano] }).map((f, i) => (
              <path key={i} d={f.d} fill={f.fill} />
            ))}
          </svg>
          <path d="M42 -10h16l-8 13z" fill={P.profundo} />
        </g>
        {/* Silla de madera */}
        <g stroke={P.tierra} strokeWidth="3" strokeLinecap="round">
          <path d="M70 76v62M70 104h52v34M122 104v-6" fill="none" />
          <rect x="64" y="98" width="64" height="10" rx="3" fill={P.madera} />
          <rect x="64" y="58" width="10" height="46" rx="3" fill={P.maderaClara} />
        </g>
        {/* Figura sentada, sin rostro, con el brazo derecho arriba */}
        <g fill="none" stroke={P.profundo} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="98" cy="44" r="11" fill={P.profundo} stroke="none" />
          <path d="M98 60v38" />
          <path d="M98 98h28v34" />
          <path d="M98 66l22-14 6-26" />
          <path d="M98 70l-14 18" />
        </g>
      </svg>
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
