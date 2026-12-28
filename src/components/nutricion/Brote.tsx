import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { aFecha } from "../../lib/menuNutricion";
import { vibrarToque } from "../../lib/nativo";
import { ETAPAS_BROTE, etapaBrote, fraseBrote, type Racha } from "../../lib/racha";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { Visto } from "../actividad/TarjetaActividad";

// Brote, la mascota de Nutrición: crece, se pone fuerte y cambia de color con
// la racha (lib/racha.ts). Sin nada anotado hoy, duerme.

const COLOR = [
  { claro: "#ece6d2", base: "#cfc7ab", oscuro: "#a79d7c", fondo: "#f6f1e0" },
  { claro: "#dcebcf", base: "#b5d09f", oscuro: "#7f9e69", fondo: "#eef5e6" },
  { claro: "#b9d9a4", base: "#86b46d", oscuro: "#567f42", fondo: "#e6f1dd" },
  { claro: "#ffe3a0", base: "#f1bb45", oscuro: "#b07d17", fondo: "#fdf0cf" },
  { claro: "#ffc896", base: "#ea8a45", oscuro: "#a9551c", fondo: "#fde6d3" },
  { claro: "#ee9a86", base: "#c9573f", oscuro: "#8a3220", fondo: "#fbe2da" },
  { claro: "#8fc3c9", base: "#3f8690", oscuro: "#22565e", fondo: "#dcedee" },
];
export type Truco = "salta" | "vuelta" | "baile" | "voltereta" | "dormido";
const TAMANO = [0.5, 0.58, 0.7, 0.82, 0.9, 0.96, 1];

