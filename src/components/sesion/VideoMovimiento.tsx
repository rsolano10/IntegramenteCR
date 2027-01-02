import { useEffect, useRef, useState } from "react";
import type { Clip, Par } from "../../lib/sesiones/clips";
import type { NombreIcono } from "../../lib/sesiones/iconos";
import { Icono } from "./Icono";
import { useSesion } from "./contexto";
import { detenerVoz } from "../../lib/voz";
import { PistaSubtitulos, conSubtitulos } from "../ui/PistaSubtitulos";

// El video del ejercicio mientras se hace, como guía del movimiento: siempre sin sonido (la
// que habla es la app) y solo el pedazo donde se ve lo que hay que hacer.
// Se ve el cuadro casi entero (los pies son lo que importa); la barra de
// abajo dice la indicación y la cuenta. El texto grabado en el video queda a
// la vista: taparlo con una franja borrosa molestaba más (2027-01-02).
export function VideoMovimiento({
  par,
  clave,
  segundos,
  ciclo = false,
  corriendo,
  texto,
  cuenta,
  icono,
  alto = "clamp(260px, 100dvh - 460px, 56dvh)",
  alLlegar,
}: {
  // Qué pedazo mostrar; null, el dibujo.
  par: Par | null;
  // Cambia cada vez que hay que volver al principio del pedazo.
  clave: string;
  // Cuánto dura esa fase: el video se ajusta, sin verse en cámara lenta.
  segundos?: number;
  ciclo?: boolean;
  corriendo: boolean;
  texto: string;
  // Por dónde van: «2 de 5», «14 s».
  cuenta?: string;
  icono?: NombreIcono;
  alto?: string;
  alLlegar?: () => void;
}) {
  const { datos, large, tema } = useSesion();
  const ref = useRef<HTMLVideoElement>(null);
  const [listo, setListo] = useState(false);
  const [falla, setFalla] = useState(false);
  // Ya hay un cuadro del video para mostrar (antes, la foto de la ficha).
  const [visible, setVisible] = useState(false);
  // El teléfono no lo deja arrancar solo (ahorro de batería): hay que tocar.
  const [trabado, setTrabado] = useState(false);
  const reproducir = () => {
    ref.current
      ?.play()
      .then(() => setTrabado(false))
      .catch((e: unknown) => {
        if ((e as DOMException)?.name === "NotAllowedError") setTrabado(true);
      });
  };
  const llegar = useRef(alLlegar);
  llegar.current = alLlegar;
  const [desde, hasta] = par ?? [0, 0];

  // Al principio del pedazo (si ya está ahí, sigue de largo, sin salto).
  useEffect(() => {
    const v = ref.current;
    if (!v || !listo || !hasta) return;
    if (Math.abs(v.currentTime - desde) > 0.3) v.currentTime = desde;
  }, [clave, listo, desde, hasta]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !listo || !hasta) return;
    v.playbackRate = ciclo || !segundos ? 0.85 : Math.min(1.1, Math.max(0.5, (hasta - desde) / segundos));
    if (!corriendo) {
      v.pause();
      return;
    }
    let fin = false;
    reproducir();
    const id = setInterval(() => {
      if (fin || v.seeking || v.currentTime < hasta) return;
      if (ciclo) v.currentTime = desde;
      else {
        fin = true;
        v.pause();
        llegar.current?.();
      }
    }, 50);
    return () => clearInterval(id);
  }, [clave, listo, corriendo, desde, hasta, segundos, ciclo]);

  const conDibujo = !par || falla;
  return (
    <div className="mx-auto w-full max-w-[360px]">
      <div className="relative mx-auto max-w-full overflow-hidden rounded-[24px] bg-seccion-fria" style={{ aspectRatio: "720 / 1160", width: `calc(${alto} * 0.62)` }}>
        {datos.videoUrl && !falla && (
          <video
            ref={ref}
            src={datos.videoUrl}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            aria-label={`Video del movimiento, sin sonido: ${texto}`}
            poster={datos.posterUrl}
            // Con los datos básicos alcanza: el iPhone (y el teléfono con
            // datos móviles) no baja el primer cuadro hasta que se le pide
            // reproducir, y esperar `loadeddata` lo dejaba en blanco.
            onLoadedMetadata={() => setListo(true)}
            onLoadedData={() => setVisible(true)}
            onPlaying={() => setVisible(true)}
            onError={() => setFalla(true)}
            // El cuadro es un poco más alto que la ventana: se recorta arriba.
            className="absolute inset-x-0 top-0 w-full h-auto"
            style={{ transform: "translateY(-6%)" }}
          />
        )}
        {conDibujo ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white border-2 border-borde rounded-[24px]">
            <Icono nombre={icono ?? "figura-de-pie"} className="w-[60%] h-auto aspect-square text-tinta" relleno={tema.relleno} />
          </div>
        ) : trabado ? (
          <button type="button" onClick={reproducir} className="absolute inset-0 w-full border-0 bg-tinta/30 cursor-pointer flex items-center justify-center">
            <span className={BOTON}>
              <IconoVer />
              Ver el video
            </span>
          </button>
        ) : (
          !visible && corriendo && <span className="absolute inset-x-0 top-1/2 mx-auto w-fit rounded-full bg-white px-4 py-2 font-semibold text-base text-tinta">Cargando el video…</span>
        )}
      </div>
      <div className={`mt-2.5 min-h-[60px] flex items-center gap-3 rounded-[20px] bg-tinta px-5 py-2 font-semibold leading-tight text-white ${!cuenta ? "justify-center text-center" : "justify-between"} ${large ? "text-[24px]" : "text-[21px]"}`}>
        <span>{texto}</span>
        {cuenta && <span className={`shrink-0 font-serif font-normal ${large ? "text-[30px]" : "text-[26px]"}`}>{cuenta}</span>}
      </div>
    </div>
  );
}

