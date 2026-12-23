import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { crearAzar, nuevaSemilla } from "../../../lib/actividades/azar";
import { RegistroJuegoContexto } from "../../../lib/actividades/registroJuego";
import { desactivarAudioJuego, fallosVoz, salidaVoz, ultimaSalida } from "../../../lib/movimiento/audioNativo";
import { VerEnTV } from "./VerEnTV";
import { ClaraAudio, CLAVES_CARRETAS, CLAVES_LLUVIA, clavesDeNivel, desbloquearAudio } from "../../../lib/movimiento/claraAudio";
import { modeloInicial, tipoDispositivo } from "../../../lib/movimiento/pose/mediapipe";
import type { PoseFrame } from "../../../lib/movimiento/pose/tipos";
import { movimientoParaCasa } from "../../../lib/movimiento/sesiones";
import type { KneeLift } from "../../../lib/movimiento/simon/detector";
import { configCasa, defMovimiento, tipoMovimiento, type ExtrasMovimiento } from "../../../lib/movimiento/simon/def";
import { crearJuego, RUEDA_SEMAFORO, RUEDA_YIGUIRRO, textoFrase, type Variante } from "../../../lib/movimiento/simon/juego";
import { ruleta, type SimonMove } from "../../../lib/movimiento/simon/movimientos";
import { RITMO_ETIQUETA, RITMOS, type Ritmo } from "../../../lib/movimiento/simon/reglas";
import { guardarMusica, leerMusica } from "../../../lib/movimiento/sonidos";
import { CalibrarRodillas } from "./CalibrarRodillas";
import { plataforma } from "../../../lib/plataforma";
import { redondear, telemetriaInicial, type TelemetriaCasa } from "../../../lib/movimiento/telemetria";
import { useMyPatient } from "../../../lib/useMyPatient";
import { useSession } from "../../../lib/useSession";
import { Depuracion, type FilaBitacora } from "./Depuracion";
import { EscenarioSimon, VideoEspejo } from "./EscenarioSimon";
import { JuegoCarretas, JuegoLluvia } from "./JuegosFase2";
import { PortadaMovimiento } from "./PortadaFase2";
import { Colocacion, Seguridad } from "./Preparar";
import { RegistroCasa } from "./RegistroCasa";
import { CLAVES_RESPIRACION, Respiracion } from "./Respiracion";
import { SinCamara } from "./SinCamara";
import { ahoraSeg, useBucleSimon } from "./useBucleSimon";
import { useCamaraPose } from "./useCamaraPose";

// Simón dice en casa (la familia o la persona participante). Reglas de En
// Casa: sin puntos, rachas, récords ni niveles alcanzados; sin barra de
// tiempo ni sonido de error; no se guarda desempeño, solo telemetría
// técnica; el registro lo hace la persona, nunca la cámara.
// Recorrido: aviso de cámara (la primera vez) → seguridad → preparación →
// (probar las rodillas, una vez por dispositivo si la clínica no calibró) →
// juego → cierre → vuelta a la calma («Respirá con Clara») → registro. Con
// «Jugar sin cámara»: seguridad → juego sin cámara → cierre → calma → registro.
// Si paran antes de terminar, sin la vuelta a la calma.
// Antes de empezar se elige el ritmo, la música y quién hace de Simón (Clara
// o alguien de la familia). La intro larga solo la primera vez.
// MediaPipe y los audios se descargan recién al tocar «Empezar».
// Los juegos de la Fase 2 usan el mismo recorrido: El yigüirro canta es el
// motor de Simón dice con otra señal (solo brazos: no pide las rodillas);
// El desfile de carretas y La lluvia en el zinc tienen su propio motor y
// necesitan ver las rodillas (si no se ven, sin cámara).

type Paso = "inicio" | "aviso" | "seguridad" | "preparar" | "calibrar" | "juego" | "sinCamara" | "calma" | "registro";

