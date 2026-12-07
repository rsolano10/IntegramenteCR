import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { crearAzar, nuevaSemilla } from "../../../lib/actividades/azar";
import { RegistroJuegoContexto } from "../../../lib/actividades/registroJuego";
import { ClaraAudio, clavesDeNivel, desbloquearAudio } from "../../../lib/movimiento/claraAudio";
import { modeloInicial, tipoDispositivo } from "../../../lib/movimiento/pose/mediapipe";
import { rodillasDeCasa } from "../../../lib/movimiento/sesiones";
import type { KneeLift } from "../../../lib/movimiento/simon/detector";
import { configCasa, type ExtrasMovimiento } from "../../../lib/movimiento/simon/def";
import { crearJuego, textoFrase } from "../../../lib/movimiento/simon/juego";
import { ruleta } from "../../../lib/movimiento/simon/movimientos";
import { plataforma } from "../../../lib/plataforma";
import { useMyPatient } from "../../../lib/useMyPatient";
import { useSession } from "../../../lib/useSession";
import { Depuracion, type FilaBitacora } from "./Depuracion";
import { EscenarioSimon, VideoEspejo } from "./EscenarioSimon";
import { PortadaSimon } from "./PortadaSimon";
import { Colocacion, Seguridad } from "./Preparar";
import { RegistroCasa } from "./RegistroCasa";
import { SinCamara } from "./SinCamara";
import { ahoraSeg, useBucleSimon } from "./useBucleSimon";
import { useCamaraPose } from "./useCamaraPose";

// Simón dice en casa (la familia o la persona participante). Reglas de En
// Casa: sin puntos, rachas, récords ni niveles alcanzados; sin barra de
// tiempo ni sonido de error; no se guarda desempeño, solo telemetría
// técnica; el registro lo hace la persona, nunca la cámara.
// Recorrido: aviso de cámara (la primera vez) → seguridad → preparación →
// juego → cierre → registro. Con «Jugar sin cámara»: seguridad → juego sin
// cámara → cierre → registro.
// MediaPipe y los audios se descargan recién al tocar «Empezar».

type Paso = "inicio" | "aviso" | "seguridad" | "preparar" | "juego" | "sinCamara" | "registro";

const CLAVE_AVISO = "movimiento-aviso-camara";
const leerAviso = (): "camara" | "sin" | null => {
  try {
    const v = localStorage.getItem(CLAVE_AVISO);
    return v === "camara" || v === "sin" ? v : null;
  } catch {
    return null;
  }
};
const guardarAviso = (v: "camara" | "sin") => {
  try {
    localStorage.setItem(CLAVE_AVISO, v);
  } catch {
    // Sin almacenamiento: se vuelve a preguntar la próxima vez.
  }
};

export interface TelemetriaCasa {
  camara: "si" | "no" | "denegada" | "lenta";
  modelo: "full" | "lite" | null;
  fpsMedio: number | null;
  preparacionSeg: number | null;
  empezoIgual: boolean;
  seguimientoValido: number | null;
  pausasSeguimiento: number;
  rondasJugadas: number;
  rondasPasadas: number;
  paradaAntes: boolean;
  plataforma: "web" | "ios" | "android";
  dispositivo: "telefono" | "tablet" | "escritorio";
}