export function Brote({ nivel, dormido = false, lado = 160, truco = null, chico = false }: { nivel: number; chico?: boolean; dormido?: boolean; lado?: number; truco?: { cual: Truco; vez: number } | null }) {
  const c = COLOR[nivel];
  // En la ficha de Mi menú el tamaño no dice nada: ahí ocupa su lugar.
  const k = chico ? 0.95 : TAMANO[nivel];
  const tinta = "#1f3338";
  const linea = { stroke: c.oscuro, strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const id = `brote-${nivel}`;
  // Al bailar o saltar, también mueve los brazos.
  const mueve = truco && truco.cual !== "dormido" ? "brote-brazo" : undefined;
  const brazo = (lado: 1 | -1) => ({ "--giro": `${lado * -22}deg`, transformOrigin: lado < 0 ? "48px 130px" : "152px 130px", transformBox: "view-box" }) as React.CSSProperties;
  return (
    <svg width={lado} height={lado} viewBox="0 0 200 200" aria-hidden="true" className="block shrink-0 overflow-visible">
      <defs>
        <radialGradient id={id} cx="38%" cy="38%" r="75%">
          <stop offset="0" stopColor={c.claro} />
          <stop offset="0.6" stopColor={c.base} />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="188" rx={56 * k} ry={7 * k} fill={tinta} opacity="0.12" />
      <g transform={`translate(100 188) scale(${k}) translate(-100 -188)`}>
        {/* Cada truco se dibuja de nuevo: así la animación arranca otra vez. */}
        <g key={truco ? `${truco.cual}-${truco.vez}` : "quieto"} className={truco ? `brote-${truco.cual}` : "brote-respira"} style={{ transformOrigin: truco?.cual === "voltereta" ? "100px 126px" : "100px 188px", transformBox: "view-box" }}>
          {/* La capa, detrás. */}
          {nivel >= 5 && <path d="M62 104C40 130 28 160 22 182c22 6 134 6 156 0-6-22-18-52-40-78Z" fill={nivel === 6 ? "#f1bb45" : "#3f6a70"} />}
          {/* Las hojas: más y más grandes. */}
          {nivel === 0 ? (
            <path d="M100 66c0-6 1-10 4-14" fill="none" {...linea} />
          ) : (
            <g className="brote-hojas" style={{ transformOrigin: "100px 66px", transformBox: "view-box" }} fill="#8fb97a" stroke="#4f7a3d" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M100 66V40" fill="none" />
              <path d="M100 44c4-20 20-28 38-26-2 18-16 30-38 26Z" />
              {nivel >= 2 && <path d="M100 48c-4-18-18-26-36-23 2 17 15 28 36 23Z" />}
              {nivel >= 4 && <path d="M100 42c-9-14-5-30 3-38 9 10 9 26-3 38Z" />}
            </g>
          )}
          {/* Los brazos: primero cortos; después, sacando músculo. */}
          {nivel >= 3 ? (
            <g fill={c.base} {...linea}>
              <path className={mueve} style={brazo(-1)} d="M48 128c-16 4-32 0-34-13-1-9 3-18 8-26l13 5c-3 6-4 11-3 14 8-9 20-7 24 2Z" />
              <path className={mueve} style={brazo(1)} d="M152 128c16 4 32 0 34-13 1-9-3-18-8-26l-13 5c3 6 4 11 3 14-8-9-20-7-24 2Z" />
              {nivel >= 4 && <path d="M34 110c4-3 9-3 12 0M166 110c-4-3-9-3-12 0" fill="none" />}
            </g>
          ) : (
            nivel >= 1 && (
              <g fill="none" {...linea} strokeWidth="9">
                <path className={mueve} style={brazo(-1)} d="M46 132c-9 1-15 6-18 12" />
                <path className={mueve} style={brazo(1)} d="M154 132c9 1 15 6 18 12" />
              </g>
            )
          )}
          {nivel >= 1 && (
            <g fill={c.oscuro}>
              <ellipse cx="78" cy="185" rx="15" ry="7" />
              <ellipse cx="122" cy="185" rx="15" ry="7" />
            </g>
          )}
          {/* El cuerpo, con la gota de la marca de punta para arriba. */}
          <path d="M100 58c10 16 60 34 60 78 0 32-26 48-60 48s-60-16-60-48c0-44 50-62 60-78Z" fill={`url(#${id})`} {...linea} />
          {nivel >= 4 && <path d="M54 101c26-11 66-11 92 0l5 11c-30-12-72-12-102 0Z" fill={nivel === 6 ? "#f1bb45" : "#fff"} stroke={c.oscuro} strokeWidth="3" strokeLinejoin="round" />}
          <g fill="#c0664f" opacity="0.35">
            <ellipse cx="66" cy="146" rx="9" ry="6" />
            <ellipse cx="134" cy="146" rx="9" ry="6" />
          </g>
          {dormido || nivel === 0 ? (
            <path d="M70 133c4 5 12 5 16 0M114 133c4 5 12 5 16 0M94 150c4 2 8 2 12 0" fill="none" stroke={tinta} strokeWidth="4" strokeLinecap="round" />
          ) : (
            <g>
              <g className="brote-parpadea" style={{ transformOrigin: "100px 131px", transformBox: "view-box" }}>
                <ellipse cx="78" cy="131" rx="7.5" ry="9.5" fill={tinta} />
                <ellipse cx="122" cy="131" rx="7.5" ry="9.5" fill={tinta} />
                <circle cx="81" cy="127" r="2.8" fill="#fff" />
                <circle cx="125" cy="127" r="2.8" fill="#fff" />
              </g>
              <path d="M86 147c6 12 22 12 28 0Z" fill="#8c3f2a" stroke={tinta} strokeWidth="3.5" strokeLinejoin="round" />
            </g>
          )}
          {nivel === 5 && (
            <g>
              <path d="M92 160l8 9 8-9" fill="none" stroke="#3f6a70" strokeWidth="5" />
              <circle cx="100" cy="174" r="9" fill="#f1bb45" stroke="#8a6212" strokeWidth="2.5" />
            </g>
          )}
          {nivel === 6 && <path d="M72 74 66 42l19 14 15-22 15 22 19-14-6 32c-18-7-38-7-56 0Z" fill="#f1bb45" stroke="#8a6212" strokeWidth="3.5" strokeLinejoin="round" />}
        </g>
      </g>
      {dormido && nivel > 0 && (
        <g fill="none" stroke="#7a5418" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M158 62h14l-14 16h14" />
          <path d="M180 34h10l-10 12h10" strokeWidth="3" />
        </g>
      )}
    </svg>
  );
}

// Brote para tocar: cada toque, un truco distinto y algo que dice. Dormido,
// se acomoda y sigue durmiendo.
const TRUCOS: { cual: Truco; dice: string }[] = [
  { cual: "vuelta", dice: "¡Mirá esta vuelta!" },
  { cual: "baile", dice: "¡A bailar!" },
  { cual: "voltereta", dice: "¡Upa, voltereta!" },
  { cual: "salta", dice: "¡Yupi!" },
];
export function BroteVivo({ nivel, dormido, lado, saluda = false }: { nivel: number; dormido: boolean; lado: number; saluda?: boolean }) {
  const [vez, setVez] = useState(0);
  // Al abrir la ventana saluda bailando, sin que lo toquen.
  const [saludo, setSaludo] = useState(false);
  useEffect(() => {
    if (!saluda || dormido) return;
    const t = setTimeout(() => setSaludo(true), 250);
    return () => clearTimeout(t);
  }, [saluda, dormido]);
  const quieto = dormido || nivel === 0;
  const t = TRUCOS[(vez - 1 + TRUCOS.length) % TRUCOS.length];
  const truco = vez > 0 ? { cual: quieto ? ("dormido" as const) : t.cual, vez } : saludo ? { cual: "baile" as const, vez: 0 } : null;
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-label="Tocar a Brote"
        onClick={() => {
          setVez((v) => v + 1);
          vibrarToque();
        }}
        className="block touch-manipulation cursor-pointer select-none rounded-caja border-0 bg-transparent p-0 focus-visible:outline-3 focus-visible:outline-verde-profundo"
      >
        <Brote nivel={nivel} dormido={dormido} lado={lado} truco={truco} />
      </button>
      <span role="status">
        {vez > 0 && (
          <span key={vez} className="im-check pointer-events-none absolute -top-1 left-1/2 whitespace-nowrap rounded-full bg-tinta px-3 py-1 text-base font-semibold text-white" style={{ translate: "-50% 0" }}>
            {quieto ? "Zzz…" : t.dice}
          </span>
        )}
      </span>
    </span>
  );
}

