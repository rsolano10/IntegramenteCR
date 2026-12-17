import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { crearAzar, nuevaSemilla } from "../../../lib/actividades/azar";
import type { ClaraAudio } from "../../../lib/movimiento/claraAudio";
import { crearCarretas, type EstadoCarretas } from "../../../lib/movimiento/fase2/carretas";
import { crearLluvia, type EstadoLluvia, type Golpe, type NivelLluvia } from "../../../lib/movimiento/fase2/lluvia";
import { confiable, type PoseFrame, type Side } from "../../../lib/movimiento/pose/tipos";
import type { KneeLift } from "../../../lib/movimiento/simon/detector";
import { textoFrase } from "../../../lib/movimiento/simon/juego";
import type { Ritmo } from "../../../lib/movimiento/simon/reglas";
import { golpeTambor, gotaZinc, pasoCarreta } from "../../../lib/movimiento/sonidos";
import { roseton } from "../../../lib/actividades/roseton";
import { P } from "../pueblo/paleta";
import { BotonParar } from "./EscenarioSimon";
import { Confeti } from "./PiezasSimon";
import { ahoraSeg } from "./useBucleSimon";

// Las pantallas de juego de la Fase 2 en casa: «El desfile de carretas» y
// «La lluvia en el zinc», con cámara o sin cámara. Como en Simón dice: nada
// en el centro mientras se juega (ahí está la persona), la voz de Clara, sin
// puntos ni números de desempeño, y «Parar» con confirmación.

interface JuegoConBucle<E extends { vozPendiente: { clave: string; ficha: number } | null }> {
  comenzar(now: number): E;
  actualizar(pose: PoseFrame | null, now: number): E;
  vozTermino(ficha: number, now: number): void;
}

