import { useEffect, useState, type ReactNode } from "react";
import type { PoseFrame } from "../../../lib/movimiento/pose/tipos";
import { textoFrase, type ColorSemaforo, type EstadoSimon, type Modo } from "../../../lib/movimiento/simon/juego";
import { CONSIGNA, consignaMayuscula, ETIQUETA } from "../../../lib/movimiento/simon/movimientos";
import { Confeti, MarcasCuerpo, Ruleta } from "./PiezasSimon";
import { useConcentracion } from "./useConcentracion";

// Escenario de Simón dice. Regla: con el juego en marcha, nada en el centro
// (ahí está la persona). Horizontal: columnas del 22 % a los costados
// (ruleta y orden a la izquierda; ronda, marcador y botones a la derecha).
// Vertical (solo casa): franja arriba y abajo. El cierre sí va al centro.

const MIN_TOQUE = "min-h-14 min-w-14";

// El video de la cámara, espejado y a pantalla completa (object-fit: cover).
// Ningún fotograma sale del dispositivo.
export function VideoEspejo({ videoRef }: { videoRef: React.RefObject<HTMLVideoElement | null> }) {
  return <video ref={videoRef} playsInline muted autoPlay className="absolute inset-0 h-full w-full object-cover bg-tinta" style={{ transform: "scaleX(-1)" }} />;
}

