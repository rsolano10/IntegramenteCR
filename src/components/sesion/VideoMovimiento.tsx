import { useEffect, useRef, useState } from "react";
import type { Clip, Par } from "../../lib/sesiones/clips";
import type { NombreIcono } from "../../lib/sesiones/iconos";
import { Icono } from "./Icono";
import { useSesion } from "./contexto";

// El video del ejercicio como guía del movimiento: siempre sin sonido (la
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
  children,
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
  // En la barra, en vez del texto (el botón para verlo).
  children?: React.ReactNode;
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
      <div className={`mt-2.5 min-h-[60px] flex items-center gap-3 rounded-[20px] bg-tinta px-5 py-2 font-semibold leading-tight text-white ${children || !cuenta ? "justify-center text-center" : "justify-between"} ${large ? "text-[24px]" : "text-[21px]"}`}>
        {children ?? <span>{texto}</span>}
        {!children && cuenta && <span className={`shrink-0 font-serif font-normal ${large ? "text-[30px]" : "text-[26px]"}`}>{cuenta}</span>}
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

// Antes de empezar: el movimiento una vez, al tocarlo.
export function VerMovimiento({ clip, textos }: { clip: Clip; textos: string[] }) {
  const pares = clip.ciclo ? [clip.ciclo] : (clip.fases?.[0] ?? []).filter((p): p is Par => !!p);
  const [k, setK] = useState(-1);
  const viendo = k >= 0;
  return (
    <VideoMovimiento
      par={pares[Math.max(0, k)] ?? null}
      clave={`${k}`}
      corriendo={viendo}
      alto="42dvh"
      texto={(clip.ciclo ? null : textos[Math.max(0, k)]) ?? clip.texto}
      alLlegar={() => setK((x) => (x + 1 < pares.length ? x + 1 : -1))}
    >
      {viendo ? undefined : (
        <button type="button" onClick={() => setK(0)} className={BOTON}>
          <IconoVer />
          Ver el movimiento
        </button>
      )}
    </VideoMovimiento>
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