// Brote en Mi menú, arriba del camino: vive en el paisaje. Tocarlo abre su
// ventana, sin salir de la pantalla.
export function BroteEnCamino({ r, festeja, vos }: { r: Racha; festeja: number; vos: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const { nivel } = etapaBrote(r.dias);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAbierta(true);
          vibrarToque();
        }}
        aria-haspopup="dialog"
        aria-label={`Brote. Racha: ${r.dias} ${r.dias === 1 ? "día" : "días"}`}
        className="absolute right-3 top-2 z-10 flex cursor-pointer items-end gap-0.5 rounded-caja border-0 bg-transparent p-1 font-sans text-tinta focus-visible:outline-3 focus-visible:outline-tinta"
      >
        <Brote nivel={nivel} dormido={!r.hoy} lado={74} chico truco={festeja ? { cual: "salta", vez: festeja } : null} />
        <span aria-hidden="true" className="-ml-3 min-w-8 rounded-full bg-white px-2 text-center text-lectura font-bold leading-7 shadow-suave">{r.dias}</span>
      </button>
      {/* Fuera del paisaje, que recorta y queda debajo del menú de la app. */}
      {abierta && createPortal(<VentanaBrote r={r} vos={vos} onCerrar={() => setAbierta(false)} />, document.body)}
    </>
  );
}

function VentanaBrote({ r, vos, onCerrar }: { r: Racha; vos: boolean; onCerrar: () => void }) {
  const { nivel, etapa } = etapaBrote(r.dias);
  return (
    <Modal onClose={onCerrar} bare>
      <div className="grid justify-items-center px-5 pt-12" style={{ background: `linear-gradient(180deg, ${COLOR[nivel].fondo} 0%, #fff 100%)` }}>
        <BroteVivo nivel={nivel} dormido={!r.hoy} lado={190} saluda />
        <h2 className="m-0 mt-2 text-center font-serif text-titulo font-normal leading-tight text-tinta">
          {r.dias === 0 ? "Conocé a Brote" : `${r.dias} ${r.dias === 1 ? "día seguido" : "días seguidos"}`}
        </h2>
        <p className="m-0 text-base text-tinta-suave">{etapa.nombre} · Tocalo y mirá qué hace</p>
      </div>
      <div className="px-5 pb-7 sm:px-7">
        <DatosRacha r={r} />
        <h3 className="m-0 mb-2 mt-5 font-sans text-base font-semibold text-tinta">Así crece</h3>
        <ol className="m-0 grid list-none grid-cols-6 p-0">
          {ETAPAS_BROTE.slice(1).map((e, i) => {
            const llego = r.dias >= e.desde;
            return (
              <li key={e.desde} className="grid justify-items-center gap-0.5">
                <span className={llego ? "" : "opacity-45 grayscale"}><Brote nivel={i + 1} lado={50} chico /></span>
                <span className={`text-base ${i + 1 === nivel ? "font-bold text-tinta" : "text-tinta-suave"}`}>
                  {e.desde}
                  <span className="sr-only"> {e.desde === 1 ? "día" : "días"}: {e.nombre}{llego ? ", ya llegó" : ""}</span>
                </span>
              </li>
            );
          })}
        </ol>
        <p className="m-0 mt-3 text-base leading-relaxed text-tinta-suave">Brote suma un día cuando {vos ? "anotás" : "alguien anota"} una comida o el agua. Los números son los días de racha para cada cambio.</p>
      </div>
    </Modal>
  );
}