export default function ActividadMovimiento({ extras, size = "compact" }: { extras: ExtrasMovimiento; size?: "compact" | "large" }) {
  const registro = useContext(RegistroJuegoContexto);
  const config = useMemo(() => configCasa(extras), [extras]);
  const [paso, setPaso] = useState<Paso>("inicio");
  const [conCamara, setConCamara] = useState(true);
  const [rodillas, setRodillas] = useState<KneeLift | null>(null);
  const [cargandoClara, setCargandoClara] = useState<number | null>(null);
  const clara = useRef(new ClaraAudio()).current;
  const dispositivo = useMemo(() => tipoDispositivo(), []);
  const { data: miPaciente } = useMyPatient();
  const session = useSession();
  const [params] = useSearchParams();
  const rolClinico = session.status === "authed" && ["profesional", "equipo"].includes(session.profile.role);
  const depurar = rolClinico && params.get("depurar") === "pose";
  const tel = useRef<TelemetriaCasa>({
    camara: "no",
    modelo: null,
    fpsMedio: null,
    preparacionSeg: null,
    empezoIgual: false,
    seguimientoValido: null,
    pausasSeguimiento: 0,
    rondasJugadas: 0,
    rondasPasadas: 0,
    paradaAntes: false,
    plataforma,
    dispositivo,
  });
  const large = size === "large";
  const pantallaCompleta = paso !== "inicio";

  const camara = useCamaraPose({ activa: conCamara && (paso === "preparar" || paso === "juego"), modeloInicial: modeloInicial(dispositivo) });

  // Sin scroll de la página detrás de la pantalla completa.
  useEffect(() => {
    if (!pantallaCompleta) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [pantallaCompleta]);

  // Al salir: voz y cámara apagadas.
  useEffect(() => () => clara.detener(), [clara]);

  async function empezar() {
    await desbloquearAudio();
    // La meta de rodillas de la última calibración del consultorio, si hay.
    if (miPaciente?.id) rodillasDeCasa(miPaciente.id).then(setRodillas).catch(() => {});
    setCargandoClara(0);
    void clara.precargar(clavesDeNivel(ruleta(config.nivel), "casa"), (h, t) => setCargandoClara(t ? h / t : 1)).then(() => setCargandoClara(1));
    const elegido = leerAviso();
    if (elegido === null) setPaso("aviso");
    else {
      setConCamara(elegido === "camara");
      setPaso("seguridad");
    }
  }

  function terminarTelemetria(parcial: Partial<TelemetriaCasa>) {
    Object.assign(tel.current, parcial);
    if (camara.modelo) tel.current.modelo = camara.modelo;
    if (camara.fpsMedio) tel.current.fpsMedio = camara.fpsMedio;
    void registro?.guardarTelemetria?.({ movimiento: { ...tel.current } }).catch(() => {});
    setPaso("registro");
  }

  function irSinCamara(motivo: TelemetriaCasa["camara"]) {
    tel.current.camara = motivo;
    camara.detener();
    setConCamara(false);
    setPaso("sinCamara");
  }

  const cierre = (alSeguir: () => void, frase: string): ReactNode => (
    <div className="grid w-full max-w-md justify-items-center gap-4 rounded-[28px] bg-fondo-papel p-6 text-center text-tinta shadow-elevada">
      <PortadaSimon conEtiqueta={false} className="w-full" />
      <p className="m-0 font-serif text-[28px] leading-tight text-verde-profundo">{frase}</p>
      <button type="button" onClick={alSeguir} className="min-h-14 w-full rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer">
        Seguir
      </button>
    </div>
  );

  const contenido = (() => {
    switch (paso) {
      case "aviso":
        return (
          <Centro>
            <div className="mx-auto grid w-full max-w-lg gap-4 rounded-[26px] bg-fondo-papel p-6 text-tinta shadow-elevada">
              <h2 className="m-0 font-serif text-[28px] font-normal leading-tight">Simón dice con la cámara</h2>
              <p className="m-0 text-[17px] leading-relaxed">Clara te va a decir qué movimiento hacer y la cámara la ayuda a ver si salió. La cámara solo mira tus movimientos. No se graba nada y la imagen no sale de este dispositivo.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    guardarAviso("sin");
                    setConCamara(false);
                    setPaso("seguridad");
                  }}
                  className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-5 text-[17px] font-semibold cursor-pointer"
                >
                  Jugar sin cámara
                </button>
                <button
                  type="button"
                  onClick={() => {
                    guardarAviso("camara");
                    setConCamara(true);
                    setPaso("seguridad");
                  }}
                  className="min-h-14 rounded-full border-0 bg-verde-profundo px-5 text-[17px] font-bold text-white cursor-pointer"
                >
                  Usar la cámara
                </button>
              </div>
            </div>
          </Centro>
        );
      case "seguridad":
        return (
          <Centro>
            <Seguridad
              variante="casa"
              onVolver={() => setPaso("inicio")}
              onListo={() => {
                if (conCamara) setPaso("preparar");
                else {
                  tel.current.camara = "no";
                  setPaso("sinCamara");
                }
              }}
            />
          </Centro>
        );
      case "preparar":
        return (
          <>
            <VideoEspejo videoRef={camara.videoRef} />
            <Colocacion
              variante="casa"
              estado={camara.estado}
              luz={camara.luz}
              poseRef={camara.poseRef}
              onVolver={() => {
                camara.detener();
                setPaso("inicio");
              }}
              onSinCamara={() => irSinCamara(camara.estado === "denegada" ? "denegada" : camara.estado === "lenta" ? "lenta" : "no")}
              onEmpezar={(igual, seg) => {
                tel.current.camara = "si";
                tel.current.empezoIgual = igual;
                tel.current.preparacionSeg = seg;
                setPaso("juego");
              }}
            />
            <AvisoCargaClara progreso={cargandoClara} />
          </>
        );
      case "juego":
        return (
          <>
            <VideoEspejo videoRef={camara.videoRef} />
            <JuegoConCamara
              config={config}
              rodillas={rodillas}
              clara={clara}
              camara={camara}
              depurar={depurar}
              onSinCamara={() => irSinCamara("si")}
              onFin={(t) => terminarTelemetria(t)}
              cierre={cierre}
            />
          </>
        );
      case "sinCamara":
        return (
          <SinCamara
            config={config}
            clara={clara}
            onParar={(jugadas) => terminarTelemetria({ rondasJugadas: jugadas, paradaAntes: true })}
            onTerminado={(jugadas) => terminarTelemetria({ rondasJugadas: jugadas })}
            cierre={cierre}
          />
        );
      case "registro":
        return (
          <Centro>
            <div className="mx-auto grid w-full max-w-md gap-4 rounded-[26px] bg-fondo-papel p-6 text-tinta shadow-elevada">
              <RegistroCasa
                registro={registro}
                onCerrar={() => {
                  camara.detener();
                  setPaso("inicio");
                }}
              />
            </div>
          </Centro>
        );
      default:
        return null;
    }
  })();

  return (
    <>
      <div className="grid gap-3">
        <PortadaSimon />
        <p className={`m-0 leading-relaxed text-tinta-suave ${large ? "text-[19px]" : "text-[16px]"}`}>Clara dice qué movimiento hacer. Solo se hace si dice «Simón dice». Siempre sentado y con calma.</p>
        <button type="button" onClick={() => void empezar()} className={`rounded-full border-0 bg-verde-profundo px-6 font-bold text-white cursor-pointer hover:bg-tinta ${large ? "min-h-16 text-[21px]" : "min-h-14 text-[18px]"}`}>
          Empezar
        </button>
        {leerAviso() === "sin" && (
          <button
            type="button"
            onClick={() => {
              guardarAviso("camara");
              void empezar();
            }}
            className="justify-self-start border-0 bg-transparent p-0 text-[15px] font-semibold text-verde-profundo underline decoration-dotted cursor-pointer"
          >
            Probar con la cámara
          </button>
        )}
      </div>
      {pantallaCompleta && typeof document !== "undefined" && createPortal(<div className="fixed inset-0 z-[70] overflow-hidden bg-tinta">{contenido}</div>, document.body)}
    </>
  );
}