const IconoVer = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path d="M5 3.5v11l9-5.5z" fill="currentColor" />
  </svg>
);

const BOTON = "min-h-12 px-5 inline-flex items-center gap-2 rounded-full border-0 bg-white text-tinta font-semibold text-[17px] cursor-pointer hover:bg-campo";

// Al alistarse: el video entero, con su voz. Está pensado para las familias y
// es el centro de ese paso (decisión del usuario, 2027-01-02); los pedacitos
// sin sonido son solo para acompañar las repeticiones.
// `conAviso`: un poco más bajo, para que el aviso se lea sin deslizar.
export function VideoCompleto({ conAviso = false }: { conAviso?: boolean }) {
  const { datos } = useSesion();
  const ref = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<"antes" | "viendo" | "visto">("antes");
  const [falla, setFalla] = useState(false);
  // Los nuestros son verticales; otro video se acomoda a su forma.
  const [forma, setForma] = useState(9 / 16);
  const [segundos, setSegundos] = useState(0);
  if (!datos.videoUrl) return null;
  if (falla) return <p className="m-0 rounded-2xl bg-white border border-borde px-4 py-4 text-[17px] leading-snug text-tinta">El video no cargó. Revisá la conexión, o seguí con los pasos de abajo.</p>;
  const ver = () => {
    // Una sola voz a la vez.
    detenerVoz();
    void ref.current?.play().catch(() => {});
  };
  return (
    <div className="relative mx-auto overflow-hidden rounded-[24px] bg-tinta shadow-elevada" style={{ aspectRatio: forma, width: `min(100%, calc(${conAviso ? "clamp(300px, 100dvh - 400px, 600px)" : "clamp(360px, 100dvh - 290px, 680px)"} * ${forma}))` }}>
      <video
        ref={ref}
        src={datos.videoUrl}
        poster={datos.posterUrl}
        controls={estado === "viendo"}
        playsInline
        preload="metadata"
        {...conSubtitulos(datos.videoUrl)}
        aria-label={`Video completo, con sonido: ${datos.titulo}`}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (v.videoWidth && v.videoHeight) setForma(v.videoWidth / v.videoHeight);
          if (Number.isFinite(v.duration)) setSegundos(Math.round(v.duration));
        }}
        onPlay={() => {
          detenerVoz();
          setEstado("viendo");
        }}
        onEnded={() => setEstado("visto")}
        onError={() => setFalla(true)}
        className="absolute inset-0 w-full h-full object-contain"
      >
        <PistaSubtitulos video={datos.videoUrl} />
      </video>
      {estado !== "viendo" && (
        <button type="button" onClick={ver} className="absolute inset-0 w-full border-0 bg-tinta/25 cursor-pointer flex flex-col items-center justify-center gap-3">
          <span aria-hidden="true" className="w-20 h-20 rounded-full bg-white text-verde-profundo flex items-center justify-center shadow-elevada">
            <svg viewBox="0 0 24 24" className="w-10 h-10 ml-1" fill="currentColor">
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
            </svg>
          </span>
          <span className="rounded-full bg-white px-4 py-2 font-semibold text-[17px] text-tinta">
            {estado === "visto" ? "Verlo de nuevo" : "Ver el video"}
            {segundos > 0 && estado === "antes" && ` · ${segundos} s`}
          </span>
        </button>
      )}
    </div>
  );
}

// Mientras lo hacen y alguien va tocando la pantalla: se repite solo.
export function MovimientoEnBucle({ clip }: { clip: Clip }) {
  const pares = clip.ciclo ? [clip.ciclo] : (clip.fases?.[0] ?? []).filter((p): p is Par => !!p);
  const [k, setK] = useState(0);
  const [pausa, setPausa] = useState(false);
  return (
    <div className="mt-4 flex flex-col items-center">
      <VideoMovimiento
        par={pares[k % pares.length] ?? null}
        clave={`${k}`}
        ciclo={!!clip.ciclo}
        corriendo={!pausa}
        alto="36dvh"
          texto={clip.texto}
        alLlegar={() => setK((x) => x + 1)}
      />
      <button type="button" onClick={() => setPausa(!pausa)} className="mt-1 border-0 bg-transparent p-0 min-h-11 inline-flex items-center font-semibold text-base text-verde-profundo underline decoration-dotted cursor-pointer">
        {pausa ? "Seguir el video" : "Pausar el video"}
      </button>
    </div>
  );
}