// Preferencias de este dispositivo.
const leer = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const guardar = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // Sin almacenamiento: vale para esta vez.
  }
};
const CLAVE_RITMO = "simon.ritmo";
const CLAVE_YA_JUGO = "simon.yaJugo";
// Calibración rápida de rodillas hecha en casa (por persona, en este dispositivo).
const claveRodillas = (paciente: string | undefined) => `movimiento-rodillas-casa:${paciente ?? "-"}`;
function leerRodillasCasa(paciente: string | undefined): KneeLift | "saltada" | null {
  const v = leer(claveRodillas(paciente));
  if (!v) return null;
  if (v === "saltada") return "saltada";
  try {
    const k = JSON.parse(v) as KneeLift;
    return k && typeof k === "object" ? k : null;
  } catch {
    return null;
  }
}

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


export default function ActividadMovimiento({ extras, size = "compact" }: { extras: ExtrasMovimiento; size?: "compact" | "large" }) {
  const registro = useContext(RegistroJuegoContexto);
  const config = useMemo(() => configCasa(extras), [extras]);
  const tipo = tipoMovimiento(extras);
  const def = defMovimiento(extras);
  const variante: Variante = tipo === "yiguirro" ? "yiguirro" : tipo === "semaforo" ? "semaforo" : "simon";
  const conMotorSimon = tipo === "simon-dice" || tipo === "yiguirro" || tipo === "semaforo";
  const [paso, setPaso] = useState<Paso>("inicio");
  const [conCamara, setConCamara] = useState(true);
  const [rodillas, setRodillas] = useState<KneeLift | null>(null);
  const [evitar, setEvitar] = useState<SimonMove[]>([]);
  const [ritmo, setRitmo] = useState<Ritmo>(() => {
    const v = leer(CLAVE_RITMO);
    return v && (RITMOS as string[]).includes(v) ? (v as Ritmo) : config.ritmo;
  });
  const [musica, setMusica] = useState(() => leerMusica());
  const [familiar, setFamiliar] = useState(false);
  const [sinRodillas, setSinRodillas] = useState(false);
  const yaJugo = useRef(leer(CLAVE_YA_JUGO) === "1");
  const [cargandoClara, setCargandoClara] = useState<number | null>(null);
  const clara = useRef(new ClaraAudio()).current;
  const dispositivo = useMemo(() => tipoDispositivo(), []);
  const { data: miPaciente } = useMyPatient();
  const session = useSession();
  const [params] = useSearchParams();
  const rolClinico = session.status === "authed" && ["profesional", "equipo"].includes(session.profile.role);
  const depurar = rolClinico && params.get("depurar") === "pose";
  const tel = useRef<TelemetriaCasa>(telemetriaInicial(plataforma, dispositivo));
  const large = size === "large";
  const pantallaCompleta = paso !== "inicio";

  const camara = useCamaraPose({ activa: conCamara && (paso === "preparar" || paso === "calibrar" || paso === "juego" || paso === "calma"), modeloInicial: modeloInicial(dispositivo) });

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
  // Fuera de la pantalla completa, el audio de la app vuelve a como estaba.
  useEffect(() => {
    if (!pantallaCompleta) return;
    return () => desactivarAudioJuego();
  }, [pantallaCompleta]);

  async function empezar(conFamiliar = false) {
    desbloquearAudio(tipo === "simon-dice" ? "simon" : tipo);
    setFamiliar(conFamiliar);
    setSinRodillas(false);
    // La meta de rodillas y los movimientos a evitar de la última sesión del
    // consultorio; si la clínica no calibró, la prueba rápida de este dispositivo.
    const local = leerRodillasCasa(miPaciente?.id);
    if (local && local !== "saltada") setRodillas(local);
    if (miPaciente?.id)
      movimientoParaCasa(miPaciente.id)
        .then((d) => {
          if (d.kneeLift) setRodillas(d.kneeLift);
          setEvitar(d.evitar);
        })
        .catch(() => {});
    setCargandoClara(0);
    const claves = tipo === "carretas" ? CLAVES_CARRETAS : tipo === "lluvia" ? CLAVES_LLUVIA : clavesDeNivel(tipo === "yiguirro" ? RUEDA_YIGUIRRO : tipo === "semaforo" ? RUEDA_SEMAFORO : ruleta(config.nivel), "casa", false, variante);
    void clara.precargar([...claves, ...CLAVES_RESPIRACION], (h, t) => setCargandoClara(t ? h / t : 1)).then(() => setCargandoClara(1));
    const elegido = leerAviso();
    if (elegido === null) setPaso("aviso");
    else {
      // Con alguien de la familia como Simón hace falta la cámara.
      setConCamara(conFamiliar || elegido === "camara");
      setPaso("seguridad");
    }
  }

  function terminarTelemetria(parcial: Partial<TelemetriaCasa>) {
    Object.assign(tel.current, parcial, { ritmo, musica, familiar: familiar && conCamara, juego: tipo, ...(ultimaSalida ? { salidaAudio: ultimaSalida } : {}), ...(salidaVoz ? { salidaVoz } : {}), ...(fallosVoz ? { fallosVoz } : {}) });
    tel.current.seguimientoValido = redondear(tel.current.seguimientoValido);
    if (camara.modelo) tel.current.modelo = camara.modelo;
    if (camara.fpsMedio) tel.current.fpsMedio = camara.fpsMedio;
    void registro?.guardarTelemetria?.({ movimiento: { ...tel.current } }).catch(() => {});
    if (parcial.paradaAntes) {
      camara.detener();
      setPaso("registro");
    } else setPaso("calma");
  }

  // Tras la preparación: la prueba de rodillas (una vez) o el juego.
  function aJugar(sinRod: boolean) {
    setSinRodillas(sinRod);
    tel.current.sinRodillas = sinRod;
    const calibrada = !!rodillas || leerRodillasCasa(miPaciente?.id) !== null;
    // Solo los juegos que miden cuánto sube la rodilla piden la prueba.
    const usaRodillas = tipo === "simon-dice" || tipo === "carretas";
    setPaso(usaRodillas && !sinRod && !calibrada ? "calibrar" : "juego");
  }

  // Fin de las carretas o la lluvia: `jugadas` son pasos o patrones.
  function terminarFase2(jugadas: number, paradaAntes: boolean) {
    terminarTelemetria({ rondasJugadas: jugadas, paradaAntes });
  }

  function irSinCamara(motivo: TelemetriaCasa["camara"]) {
    tel.current.camara = motivo;
    camara.detener();
    setConCamara(false);
    setPaso("sinCamara");
  }

  const cierre = (alSeguir: () => void, frase: string): ReactNode => (
    <div className="grid w-full max-w-md justify-items-center gap-4 rounded-[28px] bg-fondo-papel p-6 text-center text-tinta shadow-elevada">
      <PortadaMovimiento tipo={tipo} conEtiqueta={false} className="w-full" />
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
              <h2 className="m-0 font-serif text-[28px] font-normal leading-tight">{def.nombre} con la cámara</h2>
              <p className="m-0 text-[17px] leading-relaxed">Clara te va a decir qué hacer y la cámara la ayuda a ver si salió. La cámara solo mira tus movimientos. No se graba nada y la imagen no sale de este dispositivo.</p>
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
              camaras={camara.camaras}
              camaraId={camara.camaraId}
              onCambiarCamara={camara.cambiarCamara}
              estado={camara.estado}
              luz={camara.luz}
              poseRef={camara.poseRef}
              onVolver={() => {
                camara.detener();
                setPaso("inicio");
              }}
              onSinCamara={() => irSinCamara(camara.estado === "denegada" ? "denegada" : camara.estado === "lenta" ? "lenta" : "no")}
              contraluz={camara.contraluz}
              rodillas={tipo === "yiguirro" || tipo === "semaforo" ? "no" : conMotorSimon ? "si" : "necesarias"}
              onEmpezar={(igual, seg, op) => {
                tel.current.camara = "si";
                tel.current.empezoIgual = igual;
                tel.current.preparacionSeg = seg;
                aJugar(!!op?.sinRodillas);
              }}
            />
            <AvisoCargaClara progreso={cargandoClara} />
          </>
        );
      case "calibrar":
        return (
          <>
            <VideoEspejo videoRef={camara.videoRef} />
            <CalibrarRodillas
              variante="casa"
              poseRef={camara.poseRef}
              onSaltar={() => {
                guardar(claveRodillas(miPaciente?.id), "saltada");
                setPaso("juego");
              }}
              onGuardar={(k) => {
                if (k.right || k.left) {
                  guardar(claveRodillas(miPaciente?.id), JSON.stringify(k));
                  setRodillas(k);
                  tel.current.calibracionCasa = true;
                }
                setPaso("juego");
              }}
            />
          </>
        );
      case "juego":
        if (tipo === "carretas" || tipo === "lluvia")
          return (
            <>
              <VideoEspejo videoRef={camara.videoRef} />
              <JuegoFase2 tipo={tipo} config={config} ritmo={ritmo} rodillas={rodillas} clara={clara} poseRef={camara.poseRef} onFin={terminarFase2} cierre={cierre} />
            </>
          );
        return (
          <>
            <VideoEspejo videoRef={camara.videoRef} />
            <JuegoConCamara
              config={config}
              opciones={{ ritmo, musica, familiar, evitar, sinRodillas, introCorta: yaJugo.current, variante }}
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
        if (tipo === "carretas" || tipo === "lluvia") return <JuegoFase2 tipo={tipo} config={config} ritmo={ritmo} rodillas={null} clara={clara} poseRef={null} onFin={terminarFase2} cierre={cierre} />;
        return (
          <SinCamara
            config={config}
            opciones={{ ritmo, musica, evitar, introCorta: yaJugo.current, variante }}
            clara={clara}
            onParar={(jugadas) => terminarTelemetria({ rondasJugadas: jugadas, paradaAntes: true })}
            onTerminado={(jugadas) => terminarTelemetria({ rondasJugadas: jugadas })}
            cierre={cierre}
          />
        );
      case "calma":
        return (
          <>
            {conCamara ? <VideoEspejo videoRef={camara.videoRef} /> : <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,#f7f4e9,#ebe6ce)]" aria-hidden="true" />}
            <Respiracion
              poseRef={conCamara ? camara.poseRef : null}
              clara={clara}
              onListo={() => {
                camara.detener();
                setPaso("registro");
              }}
            />
          </>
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
        <PortadaMovimiento tipo={tipo} />
        <p className={`m-0 leading-relaxed text-tinta-suave ${large ? "text-[19px]" : "text-[16px]"}`}>{def.explicacion}</p>
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className={`mb-1 p-0 font-semibold text-tinta ${large ? "text-[18px]" : "text-[16px]"}`}>Ritmo</legend>
          <div className="grid grid-cols-3 gap-2">
            {RITMOS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={ritmo === r}
                onClick={() => {
                  setRitmo(r);
                  guardar(CLAVE_RITMO, r);
                }}
                className={`min-h-14 rounded-2xl border-2 px-2 font-semibold cursor-pointer ${large ? "text-[18px]" : "text-[16px]"} ${ritmo === r ? "border-verde-profundo bg-seccion-fria text-verde-profundo" : "border-borde bg-white text-tinta"}`}
              >
                {RITMO_ETIQUETA[r]}
              </button>
            ))}
          </div>
        </fieldset>
        {conMotorSimon && <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-borde bg-white px-4 font-semibold text-tinta ${large ? "text-[18px]" : "text-[16px]"}`}>
          <input
            type="checkbox"
            checked={musica}
            onChange={(ev) => {
              setMusica(ev.target.checked);
              guardarMusica(ev.target.checked);
            }}
            className="h-6 w-6 accent-[#3f6a70]"
          />
          Música de fondo
        </label>}
        <button type="button" onClick={() => void empezar()} className={`rounded-full border-0 bg-verde-profundo px-6 font-bold text-white cursor-pointer hover:bg-tinta ${large ? "min-h-16 text-[21px]" : "min-h-14 text-[18px]"}`}>
          Empezar
        </button>
        {tipo === "simon-dice" && <button
          type="button"
          onClick={() => void empezar(true)}
          className={`rounded-full border-[1.5px] border-borde bg-white px-6 font-semibold text-tinta cursor-pointer ${large ? "min-h-16 text-[19px]" : "min-h-14 text-[17px]"}`}
        >
          Jugar con alguien de la familia como Simón
        </button>}
        <VerEnTV large={large} />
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
  return <div className="absolute inset-0 overflow-auto bg-fondo-papel p-4 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] flex">{children ? <div className="m-auto flex w-full justify-center">{children}</div> : null}</div>;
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
  opciones,
  rodillas,
  clara,
  camara,
  depurar,
  onSinCamara,
  onFin,
  cierre,
}: {
  config: ReturnType<typeof configCasa>;
  opciones: { ritmo: Ritmo; musica: boolean; familiar: boolean; evitar: SimonMove[]; sinRodillas: boolean; introCorta: boolean; variante: Variante };
  rodillas: KneeLift | null;
  clara: ClaraAudio;
  camara: ReturnType<typeof useCamaraPose>;
  depurar: boolean;
  onSinCamara: () => void;
  onFin: (t: Partial<TelemetriaCasa>) => void;
  cierre: (alSeguir: () => void, frase: string) => ReactNode;
}) {
  const juego = useMemo(
    () =>
      crearJuego(
        {
          modo: "casa",
          nivel: config.nivel,
          rondas: config.rondas,
          trampas: config.trampas,
          correccionDeLado: config.correccionDeLado,
          subirSolo: false,
          subirEnCasa: config.subirEnCasa,
          nivelMin: config.nivelMin,
          nivelMax: config.nivelMax,
          secuencias: config.secuencias,
          cambioDeRegla: config.cambioDeRegla,
          mostrarPuntos: false,
          kneeLift: rodillas,
          depurar,
          ritmo: opciones.ritmo,
          evitar: opciones.evitar,
          sinRodillas: opciones.sinRodillas,
          simonFamiliar: opciones.familiar,
          introCorta: opciones.introCorta,
          variante: opciones.variante,
        },
        crearAzar(nuevaSemilla()),
      ),
    // La configuración y la calibración se fijan al empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const { estado, medidas, seguimientoValido } = useBucleSimon({ juego, poseRef: camara.poseRef, clara, activo: true, musica: opciones.musica });
  const pasadas = useRef(0);
  // Desde la segunda vez, la intro corta.
  useEffect(() => guardar(CLAVE_YA_JUGO, "1"), []);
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
        poseRef={camara.poseVistaRef}
        onParar={() => {
          clara.detener();
          camara.detener();
          onFin(telemetria(true));
        }}
        onPausa={() => juego.pausar(ahoraSeg())}
        onPasar={() => {
          pasadas.current++;
          juego.pasar(ahoraSeg());
        }}
        onRepetir={opciones.familiar ? undefined : () => juego.repetirOrden(ahoraSeg())}
        onElegirFamiliar={opciones.familiar ? (si) => juego.elegirFamiliar(si, ahoraSeg()) : undefined}
        cierre={cierre(() => onFin(telemetria(false)), textoFrase(estado.fraseFinal ?? "end-great"))}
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
        <Colocacion variante="casa" camaras={camara.camaras} camaraId={camara.camaraId} onCambiarCamara={camara.cambiarCamara} estado={camara.estado} luz={camara.luz} contraluz={camara.contraluz} poseRef={camara.poseRef} onEmpezar={() => setRecolocar(false)} onSinCamara={onSinCamara} />
      )}
    </>
  );
}

// El desfile de carretas o La lluvia en el zinc (con cámara si hay `poseRef`).
function JuegoFase2({
  tipo,
  config,
  ritmo,
  rodillas,
  clara,
  poseRef,
  onFin,
  cierre,
}: {
  tipo: "carretas" | "lluvia";
  config: ReturnType<typeof configCasa>;
  ritmo: Ritmo;
  rodillas: KneeLift | null;
  clara: ClaraAudio;
  poseRef: React.RefObject<PoseFrame | null> | null;
  onFin: (jugadas: number, paradaAntes: boolean) => void;
  cierre: (alSeguir: () => void, frase: string) => ReactNode;
}) {
  if (tipo === "carretas") return <JuegoCarretas pasos={config.pasos} ritmo={ritmo} rodillas={rodillas} poseRef={poseRef} clara={clara} onParar={(n) => onFin(n, true)} onFin={(n) => onFin(n, false)} cierre={cierre} />;
  return <JuegoLluvia patrones={config.patrones} nivel={config.nivel} ritmo={ritmo} poseRef={poseRef} clara={clara} onParar={(n) => onFin(n, true)} onFin={(n) => onFin(n, false)} cierre={cierre} />;
}