function Centro({ children }: { children: ReactNode }) {
  return <div className="absolute inset-0 overflow-auto bg-fondo-papel p-4 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] flex items-center justify-center">{children}</div>;
}

function AvisoCargaClara({ progreso }: { progreso: number | null }) {
  if (progreso === null || progreso >= 1) return null;
  return (
    <p className="absolute left-1/2 top-[max(16px,env(safe-area-inset-top))] m-0 -translate-x-1/2 rounded-full bg-fondo-papel/95 px-4 py-2 text-[15px] font-semibold text-tinta shadow-elevada" role="status">
      Preparando a Clara… {Math.round(progreso * 100)} %
    </p>
  );
}

// El juego con cámara (modo casa).
function JuegoConCamara({
  config,
  rodillas,
  clara,
  camara,
  depurar,
  onSinCamara,
  onFin,
  cierre,
}: {
  config: ReturnType<typeof configCasa>;
  rodillas: KneeLift | null;
  clara: ClaraAudio;
  camara: ReturnType<typeof useCamaraPose>;
  depurar: boolean;
  onSinCamara: () => void;
  onFin: (t: Partial<TelemetriaCasa>) => void;
  cierre: (alSeguir: () => void, frase: string) => ReactNode;
}) {
  const juego = useMemo(
    () => crearJuego({ modo: "casa", nivel: config.nivel, rondas: config.rondas, trampas: config.trampas, correccionDeLado: config.correccionDeLado, subirSolo: false, mostrarPuntos: false, kneeLift: rodillas, depurar }, crearAzar(nuevaSemilla())),
    // La configuración y la calibración se fijan al empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const { estado, medidas, seguimientoValido } = useBucleSimon({ juego, poseRef: camara.poseRef, clara, activo: true });
  const pasadas = useRef(0);
  const [recolocar, setRecolocar] = useState(false);
  const [bitacora, setBitacora] = useState<FilaBitacora[]>([]);

  useEffect(() => {
    if (!depurar) return;
    const r = juego.resultados();
    if (r.length !== bitacora.length) setBitacora((b) => r.map((x, i) => ({ ronda: x.round, nivel: x.level, simon: x.simon, move: x.move, outcome: x.outcome, did: x.did, reaction: x.reaction, observado: b[i]?.observado })));
  }, [estado, depurar, juego, bitacora.length]);

  if (!estado) return null;
  const telemetria = (paradaAntes: boolean): Partial<TelemetriaCasa> => ({
    seguimientoValido: seguimientoValido(),
    pausasSeguimiento: medidas.current.pausas,
    rondasJugadas: Math.min(estado.ronda + (estado.fase === "terminado" ? 0 : 1), estado.rondas),
    rondasPasadas: pasadas.current,
    paradaAntes,
  });
  const datosDepuracion = depurar
    ? {
        fase: estado.fase,
        movimiento: estado.movimiento ?? "-",
        "trampa": estado.esSimon ? "no" : "sí",
        sostener: estado.progresoSostener.toFixed(2),
        escuchando: estado.escuchando ? "sí" : "no",
        "detect": estado.movimiento && camara.poseRef.current ? estado.ruleta.filter((m) => juego.detector.detect(m, camara.poseRef.current!)).join(", ") || "-" : "-",
        "diagnose": estado.movimiento && camara.poseRef.current ? (juego.detector.diagnose(estado.movimiento, camara.poseRef.current)?.key ?? "-") : "-",
      }
    : undefined;

  return (
    <>
      <EscenarioSimon
        e={estado}
        modo="casa"
        videoRef={camara.videoRef}
        poseRef={camara.poseRef}
        onParar={() => {
          clara.detener();
          camara.detener();
          onFin(telemetria(true));
        }}
        onPasar={() => {
          pasadas.current++;
          juego.pasar(ahoraSeg());
        }}
        onRepetir={() => juego.repetirOrden(ahoraSeg())}
        cierre={cierre(() => {
          camara.detener();
          onFin(telemetria(false));
        }, textoFrase("end-great"))}
        pausaLarga={
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setRecolocar(true)} className="min-h-14 rounded-full border-0 bg-fondo-papel px-5 text-[17px] font-semibold text-tinta shadow-elevada cursor-pointer">
              Volver a colocar
            </button>
            <button type="button" onClick={onSinCamara} className="min-h-14 rounded-full border-0 bg-verde-profundo px-5 text-[17px] font-bold text-white shadow-elevada cursor-pointer">
              Seguir sin cámara
            </button>
          </div>
        }
        capaExtra={
          depurar ? (
            <Depuracion
              poseRef={camara.poseRef}
              videoRef={camara.videoRef}
              fps={camara.fps}
              modelo={camara.modelo}
              aspect={camara.aspect}
              luz={camara.luz}
              datos={datosDepuracion}
              bitacora={bitacora}
              onObservado={(ronda, texto) => setBitacora((b) => b.map((x) => (x.ronda === ronda ? { ...x, observado: texto } : x)))}
            />
          ) : null
        }
      />
      {recolocar && (
        // La ronda sigue en pausa mientras se vuelve a colocar; al verse bien, sigue sola.
        <Colocacion variante="casa" estado={camara.estado} luz={camara.luz} poseRef={camara.poseRef} onEmpezar={() => setRecolocar(false)} onSinCamara={onSinCamara} />
      )}
    </>
  );
}