function useTamano() {
  const [t, setT] = useState(() => ({ w: typeof window === "undefined" ? 1280 : window.innerWidth, h: typeof window === "undefined" ? 720 : window.innerHeight }));
  useEffect(() => {
    const f = () => setT({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", f);
    window.addEventListener("orientationchange", f);
    return () => {
      window.removeEventListener("resize", f);
      window.removeEventListener("orientationchange", f);
    };
  }, []);
  return t;
}

export function EscenarioSimon({
  e,
  modo,
  videoRef,
  poseRef,
  onParar,
  onPausa,
  onPasar,
  onRepetir,
  onElegirFamiliar,
  cierre,
  panel,
  pausaLarga,
  capaExtra,
}: {
  e: EstadoSimon;
  modo: Modo;
  // null: sin cámara. El <video> lo dibuja el contenedor (VideoEspejo).
  videoRef: React.RefObject<HTMLVideoElement | null> | null;
  poseRef: React.RefObject<PoseFrame | null> | null;
  onParar: () => void;
  // Casa: «Pausa» grande, siempre a la vista (en el consultorio va en el panel).
  onPausa?: () => void;
  onPasar: () => void;
  onRepetir?: () => void;
  // Un familiar hace de Simón: eligió decir (o no) «Simón dice».
  onElegirFamiliar?: (conSimon: boolean) => void;
  // Lo que va al centro al terminar.
  cierre?: ReactNode;
  // Panel del terapeuta (consultorio).
  panel?: ReactNode;
  // Más de 15 s sin verse bien (casa): volver a colocar o seguir sin cámara.
  pausaLarga?: ReactNode;
  // Depuración, etc.
  capaExtra?: ReactNode;
}) {
  const { w, h } = useTamano();
  const horizontal = w > h * 1.15;
  const consultorio = modo === "consultorio";
  const sinCamara = !videoRef;
  const terminado = e.fase === "terminado";
  const col = Math.round(w * (h < 540 ? 0.26 : 0.22));
  const diametro = horizontal ? Math.min(col * 0.86, h * (h < 540 ? 0.3 : 0.36)) : Math.min(w * 0.3, h * 0.17);
  const { ocultarTiempo, alternarTiempo } = useOcultarTiempo();
  // Modo concentración (solo con cámara): casi nada encima del video.
  const { concentracion: concentracionGuardada, alternarConcentracion } = useConcentracion(consultorio ? "consultorio" : "casa");
  const concentracion = concentracionGuardada && !sinCamara;
  const marcasEncima = !horizontal && !consultorio && !concentracion && !terminado;
  useEffect(() => {
    if (sinCamara) return;
    const tecla = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (ev.key === "c" || ev.key === "C") alternarConcentracion();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [sinCamara, alternarConcentracion]);

  return (
    // El video lo pone el contenedor (uno solo, para no cortar la cámara entre
    // la preparación y el juego). Acá va todo lo de encima.
    <div className="absolute inset-0 overflow-hidden text-tinta" role="application" aria-label={e.variante === "yiguirro" ? "El yigüirro canta" : e.variante === "semaforo" ? "Colores del semáforo" : "Simón dice"}>
      {!videoRef && <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,#f7f4e9,#ebe6ce)]" aria-hidden="true" />}
      {/* En vertical la franja de abajo tapa rodillas y manos: ahí las marcas van encima (más abajo en el código). */}
      {videoRef && poseRef && !marcasEncima && <MarcasCuerpo e={e} poseRef={poseRef} videoRef={videoRef} />}
      <Confeti desde={e.celebrar} />
      {capaExtra}

      {terminado ? (
        <div className="absolute inset-0 flex overflow-y-auto p-6 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]"><div className="m-auto flex w-full justify-center">{cierre}</div></div>
      ) : sinCamara ? (
        // Sin cámara no hay a quién tapar: la ruleta y la orden, grandes y al centro.
        <div className="absolute inset-0 flex flex-col gap-4 overflow-y-auto p-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))]">
          <div className="flex items-start justify-between gap-3">
            <Ronda e={e} />
            {onPausa && <BotonPausa onPausa={onPausa} />}
<BotonParar onParar={onParar} />
          </div>
          <div className={`mx-auto flex w-full flex-1 items-center justify-center gap-4 ${horizontal ? "max-w-4xl flex-row" : "max-w-lg flex-col"}`}>
            <div className="shrink-0">
              <RuedaOLeyenda e={e} diametro={horizontal ? Math.min(w * 0.3, h * 0.55, 300) : Math.min(w * 0.62, h * 0.32, 300)} />
            </div>
            <div className={horizontal ? "min-w-0 max-w-lg flex-1" : "w-full"}>
              <TarjetaOrden e={e} modo={modo} sinCamara onPasar={onPasar} ocultarTiempo={ocultarTiempo} onElegirFamiliar={onElegirFamiliar} />
            </div>
          </div>
        </div>
      ) : concentracion ? (
        // Concentración: la orden, chica y abajo; arriba solo «Parar» y salir del modo.
        <>
          <div className="absolute right-[max(16px,env(safe-area-inset-right))] top-[max(16px,env(safe-area-inset-top))] flex items-center gap-2">
            <BotonConcentracion activo onAlternar={alternarConcentracion} />
            {onPausa && <BotonPausa onPausa={onPausa} />}
<BotonParar onParar={onParar} />
          </div>
          <div className="absolute bottom-[max(16px,env(safe-area-inset-bottom))] left-[max(16px,env(safe-area-inset-left))] max-w-[min(30rem,70vw)]">
            <OrdenCompacta e={e} />
            {e.esperaFamiliar && onElegirFamiliar && <EleccionFamiliar e={e} onElegir={onElegirFamiliar} compacta />}
          </div>
        </>
      ) : horizontal || consultorio ? (
        <div className="absolute inset-0 flex justify-between gap-4 p-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))]">
          <div className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto" style={{ width: col }}>
            <RuedaOLeyenda e={e} diametro={diametro} centro={consultorio ? String(e.nivel) : undefined} />
            <TarjetaOrden e={e} modo={modo} sinCamara={sinCamara} onPasar={onPasar} ocultarTiempo={ocultarTiempo} onElegirFamiliar={onElegirFamiliar} />
          </div>
          <div className="flex min-h-0 min-w-0 flex-col items-end gap-3 overflow-y-auto" style={{ width: col }}>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <BotonConcentracion activo={false} onAlternar={alternarConcentracion} />
              {onPausa && <BotonPausa onPausa={onPausa} />}
<BotonParar onParar={onParar} />
            </div>
            <Ronda e={e} />
            {e.marcador && <Marcador m={e.marcador} animar={e.fase === "resultado"} />}
            {consultorio && (
              <button
                type="button"
                onClick={alternarTiempo}
                aria-pressed={ocultarTiempo}
                className="min-h-11 rounded-full border-0 bg-fondo-papel/95 px-4 text-[15px] font-semibold text-tinta-suave shadow-elevada cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital"
              >
                {ocultarTiempo ? "Mostrar barra de tiempo" : "Ocultar barra de tiempo"}
              </button>
            )}
            {!consultorio && <BotonesCasa e={e} sinCamara={sinCamara} onPasar={onPasar} onRepetir={onRepetir} />}
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col justify-between gap-3 p-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Ronda e={e} />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <BotonConcentracion activo={false} onAlternar={alternarConcentracion} />
              {onPausa && <BotonPausa onPausa={onPausa} />}
<BotonParar onParar={onParar} />
            </div>
          </div>
          <div className="grid gap-3">
            <div className="flex items-end gap-3">
              <RuedaOLeyenda e={e} diametro={diametro} />
              <div className="min-w-0 flex-1">
                <TarjetaOrden e={e} modo={modo} sinCamara={sinCamara} onPasar={onPasar} ocultarTiempo={ocultarTiempo} onElegirFamiliar={onElegirFamiliar} />
              </div>
            </div>
            <BotonesCasa e={e} sinCamara={sinCamara} onPasar={onPasar} onRepetir={onRepetir} fila />
          </div>
        </div>
      )}

      {/* De pie en un juego sentado: el juego espera, sin contar error. */}
      {e.dePie && !terminado && (
        <div className="absolute inset-x-0 top-[max(16px,env(safe-area-inset-top))] flex justify-center px-4" role="status" aria-live="polite">
          <p className="m-0 max-w-xl rounded-3xl bg-mostaza-vital px-5 py-3 text-center text-[20px] font-semibold text-tinta shadow-elevada bajo:text-[18px]">Mejor en la silla. Cuando te sentés otra vez con la espalda apoyada, seguimos.</p>
        </div>
      )}
      {e.pausado && onPausa && !terminado && <CapaPausa onSeguir={onPausa} onParar={onParar} />}
      {/* Perder el seguimiento nunca es un fallo: aviso arriba, solo en pantalla. */}
      {e.fase === "pausaSeguimiento" && (
        <div className="absolute inset-x-0 top-[max(16px,env(safe-area-inset-top))] flex flex-col items-center gap-3 px-4" role="status" aria-live="polite">
          <p className="m-0 rounded-full bg-fondo-papel px-5 py-3 text-center text-[20px] font-semibold text-tinta shadow-elevada bajo:max-w-[44%] bajo:rounded-3xl bajo:text-[18px]">No te veo bien, esperame un momento.</p>
          {e.pausaLarga && pausaLarga}
        </div>
      )}
      {videoRef && poseRef && marcasEncima && <MarcasCuerpo e={e} poseRef={poseRef} videoRef={videoRef} />}
      {/* En concentración el panel se esconde pero sigue montado: los atajos de teclado andan igual. */}
      <div hidden={concentracion}>{panel}</div>
    </div>
  );
}

function BotonConcentracion({ activo, onAlternar }: { activo: boolean; onAlternar: () => void }) {
  return (
    <button
      type="button"
      onClick={onAlternar}
      aria-pressed={activo}
      title="Modo concentración (tecla C)"
      className={`${MIN_TOQUE} inline-flex items-center gap-2 rounded-full border-0 bg-fondo-papel/95 px-4 text-[16px] font-semibold text-tinta shadow-elevada cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {activo ? (
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        ) : (
          <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
        )}
      </svg>
      {activo ? "Ver todo" : "Ver solo la orden"}
    </button>
  );
}

// Preferencia (consultorio): ocultar la barra de tiempo para quien se ponga nervioso.
function useOcultarTiempo() {
  const [ocultarTiempo, setOcultar] = useState(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem("simon.ocultarTiempo") === "1";
    } catch {
      return false;
    }
  });
  const alternarTiempo = () =>
    setOcultar((v) => {
      try {
        window.localStorage.setItem("simon.ocultarTiempo", v ? "0" : "1");
      } catch {
        /* sin almacenamiento: solo en memoria */
      }
      return !v;
    });
  return { ocultarTiempo, alternarTiempo };
}

// Chip no punitivo: cuando la ronda era una trampa, se dice con claridad en pantalla.
function AvisoTrampa({ e }: { e: EstadoSimon }) {
  return <span className="inline-block w-fit rounded-full bg-tinta px-3 py-1 text-[15px] font-bold text-white">{e.variante === "yiguirro" ? "Era el zanate: quieto" : e.reglaInvertida ? "Al revés: con «Simón dice», quieto" : "Esta vez Simón no lo dijo: quieto"}</span>;
}

// ¿Va «Simón dice:» antes de la orden? Lo que dijo Clara (con la regla al
// revés no coincide con lo que hay que hacer). El yigüirro: si cantó.
const conPrefijo = (e: EstadoSimon) => (e.variante === "semaforo" ? false : e.variante === "yiguirro" ? e.esSimon : e.dijoSimon);

// Lo que va antes de la orden cuando hay que hacerla.
const PREFIJO = (e: EstadoSimon) => (e.variante === "yiguirro" ? "Cantó el yigüirro:" : "Simón dice:");

// La orden en una línea, para el modo concentración.
function OrdenCompacta({ e }: { e: EstadoSimon }) {
  const conOrden = !!e.movimiento && (e.fase === "orden" || e.fase === "pausaSeguimiento" || e.fase === "resultado");
  if (!conOrden) {
    return <p className="m-0 rounded-full bg-fondo-papel/95 px-4 py-2 text-[16px] font-semibold text-tinta tabular-nums backdrop-blur-sm">Ronda {Math.min(e.ronda + 1, e.rondas)} de {e.rondas}</p>;
  }
  return (
    <div className="grid gap-1 rounded-2xl bg-fondo-papel/95 px-4 py-2.5 backdrop-blur-sm" aria-live="polite">
      <p className="m-0 text-[22px] font-bold leading-tight text-tinta">
        {conPrefijo(e) && !e.esperaFamiliar && <span className="font-serif font-normal text-verde-profundo">{PREFIJO(e)} </span>}
        {e.semaforo ? <PalabraSemaforo s={e.semaforo} chica /> : e.secuencia ? <Secuencia e={e} /> : consignaMayuscula(e.movimiento!)}
      </p>
      {e.semaforo && e.fase === "resultado" && <p className="m-0 text-[16px] font-semibold text-tinta">Era: {ETIQUETA[e.movimiento!].toLowerCase()}</p>}
      {e.pista && e.fase === "orden" && <p className="m-0 text-[16px] font-bold leading-snug text-tinta">{e.pista.texto}</p>}
      {e.fase === "resultado" && !e.esSimon && <AvisoTrampa e={e} />}
      {e.fase === "resultado" && e.resultado && <p className="m-0 text-[16px] font-semibold leading-snug text-verde-profundo">{textoFrase(e.resultado.clave)}</p>}
    </div>
  );
}

// «Parar» pide confirmación: un toque accidental no termina la sesión.
function BotonPausa({ onPausa }: { onPausa: () => void }) {
  return (
    <button
      type="button"
      onClick={onPausa}
      className={`${MIN_TOQUE} inline-flex items-center justify-center gap-2 rounded-full border-0 bg-fondo-papel px-6 text-[19px] font-bold text-tinta shadow-elevada cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital`}
    >
      <span className="inline-flex gap-1" aria-hidden="true">
        <span className="inline-block h-4 w-1.5 rounded-sm bg-tinta" />
        <span className="inline-block h-4 w-1.5 rounded-sm bg-tinta" />
      </span>
      Pausa
    </button>
  );
}

// En pausa: todo quieto hasta que toquen «Seguir».
function CapaPausa({ onSeguir, onParar }: { onSeguir: () => void; onParar: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-tinta/55 p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-pausa">
      <div className="grid w-full max-w-md gap-4 rounded-[28px] bg-fondo-papel p-6 text-center text-tinta shadow-elevada">
        <h2 id="titulo-pausa" className="m-0 font-serif text-[30px] font-normal leading-tight">En pausa</h2>
        <p className="m-0 text-[18px] leading-relaxed">Tomate el tiempo que necesités. Si algo duele o marea, mejor terminar por hoy.</p>
        <button type="button" onClick={onSeguir} autoFocus className="min-h-14 rounded-full border-0 bg-verde-profundo px-6 text-[19px] font-bold text-white cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital">
          Seguir
        </button>
        <button type="button" onClick={onParar} className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold text-tinta cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital">
          Terminar por hoy
        </button>
      </div>
    </div>
  );
}

export function BotonParar({ onParar }: { onParar: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  useEffect(() => {
    if (!confirmando) return;
    const t = window.setTimeout(() => setConfirmando(false), 6000);
    return () => window.clearTimeout(t);
  }, [confirmando]);
  const base = `${MIN_TOQUE} inline-flex items-center justify-center gap-2 rounded-full border-0 px-6 text-[19px] font-bold shadow-elevada cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital`;
  if (confirmando) {
    return (
      <div className="flex items-center gap-2 rounded-full bg-fondo-papel p-1.5 shadow-elevada" role="alertdialog" aria-label="¿Terminar el juego?">
        <span className="pl-3 text-[17px] font-bold text-tinta">¿Terminar?</span>
        <button type="button" onClick={onParar} className={`${base} bg-tinta text-white`}>
          Sí, terminar
        </button>
        <button type="button" onClick={() => setConfirmando(false)} className={`${base} bg-verde-profundo text-white`} autoFocus>
          Seguir jugando
        </button>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => setConfirmando(true)} className={`${base} bg-fondo-papel text-tinta`}>
      <span className="inline-block h-4 w-4 rounded-[4px] bg-tinta" aria-hidden="true" />
      Parar
    </button>
  );
}

function Ronda({ e }: { e: EstadoSimon }) {
  return (
    <p className="m-0 rounded-2xl bg-fondo-papel/95 px-4 py-2.5 text-[17px] font-semibold text-tinta shadow-elevada tabular-nums">
      Ronda {Math.min(e.ronda + 1, e.rondas)} de {e.rondas}
    </p>
  );
}

function Marcador({ m, animar }: { m: NonNullable<EstadoSimon["marcador"]>; animar: boolean }) {
  const t = m.gananciaDesde === null ? 99 : performance.now() / 1000 - m.gananciaDesde;
  return (
    <div className="relative rounded-2xl bg-fondo-papel/95 px-4 py-3 text-right shadow-elevada">
      {animar && m.ganancia !== null && m.ganancia > 0 && t < 1.3 && (
        <span className="absolute -top-7 right-4 text-[26px] font-extrabold text-verde-profundo" style={{ transform: `translateY(${-t * 30}px)`, opacity: 1 - t / 1.3 }} aria-hidden="true">
          +{m.ganancia}
        </span>
      )}
      <div className="flex items-center justify-end gap-2">
        {m.racha >= 2 && <span className="rounded-full bg-mostaza-vital px-2.5 py-0.5 text-[16px] font-extrabold text-tinta">Racha {m.racha}</span>}
        <span className="text-[40px] leading-none font-extrabold text-verde-profundo tabular-nums">{m.puntos}</span>
      </div>
      <p className="m-0 mt-1 text-[14px] font-semibold text-tinta-suave">{m.mejor > 0 ? `Tu mejor: ${m.mejor}` : "puntos"}</p>
    </div>
  );
}

function BotonesCasa({ e, sinCamara, onPasar, onRepetir, fila = false }: { e: EstadoSimon; sinCamara: boolean; onPasar: () => void; onRepetir?: () => void; fila?: boolean }) {
  if (e.fase !== "orden" || sinCamara || e.esperaFamiliar) return null;
  const base = `${MIN_TOQUE} rounded-2xl border-0 px-4 shadow-elevada cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital`;
  // «Escuchar otra vez» es lo habitual; «Pasar» es discreto para no saltar rondas sin querer.
  const primario = `${base} bg-verde-profundo text-[18px] font-bold text-white hover:bg-tinta`;
  const secundario = `${base} bg-fondo-papel/90 text-[15px] font-medium text-tinta-suave`;
  return (
    <div className={fila ? "grid grid-cols-[2fr_1fr] gap-2" : "grid gap-2 w-full"}>
      {onRepetir && !e.resultado && (
        <button type="button" onClick={onRepetir} className={primario}>
          Escuchar otra vez
        </button>
      )}
      <button type="button" onClick={onPasar} className={secundario}>
        Pasar a la siguiente
      </button>
    </div>
  );
}

const TEXTO_NIVEL: Record<number, string> = { 1: "Movimientos simples, sin apuro.", 2: "Cruzamos el cuerpo y vamos más rápido.", 3: "Movimientos combinados. ¡Atención total!" };

function TarjetaOrden({ e, modo, sinCamara, onPasar, ocultarTiempo = false, onElegirFamiliar }: { e: EstadoSimon; modo: Modo; sinCamara: boolean; onPasar: () => void; ocultarTiempo?: boolean; onElegirFamiliar?: (conSimon: boolean) => void }) {
  const consultorio = modo === "consultorio";
  const grande = consultorio ? "text-[clamp(28px,3.4vw,44px)]" : sinCamara ? "text-[clamp(26px,3.2vw,38px)]" : "text-[clamp(26px,3.2vw,38px)] bajo:text-[22px]";
  const ceja = "m-0 text-[15px] font-semibold uppercase tracking-[0.14em] text-tinta-suave";
  const [trampaAyuda, setTrampaAyuda] = useState(false);
  // Sin cámara, en las trampas: a los 3 s, una ayuda chica.
  useEffect(() => {
    setTrampaAyuda(false);
    if (!sinCamara || !e.esperaListo || e.esSimon) return;
    const t = window.setTimeout(() => setTrampaAyuda(true), 3000);
    return () => window.clearTimeout(t);
  }, [sinCamara, e.esperaListo, e.esSimon, e.ronda]);

  let cuerpo: ReactNode = null;
  switch (e.fase) {
    case "intro":
      cuerpo = e.variante === "semaforo" ? (
        <>
          <p className={ceja}>Colores del semáforo</p>
          <p className="m-0 text-[20px] font-semibold leading-snug bajo:text-[17px]">Aparece una palabra. Fijate en el <strong>color de las letras</strong>, no en lo que dice.</p>
          <ListaColores />
        </>
      ) : e.variante === "yiguirro" ? (
        <>
          <p className={ceja}>El yigüirro canta</p>
          <p className="m-0 text-[20px] font-semibold leading-snug bajo:text-[17px]">Escuchá el pájaro antes de cada movimiento.</p>
          <ul className="m-0 mt-1 grid list-none gap-1.5 p-0 text-[16px] leading-snug bajo:text-[15px]">
            <li className="rounded-xl bg-[#e7f0f0] px-3 py-2">
              Canta el <strong>yigüirro</strong> (melodioso) → ✔ lo hacés
            </li>
            <li className="rounded-xl bg-mostaza-vital/60 px-3 py-2">
              Canta el <strong>zanate</strong> (chillón) → ✋ quieto
            </li>
          </ul>
        </>
      ) : onElegirFamiliar ? (
        <>
          <p className={ceja}>Simón dice en familia</p>
          <p className="m-0 text-[20px] font-semibold leading-snug bajo:text-[17px]">Hoy hace de Simón alguien de la familia.</p>
          <p className="m-0 text-[16px] leading-snug">En cada ronda aparece el movimiento. Quien hace de Simón elige si lo dice con «Simón dice» o sin, y lo lee en voz alta. La cámara mira si salió.</p>
        </>
      ) : (
        <>
          <p className={ceja}>Simón dice</p>
          <p className="m-0 text-[20px] font-semibold leading-snug bajo:text-[17px]">Hacé lo que dice Simón. Si no lo dice, ¡quedate quieto!</p>
          <ul className="m-0 mt-1 grid list-none gap-1.5 p-0 text-[16px] leading-snug bajo:text-[15px]">
            <li className="rounded-xl bg-[#e7f0f0] px-3 py-2">
              <span className="font-serif text-verde-profundo">Simón dice:</span> <strong>levantá el brazo</strong> → ✔ lo hacés
            </li>
            <li className="rounded-xl bg-mostaza-vital/60 px-3 py-2">
              <strong>Levantá el brazo</strong> (sin «Simón dice») → ✋ quieto
            </li>
          </ul>
        </>
      );
      break;
    case "cambioRegla":
      cuerpo = e.variante === "semaforo" ? (
        <>
          <p className={ceja}>Cambio de regla</p>
          <p className="m-0 text-[20px] font-semibold leading-snug bajo:text-[17px]">Ahora vale <strong>lo que dice la palabra</strong>, no el color de las letras.</p>
          <ListaColores />
        </>
      ) : (
        <>
          <p className={ceja}>Cambio de regla</p>
          <p className="m-0 text-[20px] font-semibold leading-snug bajo:text-[17px]">Ahora es al revés.</p>
          <ul className="m-0 mt-1 grid list-none gap-1.5 p-0 text-[16px] leading-snug bajo:text-[15px]">
            <li className="rounded-xl bg-[#e7f0f0] px-3 py-2">
              <strong>Levantá el brazo</strong> (sin «Simón dice») → ✔ lo hacés
            </li>
            <li className="rounded-xl bg-mostaza-vital/60 px-3 py-2">
              <span className="font-serif text-verde-profundo">Simón dice:</span> <strong>levantá el brazo</strong> → ✋ quieto
            </li>
          </ul>
        </>
      );
      break;
    case "subeNivel":
      cuerpo = (
        <>
          {consultorio && <p className={ceja}>Nivel {e.nivel}</p>}
          <p className="m-0 text-[20px] font-semibold leading-snug bajo:text-[17px]">{TEXTO_NIVEL[e.nivel]}</p>
        </>
      );
      break;
    case "girando":
      cuerpo = (
        <>
          <p className={ceja}>{e.granFinal ? "Gran final" : `Ronda ${e.ronda + 1} de ${e.rondas}`}</p>
          <p className="m-0 font-serif text-[26px] text-verde-profundo">{e.variante === "semaforo" ? "Atención…" : "Gira la ruleta…"}</p>
        </>
      );
      break;
    case "listo":
      cuerpo = (
        <>
          <p className={ceja}>{e.granFinal ? "Gran final" : `Ronda ${e.ronda + 1} de ${e.rondas}`}</p>
          {e.movimiento && e.variante !== "semaforo" && <p className="m-0 text-[22px] font-bold">{e.secuencia ? (e.secuencia.length === 3 ? "Tres movimientos seguidos" : "Dos movimientos seguidos") : ETIQUETA[e.movimiento]}</p>}
          <p className="m-0 text-[17px] font-medium text-tinta-suave">{e.variante === "yiguirro" ? "Escuchá el pájaro…" : e.variante === "semaforo" ? (e.reglaInvertida ? "Leé bien la palabra…" : "Mirá bien el color…") : sinCamara ? "Escuchá a Clara…" : "Manos abajo, con atención…"}</p>
        </>
      );
      break;
    case "orden":
    case "pausaSeguimiento":
    case "resultado":
      if (e.movimiento && e.esperaFamiliar && onElegirFamiliar) cuerpo = <EleccionFamiliar e={e} onElegir={onElegirFamiliar} />;
      else if (e.movimiento && e.semaforo)
        cuerpo = (
          <>
            <p className={ceja}>{e.semaforo.modo === "palabra" ? "Lo que dice la palabra" : "El color de las letras"}</p>
            <PalabraSemaforo s={e.semaforo} />
            <div aria-live="polite">
              {e.pista && e.fase !== "resultado" && <p className="m-0 mt-1 rounded-xl bg-mostaza-vital px-3 py-2 text-[16px] font-bold leading-snug text-tinta">{e.pista.texto}</p>}
              {e.fase === "resultado" && (
                <p className="m-0 mt-1 text-[17px] font-semibold text-tinta">
                  Era: {ETIQUETA[e.movimiento].toLowerCase()}
                </p>
              )}
              {e.fase === "resultado" && e.resultado && (
                <p className={`m-0 mt-1 rounded-xl px-3 py-2 text-[18px] font-bold leading-snug ${e.resultado.positivo ? "text-verde-profundo bg-[#e7f0f0]" : "text-tinta bg-mostaza-vital/70"}`}>{textoFrase(e.resultado.clave)}</p>
              )}
            </div>
            {(e.fase === "orden" || e.fase === "pausaSeguimiento") && !sinCamara && <BarraTiempo restante={ocultarTiempo ? null : e.tiempoRestante} sostener={e.progresoSostener} />}
            {sinCamara && e.esperaListo && (
              <button type="button" onClick={onPasar} className={`${MIN_TOQUE} mt-2 rounded-2xl border-0 bg-verde-profundo px-5 text-[19px] font-bold text-white cursor-pointer hover:bg-tinta focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital`}>
                Listo, siguiente
              </button>
            )}
          </>
        );
      else if (e.movimiento)
        cuerpo = (
          <>
            {e.reglaInvertida && <p className={ceja}>Regla al revés</p>}
            {conPrefijo(e) && <p className={`m-0 font-serif text-[clamp(22px,2.4vw,30px)] leading-tight text-verde-profundo ${sinCamara ? "" : "bajo:text-[19px]"}`}>{PREFIJO(e)}</p>}
            <p className={`m-0 font-bold leading-tight ${grande}`}>{e.secuencia ? <Secuencia e={e} /> : consignaMayuscula(e.movimiento)}</p>
            <div aria-live="polite">
              {e.pista && e.fase !== "resultado" && (
                <p className={`m-0 mt-1 rounded-xl px-3 py-2 text-[16px] font-bold leading-snug ${e.pista.tipo === "falta" ? "text-verde-profundo bg-[#e7f0f0]" : "text-tinta bg-mostaza-vital"}`}>{e.pista.texto}</p>
              )}
              {e.fase === "resultado" && !e.esSimon && <div className="mt-1"><AvisoTrampa e={e} /></div>}
              {e.fase === "resultado" && e.resultado && (
                <p className={`m-0 mt-1 rounded-xl px-3 py-2 text-[18px] font-bold leading-snug ${e.resultado.positivo ? "text-verde-profundo bg-[#e7f0f0]" : "text-tinta bg-mostaza-vital/70"}`}>{textoFrase(e.resultado.clave)}</p>
              )}
            </div>
            {(e.fase === "orden" || e.fase === "pausaSeguimiento") && !sinCamara && <BarraTiempo restante={ocultarTiempo ? null : e.tiempoRestante} sostener={e.progresoSostener} />}
            {sinCamara && e.esperaListo && (
              <>
                <button type="button" onClick={onPasar} className={`${MIN_TOQUE} mt-2 rounded-2xl border-0 bg-verde-profundo px-5 text-[19px] font-bold text-white cursor-pointer hover:bg-tinta focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital`}>
                  Listo, siguiente
                </button>
                {trampaAyuda && <p className="m-0 text-[14px] leading-snug text-tinta-suave">{e.variante === "yiguirro" ? "Cantó el zanate: quedarse quieto era lo correcto." : e.reglaInvertida ? "Con la regla al revés, «Simón dice» era quedarse quieto." : "¿Simón lo dijo? Si no lo dijo, quedarse quieto era lo correcto."}</p>}
              </>
            )}
          </>
        );
      break;
    default:
      cuerpo = null;
  }
  if (!cuerpo) return null;
  // En las trampas la tarjeta cambia apenas de color (arena): ayuda a notar
  // que esta vez Simón no lo dijo, sin regalar la respuesta.
  const trampa = (e.fase === "orden" || e.fase === "pausaSeguimiento") && !e.esSimon && !e.esperaFamiliar;
  return <div className={`grid gap-1.5 rounded-[22px] p-4 shadow-elevada ${trampa ? "bg-seccion-arena/95" : "bg-fondo-papel/95"}`}>{cuerpo}</div>;
}

// «Seguí la secuencia»: los dos, con el que va resaltado.
function Secuencia({ e }: { e: EstadoSimon }) {
  if (!e.secuencia) return null;
  const paso = e.fase === "resultado" ? e.secuencia.length : e.pasoSecuencia;
  const estilo = (i: number) => (paso === i ? "text-tinta" : paso > i ? "text-verde-profundo line-through decoration-2" : "text-tinta-suave");
  return (
    <span className="grid gap-1">
      {e.secuencia.map((m, i) => (
        <span key={i} className={estilo(i)}>
          {i + 1}. {consignaMayuscula(m)}
        </span>
      ))}
    </span>
  );
}

// Un familiar hace de Simón: ve la orden y elige si la dice con «Simón
// dice» o sin (trampa). Después la lee en voz alta y el reloj arranca solo.
function EleccionFamiliar({ e, onElegir, compacta = false }: { e: EstadoSimon; onElegir: (conSimon: boolean) => void; compacta?: boolean }) {
  if (!e.movimiento) return null;
  const boton = `${MIN_TOQUE} rounded-2xl border-0 px-4 text-[17px] font-bold cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital`;
  return (
    <div className={`grid gap-2 ${compacta ? "mt-2 rounded-2xl bg-fondo-papel/95 p-3" : ""}`}>
      <p className="m-0 text-[15px] font-semibold uppercase tracking-[0.14em] text-tinta-suave">Para quien hace de Simón</p>
      <p className="m-0 text-[clamp(22px,2.6vw,32px)] font-bold leading-tight">{consignaMayuscula(e.movimiento)}</p>
      <p className="m-0 text-[15px] leading-snug text-tinta-suave">Elegí cómo lo vas a decir y decilo en voz alta.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => onElegir(true)} className={`${boton} bg-verde-profundo text-white hover:bg-tinta`}>
          «Simón dice: {CONSIGNA[e.movimiento]}»
        </button>
        <button type="button" onClick={() => onElegir(false)} className={`${boton} bg-seccion-arena text-tinta`}>
          Sin «Simón dice» (trampa)
        </button>
      </div>
    </div>
  );
}

// Consultorio: barra de tiempo que se vacía con el sostener encima (como iOS).
// Casa: solo el sostener (sin tiempo a la vista).
function BarraTiempo({ restante, sostener }: { restante: number | null; sostener: number }) {
  return (
    <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-tinta/10" aria-hidden="true">
      {restante !== null && <div className={`absolute inset-y-0 left-0 rounded-full ${restante < 0.25 ? "bg-mostaza-vital" : "bg-verde-serenidad/55"}`} style={{ width: `${restante * 100}%` }} />}
      <div className="absolute inset-y-0 left-0 rounded-full bg-verde-profundo" style={{ width: `${sostener * 100}%` }} />
    </div>
  );
}

// «Colores del semáforo»: el color de cada respuesta, con forma (no depende
// solo del color) y en letras claras sobre fondo oscuro (buen contraste).
const SEMAFORO: Record<ColorSemaforo, { tinta: string; nombre: string; brazo: string }> = {
  verde: { tinta: "#62d38f", nombre: "VERDE", brazo: "Brazo derecho" },
  rojo: { tinta: "#ff8070", nombre: "ROJO", brazo: "Brazo izquierdo" },
  amarillo: { tinta: "#ffd23f", nombre: "AMARILLO", brazo: "Los dos brazos" },
};

function FormaColor({ c, size }: { c: ColorSemaforo; size: number }) {
  const f = SEMAFORO[c].tinta;
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className="shrink-0">
      {c === "verde" ? <circle cx="10" cy="10" r="8" fill={f} /> : c === "rojo" ? <rect x="2.5" y="2.5" width="15" height="15" rx="2" fill={f} /> : <path d="M10 2 L18.5 17.5 H1.5 Z" fill={f} />}
    </svg>
  );
}

// La palabra, pintada de su color.
function PalabraSemaforo({ s, chica = false }: { s: NonNullable<EstadoSimon["semaforo"]>; chica?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-3 rounded-2xl bg-tinta ${chica ? "px-3 py-1.5" : "px-5 py-3"}`} role="img" aria-label={`La palabra ${SEMAFORO[s.palabra].nombre.toLowerCase()}, escrita en ${s.tinta}`}>
      <FormaColor c={s.tinta} size={chica ? 22 : 34} />
      <span className={`font-extrabold tracking-wide ${chica ? "text-[24px]" : "text-[clamp(34px,4.4vw,56px)] bajo:text-[30px]"}`} style={{ color: SEMAFORO[s.tinta].tinta }}>
        {SEMAFORO[s.palabra].nombre}
      </span>
    </span>
  );
}

function ListaColores() {
  return (
    <ul className="m-0 mt-1 grid list-none gap-1.5 p-0 text-[16px] leading-snug bajo:text-[15px]">
      {(["verde", "rojo", "amarillo"] as ColorSemaforo[]).map((c) => (
        <li key={c} className="flex items-center gap-3 rounded-xl bg-tinta px-3 py-2 text-white">
          <FormaColor c={c} size={22} />
          <span className="font-bold" style={{ color: SEMAFORO[c].tinta }}>{SEMAFORO[c].nombre}</span>
          <span>→ {SEMAFORO[c].brazo.toLowerCase()}</span>
        </li>
      ))}
    </ul>
  );
}

// En el semáforo no hay ruleta (mostraría la respuesta): queda la guía de colores.
function RuedaOLeyenda({ e, diametro, centro }: { e: EstadoSimon; diametro: number; centro?: string }) {
  if (e.variante !== "semaforo") return <Ruleta e={e} diametro={diametro} centro={centro} />;
  const colores = (["verde", "rojo", "amarillo"] as ColorSemaforo[]).filter((c) => e.ruleta.includes(c === "verde" ? "rightArmUp" : c === "rojo" ? "leftArmUp" : "bothArmsUp"));
  return (
    <div className="grid shrink-0 content-center gap-2 rounded-[22px] bg-tinta p-3 shadow-elevada" style={{ width: Math.max(diametro, 170) }} aria-label="Guía de colores">
      {colores.map((c) => (
        <div key={c} className="flex items-center gap-2 text-white">
          <FormaColor c={c} size={22} />
          <span className="min-w-0 text-[15px] font-semibold leading-tight">{SEMAFORO[c].brazo}</span>
        </div>
      ))}
    </div>
  );
}
