import { useEffect, useRef, useState } from "react";
import { Colocador, evaluarEncuadre, factorCuadro, SENTADO, type Evaluacion } from "../../../lib/movimiento/pose/encuadre";
import { confiable, type PoseFrame } from "../../../lib/movimiento/pose/tipos";
import { plataforma } from "../../../lib/plataforma";
import { leerEnVoz } from "../../../lib/voz";
import type { EstadoCamara } from "./useCamaraPose";
import { SelectorCamara } from "./SelectorCamara";

// Antes de jugar: seguridad y colocación frente a la cámara.
//   - Casa: casillas obligatorias de seguridad y un asistente para la familia
//     (dónde apoyar el teléfono, luz, ropa).
//   - Consultorio: una sola confirmación y la colocación la hace el profesional.
// La colocación se avisa solo en pantalla (texto grande con «Escuchar»).

const CASILLAS = ["Una silla firme, sin ruedas y sin brazos que estorben.", "Los pies apoyados en el piso.", "Sin alfombras sueltas ni objetos alrededor."];

export function Seguridad({ variante, onListo, onVolver }: { variante: "casa" | "consultorio"; onListo: () => void; onVolver?: () => void }) {
  const [marcadas, setMarcadas] = useState<boolean[]>(() => CASILLAS.map(() => false));
  const [okConsultorio, setOkConsultorio] = useState(false);
  const todas = variante === "casa" ? marcadas.every(Boolean) : okConsultorio;
  return (
    // Celular acostado: dos columnas (título, nota y botones a la izquierda;
    // las casillas a la derecha) para que todo entre sin bajar.
    <div className="mx-auto grid w-full max-w-xl gap-4 rounded-[26px] bg-fondo-papel p-5 sm:p-7 text-tinta shadow-elevada bajo:max-w-4xl bajo:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] bajo:content-start bajo:gap-x-6 bajo:gap-y-3 bajo:p-5">
      <div className="grid gap-4 bajo:gap-2">
        <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.16em] text-tinta-tenue">Antes de empezar</p>
        <h2 className="m-0 font-serif text-[28px] font-normal leading-tight bajo:text-[24px]">Siempre en la silla y con calma</h2>
      </div>
      {variante === "casa" ? (
        <ul className="m-0 grid list-none content-center gap-2 p-0 bajo:col-start-2 bajo:row-span-3 bajo:row-start-1">
          {CASILLAS.map((c, i) => (
            <li key={c}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-borde bg-white px-4 py-3 text-[17px] font-semibold">
                <input type="checkbox" checked={marcadas[i]} onChange={(ev) => setMarcadas((m) => m.map((v, k) => (k === i ? ev.target.checked : v)))} className="h-6 w-6 shrink-0 accent-[#3f6a70]" />
                {c}
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-borde bg-white px-4 py-3 text-[17px] font-semibold bajo:col-start-2 bajo:row-span-3 bajo:row-start-1 bajo:self-center">
          <input type="checkbox" checked={okConsultorio} onChange={(ev) => setOkConsultorio(ev.target.checked)} className="h-6 w-6 shrink-0 accent-[#3f6a70]" />
          Silla firme y espacio despejado.
        </label>
      )}
      {variante === "casa" && <p className="m-0 text-[15px] leading-relaxed text-tinta-suave">Recomendado: alguien de la familia cerca la primera vez. Si algo duele o marea, paren.</p>}
      <div className="flex flex-wrap gap-2 bajo:self-end">
        {onVolver && (
          <button type="button" onClick={onVolver} className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold text-tinta cursor-pointer">
            Volver
          </button>
        )}
        <button type="button" disabled={!todas} onClick={onListo} className="min-h-14 flex-1 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-default">
          Seguir
        </button>
      </div>
    </div>
  );
}

// Silueta guía: dónde sentarse (port de TargetSilhouette, perfil sentado).
function Silueta({ w, h, ok }: { w: number; h: number; ok: boolean }) {
  const factor = factorCuadro(w / Math.max(1, h));
  const torso = SENTADO.troncoObjetivo * h * factor;
  const cx = w / 2;
  const neckY = (0.5 - (0.5 - SENTADO.cuelloY) * factor) * h;
  const hombro = torso * 0.46;
  const cadera = torso * 0.3;
  const cabeza = torso * 0.24;
  const hipY = neckY + torso;
  const d = [
    `M${cx - hombro} ${neckY + torso * 0.08}`,
    `Q${cx} ${neckY - torso * 0.08} ${cx + hombro} ${neckY + torso * 0.08}`,
    `L${cx + cadera} ${hipY}L${cx - cadera} ${hipY}Z`,
    ...[-1, 1].map((s) => `M${cx + s * cadera * 0.4} ${hipY}L${cx + s * cadera * 1.1} ${hipY + torso * 0.3}L${cx + s * cadera * 1.1} ${Math.min(h * 0.98, hipY + torso * 1.05)}`),
  ].join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      <ellipse cx={cx} cy={neckY - cabeza * 1.15} rx={cabeza} ry={cabeza * 1.1} fill={ok ? "rgba(106,150,156,0.3)" : "none"} stroke={ok ? "#6a969c" : "rgba(247,244,233,0.9)"} strokeWidth={ok ? 5 : 4} strokeDasharray={ok ? undefined : "14 10"} />
      <path d={d} fill={ok ? "rgba(106,150,156,0.3)" : "none"} stroke={ok ? "#6a969c" : "rgba(247,244,233,0.9)"} strokeWidth={ok ? 5 : 4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={ok ? undefined : "14 10"} />
    </svg>
  );
}

const LUZ_MINIMA = 0.22;

function comoHabilitar(): string {
  if (plataforma === "ios") return "Abrí Ajustes, buscá IntegraMente y activá Cámara.";
  if (plataforma === "android") return "Abrí Ajustes, Aplicaciones, IntegraMente, Permisos, y activá Cámara.";
  return "Tocá el candado o el ícono de cámara en la barra de direcciones y permití la cámara.";
}

export function Colocacion({
  variante,
  estado,
  luz,
  contraluz = false,
  poseRef,
  onEmpezar,
  onSinCamara,
  onVolver,
  camaras = [],
  camaraId = null,
  onCambiarCamara,
  rodillas = "si",
}: {
  variante: "casa" | "consultorio";
  // "si": hacen falta (con la opción de jugar sin ellas); "no": no se piden
  // (solo brazos); "necesarias": el juego no anda sin ellas (sin la opción).
  rodillas?: "si" | "no" | "necesarias";
  estado: EstadoCamara;
  luz: number | null;
  // Mucha luz detrás de la persona.
  contraluz?: boolean;
  poseRef: React.RefObject<PoseFrame | null>;
  // sinRodillas: la cámara no las ve y se juega sin movimientos de rodillas.
  onEmpezar: (empezoIgual: boolean, segundos: number, opciones?: { sinRodillas?: boolean }) => void;
  onSinCamara?: () => void;
  onVolver?: () => void;
  // Elegir otra cámara (si hay más de una).
  camaras?: MediaDeviceInfo[];
  camaraId?: string | null;
  onCambiarCamara?: (id: string | null) => void;
}) {
  const [ev, setEv] = useState<Evaluacion | null>(null);
  const [listo, setListo] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const [mostrarIgual, setMostrarIgual] = useState(false);
  // Todo bien salvo las rodillas durante 5 s: se ofrece jugar sin ellas.
  const [sinRodillas, setSinRodillas] = useState(false);
  const rodillasDesde = useRef<number | null>(null);
  const [tam, setTam] = useState({ w: 1280, h: 720 });
  const caja = useRef<HTMLDivElement>(null);
  const inicio = useRef(performance.now());

  // Pantalla encendida mientras se prepara y juega.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    wl?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => {
      lock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const c = new Colocador({ rodillas: rodillas !== "no" });
    let id = 0;
    const paso = () => {
      const now = performance.now();
      const p = poseRef.current;
      const pc = p ? confiable(p) : null;
      const e = c.actualizar(pc, now);
      setEv(e);
      if (e.problema === "faltaRodillas" && evaluarEncuadre(pc, { rodillas: false }).problema === "ok") rodillasDesde.current ??= now;
      else rodillasDesde.current = null;
      setSinRodillas(rodillasDesde.current !== null && now - rodillasDesde.current > 5000);
      setListo(c.listo(now));
      setProgreso(c.progresoListo(now));
      if (now - inicio.current > 20000) setMostrarIgual(true);
      const r = caja.current?.getBoundingClientRect();
      if (r && (Math.round(r.width) !== tam.w || Math.round(r.height) !== tam.h)) setTam({ w: Math.round(r.width), h: Math.round(r.height) });
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [poseRef, tam.w, tam.h, rodillas]);

  const segundos = () => Math.round((performance.now() - inicio.current) / 1000);
  const casa = variante === "casa";
  const acostado = useAcostado();
  const oscuro = luz !== null && luz < LUZ_MINIMA;
  const mensaje = estado === "pidiendo" ? "Pidiendo la cámara…" : estado === "cargando" ? "Preparando la cámara…" : listo ? "¡Listo! Ya te veo bien." : ev?.texto ?? "Sentate frente a la cámara";

  // Cámara negada, sin cámara o demasiado lenta.
  if (estado === "denegada" || estado === "sinCamara" || estado === "error" || (estado === "lenta" && casa)) {
    const titulo =
      estado === "denegada" ? "La cámara está bloqueada" : estado === "lenta" ? "Este dispositivo va un poco lento para la cámara" : estado === "sinCamara" ? "No encontramos una cámara" : "No pudimos abrir la cámara";
    return (
      <div className="absolute inset-0 flex overflow-auto bg-fondo-papel p-5 pt-[max(20px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="m-auto grid w-full max-w-lg gap-4 text-tinta">
          <h2 className="m-0 font-serif text-[28px] font-normal leading-tight">{titulo}</h2>
          <p className="m-0 text-[17px] leading-relaxed text-tinta-suave">
            {estado === "denegada" ? `Para usarla: ${comoHabilitar()} ` : ""}
            {casa ? "Podemos jugar sin cámara: Clara dice cada orden y vos tocás Listo." : "Probá con otra cámara o revisá los permisos del navegador."}
          </p>
          <div className="flex flex-wrap gap-2">
            {onVolver && (
              <button type="button" onClick={onVolver} className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold cursor-pointer">
                Volver
              </button>
            )}
            {casa && onSinCamara && (
              <button type="button" onClick={onSinCamara} className="min-h-14 flex-1 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer">
                Jugar sin cámara
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={caja} className="absolute inset-0">
      <div className="absolute inset-0 bg-tinta/25" aria-hidden="true" />
      <Silueta w={tam.w} h={tam.h} ok={listo} />
      {onCambiarCamara && <SelectorCamara camaras={camaras} camaraId={camaraId} onCambiar={onCambiarCamara} className="absolute left-[max(16px,env(safe-area-inset-left))] top-[max(16px,env(safe-area-inset-top))] z-20" />}
      <div className="absolute inset-x-0 bottom-0 flex max-h-full justify-center overflow-auto p-4 pb-[max(16px,env(safe-area-inset-bottom))] bajo:inset-x-auto bajo:top-0 bajo:right-0 bajo:w-[36%] bajo:min-w-[300px] bajo:items-start bajo:pt-[max(16px,env(safe-area-inset-top))] bajo:pr-[max(16px,env(safe-area-inset-right))]">
        <div className="grid w-full max-w-2xl gap-3 rounded-[24px] bg-fondo-papel/95 p-4 sm:p-5 text-tinta shadow-elevada bajo:my-auto bajo:gap-2 bajo:p-4">
          <div className="flex items-start justify-between gap-3">
            <p className={`m-0 text-[24px] sm:text-[28px] font-bold leading-tight bajo:text-[20px] ${listo ? "text-verde-profundo" : ""}`} aria-live="polite">
              {mensaje}
            </p>
            {!listo && estado === "lista" && (
              <button type="button" onClick={() => leerEnVoz(mensaje, () => {}, { soloDispositivo: true })} className="min-h-12 shrink-0 rounded-full border-[1.5px] border-borde bg-white px-4 text-[15px] font-semibold cursor-pointer">
                Escuchar
              </button>
            )}
          </div>
          {!listo && progreso > 0 && <div className="h-2 overflow-hidden rounded-full bg-tinta/10"><div className="h-full bg-verde-profundo" style={{ width: `${progreso * 100}%` }} /></div>}
          {!casa && ev && !listo && <p className="m-0 text-[15px] text-tinta-suave">{ev.textoProfesional}</p>}
          {oscuro && <p className="m-0 rounded-xl bg-mostaza-vital/70 px-3 py-2 text-[16px] font-semibold">Hace falta un poco más de luz. Prendé una lámpara o abrí la cortina.</p>}
          {!oscuro && contraluz && <p className="m-0 rounded-xl bg-mostaza-vital/70 px-3 py-2 text-[16px] font-semibold">Hay mucha luz detrás (una ventana). Girá la silla para que la luz quede de frente, o cerrá la cortina.</p>}
          {sinRodillas && !listo && (
            <p className="m-0 text-[16px] leading-snug text-tinta-suave">
              {rodillas === "necesarias" ? "No llego a ver las rodillas, y en este juego hacen falta. Podés inclinar el teléfono un poco hacia abajo o alejar la silla, o jugar sin cámara." : "No llego a ver las rodillas. Podés inclinar el teléfono un poco hacia abajo, o jugar igual con los brazos y el tronco."}
            </p>
          )}
          {estado === "lenta" && !casa && <p className="m-0 rounded-xl bg-mostaza-vital/70 px-3 py-2 text-[16px] font-semibold">El equipo va lento para la cámara (menos de 10 cuadros por segundo): probá con otra compu o cerrá otras pestañas.</p>}
          {casa && (
            <>
            {!acostado && <p className="m-0 text-[16px] font-semibold leading-snug text-tinta">Mejor con el teléfono acostado (horizontal): se ve más grande y la cámara encuadra mejor.</p>}
            <details className="group text-[15px] leading-relaxed text-tinta-suave">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 font-semibold text-tinta [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">›</span>
                Cómo acomodar el teléfono
              </summary>
              <ul className="m-0 grid list-disc gap-1 pl-5">
                <li>Apoyá el teléfono acostado a la altura del pecho, por ejemplo en una mesa con libros. Que la persona se siente a 2 o 3 pasos, de frente.</li>
                <li>Si tienen tablet o compu, mejor: se ve más grande.</li>
                <li>Mejor con ropa que deje ver codos y rodillas.</li>
              </ul>
            </details>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {onVolver && (
              <button type="button" onClick={onVolver} className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold cursor-pointer">
                Volver
              </button>
            )}
            {casa && onSinCamara && (
              <button type="button" onClick={onSinCamara} className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold cursor-pointer">
                Jugar sin cámara
              </button>
            )}
            {sinRodillas && !listo && rodillas !== "necesarias" && (
              <button type="button" onClick={() => onEmpezar(false, segundos(), { sinRodillas: true })} className="min-h-14 flex-1 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer">
                Jugar sin las rodillas
              </button>
            )}
            <button
              type="button"
              disabled={!listo && !mostrarIgual}
              onClick={() => onEmpezar(!listo, segundos())}
              className="min-h-14 flex-1 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer disabled:opacity-40 disabled:cursor-default"
            >
              {listo ? "Empezar" : mostrarIgual ? "Empezar igual" : "Empezar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Teléfono acostado y con poca altura (la misma regla que la variante «bajo» de index.css).
function useAcostado() {
  const consulta = "(orientation: landscape) and (max-height: 540px)";
  const [v, setV] = useState(() => typeof window !== "undefined" && window.matchMedia?.(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia?.(consulta);
    if (!m) return;
    const f = () => setV(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return v;
}