const letra = (iso: string) => "DLKMJVS"[aFecha(iso).getDay()];
const EN_PALABRAS = { si: "anotado", guardado: "guardado", no: "sin anotar", pendiente: "todavía sin anotar" };

// La racha en grande, en Mediciones.
export function CajaRacha({ r, menu, vos }: { r: Racha; menu: string; vos: boolean }) {
  const { nivel, etapa } = etapaBrote(r.dias);
  const c = COLOR[nivel];
  return (
    <section id="racha" aria-labelledby="racha-t" className="scroll-mt-24 overflow-hidden rounded-caja px-5 pb-5 pt-4 ring-1 ring-borde sm:px-7" style={{ background: `linear-gradient(170deg, ${c.fondo} 0%, #fff 78%)` }}>
      <div className="flex items-center gap-4 sm:gap-7">
        <div className="-ml-2 max-[374px]:-ml-4">
          <BroteVivo nivel={nivel} dormido={!r.hoy} lado={156} />
        </div>
        <div className="min-w-0">
          <h2 id="racha-t" className="m-0 font-sans text-base font-semibold text-tinta">La racha{vos ? "" : " de la casa"}</h2>
          <p className="m-0 mt-2.5 text-tinta">
            <span className="block font-serif text-[64px] leading-[0.85]">{r.dias}</span>
            <span className="mt-1.5 block text-lectura font-semibold leading-tight">{r.dias === 1 ? "día seguido" : "días seguidos"}</span>
          </p>
          <p className="m-0 mt-1 text-base text-tinta-suave">{etapa.nombre}</p>
        </div>
      </div>
      <DatosRacha r={r} />
      {!r.hoy && (
        <Button to={menu} fullWidth className="mt-3">
          Anotar algo de hoy
        </Button>
      )}
    </section>
  );
}
// La semana, lo que falta para el próximo cambio y la regla del escudo.
function DatosRacha({ r }: { r: Racha }) {
  const { nivel, sigue, avance } = etapaBrote(r.dias);
  const c = COLOR[nivel];
  return (
    <>
      <ul aria-label="Los últimos siete días" className="m-0 mt-3 grid list-none grid-cols-7 p-0">
        {r.semana.map((d) => (
          <li key={d.fecha} className="grid justify-items-center gap-1">
            <span
              aria-hidden="true"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-[22%_50%_50%_50%] ${d.estado === "no" ? "bg-borde/60" : d.estado === "si" ? "text-white" : "border-2 border-dashed bg-white"}`}
              style={d.estado === "si" ? { background: c.oscuro } : d.estado === "no" ? undefined : { borderColor: c.oscuro, color: c.oscuro }}
            >
              {d.estado === "si" ? <Visto /> : d.estado === "guardado" ? <Escudo /> : null}
            </span>
            <span aria-hidden="true" className={`text-base ${d.estado === "pendiente" || d === r.semana[6] ? "font-bold text-tinta" : "font-semibold text-tinta-suave"}`}>{letra(d.fecha)}</span>
            <span className="sr-only">{aFecha(d.fecha).toLocaleDateString("es-CR", { weekday: "long" })}: {EN_PALABRAS[d.estado]}</span>
          </li>
        ))}
      </ul>
      {sigue && r.dias > 0 && (
        <span aria-hidden="true" className="mt-4 block h-3 overflow-hidden rounded-full bg-borde/70">
          <span className="block h-full rounded-full" style={{ width: `${Math.max(6, avance * 100)}%`, background: c.oscuro }} />
        </span>
      )}
      <p className="m-0 mt-3 text-lectura leading-snug text-tinta">{fraseBrote(r)}</p>
      <p className="m-0 mt-2 text-base leading-snug text-tinta-suave">
        {r.semana.some((d) => d.estado === "guardado") ? "El escudo es un día guardado: uno suelto sin anotar no corta la racha." : r.mejor > r.dias ? `La mejor racha fue de ${r.mejor} días.` : "Si un día no se puede, la racha se guarda."}
      </p>
    </>
  );
}
function Escudo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
      <path d="M12 3.5 5 6v5.5c0 4.3 2.8 7.2 7 9 4.2-1.8 7-4.7 7-9V6Z" />
    </svg>
  );
}