// El bucle: en cada cuadro, la pose confiable al juego; la voz que pide, a Clara.
function useBucle<E extends { vozPendiente: { clave: string; ficha: number } | null }>(juego: JuegoConBucle<E>, poseRef: React.RefObject<PoseFrame | null> | null, clara: ClaraAudio, alCuadro: (e: E) => void) {
  const [estado, setEstado] = useState<E | null>(null);
  const alCuadroRef = useRef(alCuadro);
  alCuadroRef.current = alCuadro;
  useEffect(() => {
    let id = 0;
    let ultimaFicha = 0;
    setEstado(juego.comenzar(ahoraSeg()));
    const paso = () => {
      const crudo = poseRef?.current ?? null;
      const e = juego.actualizar(crudo ? confiable(crudo) : null, ahoraSeg());
      if (e.vozPendiente && e.vozPendiente.ficha !== ultimaFicha) {
        ultimaFicha = e.vozPendiente.ficha;
        clara.decir(e.vozPendiente.clave, e.vozPendiente.ficha, (f) => juego.vozTermino(f, ahoraSeg()));
      }
      alCuadroRef.current(e);
      setEstado(e);
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => {
      cancelAnimationFrame(id);
      clara.detener();
    };
  }, [juego, poseRef, clara]);
  return estado;
}

const tarjeta = "grid gap-1.5 rounded-[22px] bg-fondo-papel/95 p-4 shadow-elevada";
const ceja = "m-0 text-[15px] font-semibold uppercase tracking-[0.14em] text-tinta-suave";

function Marco({ conCamara, titulo, onParar, arriba, abajo, terminado, cierre, celebrar, aviso }: { conCamara: boolean; titulo: string; onParar: () => void; arriba?: ReactNode; abajo?: ReactNode; terminado: boolean; cierre: ReactNode; celebrar: number | null; aviso?: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-hidden text-tinta" role="application" aria-label={titulo}>
      {!conCamara && <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,#f7f4e9,#ebe6ce)]" aria-hidden="true" />}
      <Confeti desde={celebrar} />
      {terminado ? (
        <div className="absolute inset-0 flex overflow-y-auto p-6 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]"><div className="m-auto flex w-full justify-center">{cierre}</div></div>
      ) : (
        // Celular acostado (variante «bajo»): dos columnas a los costados y el
        // centro libre para la persona; cada columna con su propio scroll.
        <div className="absolute inset-0 flex flex-col justify-between gap-3 p-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] bajo:flex-row bajo:items-stretch">
          <div className={`grid gap-3 bajo:-m-4 bajo:min-h-0 bajo:content-start bajo:overflow-y-auto bajo:p-4 ${conCamara ? "bajo:w-[34%]" : "bajo:flex-1"}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="m-0 rounded-full bg-fondo-papel/95 px-4 py-2 text-[16px] font-semibold text-tinta shadow-elevada">{titulo}</p>
              <div className="bajo:hidden">
                <BotonParar onParar={onParar} />
              </div>
            </div>
            {arriba}
          </div>
          {aviso && (
            <div className="flex justify-center bajo:absolute bajo:inset-x-[35%] bajo:top-1/2 bajo:-translate-y-1/2 bajo:pointer-events-none" role="status" aria-live="polite">
              {aviso}
            </div>
          )}
          <div className={`bajo:-m-4 bajo:flex bajo:min-h-0 bajo:flex-col bajo:items-end bajo:gap-3 bajo:overflow-y-auto bajo:p-4 ${conCamara ? "max-w-xl bajo:w-[34%]" : "mx-auto w-full max-w-xl bajo:mx-0 bajo:w-[44%]"}`}>
            <div className="hidden bajo:block">
              <BotonParar onParar={onParar} />
            </div>
            <div className="w-full bajo:my-auto">{abajo}</div>
          </div>
        </div>
      )}
    </div>
  );
}

const Chip = ({ children }: { children: ReactNode }) => <p className="m-0 rounded-full bg-fondo-papel px-5 py-3 text-center text-[19px] font-semibold text-tinta shadow-elevada">{children}</p>;

// ——— El desfile de carretas ———

export function JuegoCarretas({
  pasos,
  ritmo,
  rodillas,
  poseRef,
  clara,
  onParar,
  onFin,
  cierre,
}: {
  pasos: number;
  ritmo: Ritmo;
  rodillas: KneeLift | null;
  // null: sin cámara.
  poseRef: React.RefObject<PoseFrame | null> | null;
  clara: ClaraAudio;
  onParar: (pasosDados: number) => void;
  onFin: (pasosDados: number) => void;
  cierre: (alSeguir: () => void, frase: string) => ReactNode;
}) {
  const conCamara = !!poseRef;
  const juego = useMemo(
    () => crearCarretas({ pasos, ritmo, sinCamara: !conCamara, kneeLift: rodillas }),
    // Se fija al empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const ultimo = useRef({ pulso: 0, paso: 0 });
  const e = useBucle<EstadoCarretas>(juego, poseRef, clara, (es) => {
    if (es.pulso !== ultimo.current.pulso) {
      ultimo.current.pulso = es.pulso;
      if (es.fase === "marchando") golpeTambor(es.pulso % 4 === 1);
    }
    if (es.paso && es.paso.n !== ultimo.current.paso) {
      ultimo.current.paso = es.paso.n;
      // Sin cámara la carreta avanza con el tambor: no hace falta otro sonido.
      if (conCamara) pasoCarreta();
    }
  });
  if (!e) return null;
  const marchando = e.fase === "marchando";
  return (
    <Marco
      conCamara={conCamara}
      titulo="El desfile de carretas"
      onParar={() => {
        clara.detener();
        onParar(e.pasos);
      }}
      terminado={e.fase === "terminado"}
      celebrar={e.celebrar}
      cierre={cierre(() => onFin(e.pasos), textoFrase(e.fraseFinal ?? "end-carretas"))}
      arriba={<Camino progreso={e.progreso} pulso={e.pulso} marchando={marchando} pasos={e.pasos} meta={e.meta} />}
      aviso={e.sinVer ? <Chip>No te veo las rodillas. Acomodá la cámara para que se vean.</Chip> : e.ayuda ? <Chip>Levantá una rodilla al ritmo del tambor.</Chip> : null}
      abajo={
        <div className={tarjeta}>
          <p className={ceja}>{marchando ? "A marchar" : "El desfile de carretas"}</p>
          <p className="m-0 text-[20px] font-semibold leading-snug">Una rodilla y después la otra, al ritmo del tambor.</p>
          <p className="m-0 text-[17px] leading-snug text-tinta-suave">En cada paso, decí en voz alta un cantón de Costa Rica.</p>
          {conCamara && marchando && <Rodillas valores={e.rodillas} />}
        </div>
      }
    />
  );
}

// El camino a Sarchí: la carreta avanza con cada paso; el tambor late con cada pulso.
function Camino({ progreso, pulso, marchando, pasos, meta }: { progreso: number; pulso: number; marchando: boolean; pasos: number; meta: number }) {
  const x = 12 + progreso * 236;
  return (
    <div className="rounded-[22px] bg-fondo-papel/95 p-3 shadow-elevada">
      <svg viewBox="0 0 320 76" className="block h-auto w-full max-h-[22vh] bajo:max-h-[30vh]" role="img" aria-label={`La carreta va por el paso ${pasos} de ${meta}, camino a Sarchí`}>
        <path d="M8 56 H300" stroke={P.tierra} strokeOpacity="0.3" strokeWidth="3" strokeDasharray="8 8" />
        <g transform="translate(282 22)">
          <rect x="0" y="12" width="26" height="22" fill={P.cal} stroke={P.tierra} strokeWidth="1.5" />
          <path d="M-3 14 L13 2 L29 14 Z" fill={P.grano} />
        </g>
        <text x="295" y="68" textAnchor="middle" fontSize="9" fill={P.tierra} fontWeight="600">
          Sarchí
        </text>
        <g transform={`translate(${x} 18)`} style={{ transition: "transform 300ms ease-out" }}>
          <rect x="0" y="4" width="40" height="20" rx="2" fill={P.naranja} stroke={P.tierra} strokeWidth="1.5" />
          <g transform="translate(9 18)">
            <circle cx="11" cy="11" r="11" fill={P.mostaza} stroke={P.tierra} strokeWidth="1.5" />
            <svg x="1" y="1" width="20" height="20" viewBox="0 0 100 100">
              <g transform={`rotate(${pasos * 45} 50 50)`} style={{ transition: "transform 300ms ease-out" }}>
                {roseton({ petalos: 8, anillos: 1, forma: "gota", colores: [P.naranja, P.grano] }).map((f, i) => (
                  <path key={i} d={f.d} fill={f.fill} />
                ))}
              </g>
            </svg>
          </g>
        </g>
      </svg>
      {/* El tambor: late con cada pulso (también se oye). */}
      {marchando && (
        <div className="mt-1 flex items-center justify-center gap-2" aria-hidden="true">
          <span className="relative inline-flex h-5 w-5">
            <span key={pulso} className="absolute inline-flex h-full w-full rounded-full bg-verde-profundo opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex h-5 w-5 rounded-full bg-verde-profundo" />
          </span>
          <span className="text-[15px] font-semibold text-tinta-suave">Al ritmo del tambor</span>
        </div>
      )}
    </div>
  );
}

// Cuánto sube cada rodilla (en espejo: la izquierda de la persona a la izquierda de la pantalla).
function Rodillas({ valores }: { valores: Record<Side, number> }) {
  return (
    <div className="mt-1 grid grid-cols-2 gap-3" aria-hidden="true">
      {(["left", "right"] as const).map((s) => (
        <div key={s} className="grid gap-1">
          <span className="text-[14px] font-semibold text-tinta-suave">Rodilla {s === "left" ? "izquierda" : "derecha"}</span>
          <div className="h-3 overflow-hidden rounded-full bg-borde/60">
            <div className="h-full rounded-full bg-verde-profundo transition-[width] duration-100" style={{ width: `${Math.round(valores[s] * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ——— La lluvia en el zinc ———

export function JuegoLluvia({
  patrones,
  nivel,
  ritmo,
  poseRef,
  clara,
  onParar,
  onFin,
  cierre,
}: {
  patrones: number;
  nivel: NivelLluvia;
  ritmo: Ritmo;
  poseRef: React.RefObject<PoseFrame | null> | null;
  clara: ClaraAudio;
  onParar: (jugados: number) => void;
  onFin: (jugados: number) => void;
  cierre: (alSeguir: () => void, frase: string) => ReactNode;
}) {
  const conCamara = !!poseRef;
  const juego = useMemo(
    () => crearLluvia({ patrones, nivel, ritmo, sinCamara: !conCamara }, crearAzar(nuevaSemilla())),
    // Se fija al empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const ultima = useRef(0);
  const [cayendo, setCayendo] = useState<{ n: number; golpe: Golpe; tipo: string } | null>(null);
  const e = useBucle<EstadoLluvia>(juego, poseRef, clara, (es) => {
    if (es.gota && es.gota.n !== ultima.current) {
      ultima.current = es.gota.n;
      gotaZinc(es.gota.golpe.rodilla);
      setCayendo(es.gota);
    }
  });
  // La gota se ve un momento y se va.
  useEffect(() => {
    if (!cayendo) return;
    const t = window.setTimeout(() => setCayendo((c) => (c?.n === cayendo.n ? null : c)), 650);
    return () => window.clearTimeout(t);
  }, [cayendo]);
  if (!e) return null;
  const cruzadas = nivel >= 2;
  let cuerpo: ReactNode;
  switch (e.fase) {
    case "intro":
      cuerpo = (
        <>
          <p className={ceja}>La lluvia en el zinc</p>
          <p className="m-0 text-[20px] font-semibold leading-snug">Mirá y escuchá dónde cae la lluvia. Después, repetilo con palmadas en tus rodillas.</p>
          {cruzadas && <p className="m-0 text-[17px] leading-snug text-tinta-suave">Si la gota dice «mano derecha» y cae a la izquierda, cruzás: la mano derecha a la rodilla izquierda.</p>}
        </>
      );
      break;
    case "mostrando":
      cuerpo = (
        <>
          <p className={ceja}>Está lloviendo</p>
          <p className="m-0 text-[20px] font-semibold leading-snug">Mirá y escuchá…</p>
        </>
      );
      break;
    case "turno":
      cuerpo = (
        <>
          <p className={ceja}>Ahora vos</p>
          <p className="m-0 text-[20px] font-semibold leading-snug">Palmadas en las rodillas, en el mismo orden.</p>
          <Gotas total={e.patron.length} hechas={e.indice} />
          {e.esperaListo && (
            <button type="button" onClick={() => juego.listo(ahoraSeg())} className="mt-2 min-h-14 rounded-2xl border-0 bg-verde-profundo px-5 text-[19px] font-bold text-white cursor-pointer hover:bg-tinta focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital">
              Listo, siguiente
            </button>
          )}
        </>
      );
      break;
    case "resultado":
      cuerpo = e.resultado ? (
        <p className={`m-0 rounded-xl px-3 py-2 text-[19px] font-bold leading-snug ${e.resultado.positivo ? "bg-[#e7f0f0] text-verde-profundo" : "bg-mostaza-vital/70 text-tinta"}`} aria-live="polite">
          {textoFrase(e.resultado.clave)}
        </p>
      ) : null;
      break;
    default:
      cuerpo = null;
  }
  const jugados = Math.min(e.ronda + (e.fase === "terminado" ? 0 : 1), e.rondas);
  return (
    <Marco
      conCamara={conCamara}
      titulo="La lluvia en el zinc"
      onParar={() => {
        clara.detener();
        onParar(jugados);
      }}
      terminado={e.fase === "terminado"}
      celebrar={e.celebrar}
      cierre={cierre(() => onFin(e.rondas), textoFrase(e.fraseFinal ?? "end-lluvia"))}
      arriba={<Techos cayendo={cayendo} cruzadas={cruzadas} ronda={e.ronda} rondas={e.rondas} />}
      aviso={e.sinVer ? <Chip>No te veo bien las manos o las rodillas. Esperame un momento.</Chip> : null}
      abajo={cuerpo ? <div className={tarjeta}>{cuerpo}</div> : null}
    />
  );
}

// Dos techos de zinc: el de la izquierda de la pantalla es la rodilla
// izquierda (la pantalla es un espejo). La gota que cae se ve un momento.
function Techos({ cayendo, cruzadas, ronda, rondas }: { cayendo: { n: number; golpe: Golpe; tipo: string } | null; cruzadas: boolean; ronda: number; rondas: number }) {
  return (
    <div className="rounded-[22px] bg-fondo-papel/95 p-3 shadow-elevada">
      <p className="m-0 mb-1 text-center text-[15px] font-semibold text-tinta-suave tabular-nums">
        Lluvia {Math.min(ronda + 1, rondas)} de {rondas}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {(["left", "right"] as const).map((lado) => {
          const g = cayendo && cayendo.golpe.rodilla === lado ? cayendo : null;
          return (
            <div key={lado} className="grid justify-items-center gap-1">
              <svg viewBox="0 0 140 80" className="block h-auto w-full max-h-[18vh] bajo:max-h-[26vh]" aria-hidden="true">
                <path d="M6 70 L70 30 L134 70 Z" fill={g ? P.profundo : P.serenidad} stroke={P.tierra} strokeWidth="2" style={{ transition: "fill 150ms" }} />
                {Array.from({ length: 7 }, (_, i) => {
                  const x = 16 + i * 18;
                  return <path key={i} d={`M${x} ${70 - Math.max(0, 40 - Math.abs(x - 70) * 0.62)} V70`} stroke={P.tierra} strokeOpacity="0.4" strokeWidth="1.5" />;
                })}
                {g && <path key={g.n} d="M70 2 q9 15 0 20 q-9 -5 0 -20 Z" fill={P.profundo} className="motion-safe:animate-bounce" />}
              </svg>
              <span className="text-[16px] font-semibold text-tinta">Rodilla {lado === "left" ? "izquierda" : "derecha"}</span>
              <span className={`min-h-6 text-[15px] font-bold ${g && cruzadas ? "text-verde-profundo" : "text-transparent"}`} aria-live="polite">
                {g ? `Mano ${g.golpe.mano === "left" ? "izquierda" : "derecha"}` : "·"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Gotas({ total, hechas }: { total: number; hechas: number }) {
  return (
    <div className="mt-1 flex flex-wrap gap-2" role="img" aria-label={`Van ${hechas} de ${total} palmadas`}>
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} width="22" height="28" viewBox="0 0 22 28" aria-hidden="true">
          <path d="M11 1 C 16 10 21 15 21 19 a10 9 0 0 1 -20 0 C1 15 6 10 11 1 Z" fill={i < hechas ? P.profundo : "none"} stroke={P.profundo} strokeWidth="2" />
        </svg>
      ))}
    </div>
  );
}
