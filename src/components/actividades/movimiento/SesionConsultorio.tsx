import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { crearAzar, nuevaSemilla } from "../../../lib/actividades/azar";
import { desactivarAudioJuego } from "../../../lib/movimiento/audioNativo";
import { ClaraAudio, clavesDeNivel, desbloquearAudio } from "../../../lib/movimiento/claraAudio";
import { GrabadorPose } from "../../../lib/movimiento/grabacion";
import { modeloConsultorio, tipoDispositivo } from "../../../lib/movimiento/pose/mediapipe";
import { actividadDe, GRUPOS_EVITAR, gruposDe, guardarBaseline, guardarSesion, movimientosDeGrupos, recordDe, subirGrabacion, useBaselineMovimiento, useSesionesMovimiento, type AjustesSesion, type AptaParaCasa, type SesionParaGuardar } from "../../../lib/movimiento/sesiones";
import type { KneeLift } from "../../../lib/movimiento/simon/detector";
import { crearJuego, textoFrase, type EstadoSimon, type JuegoSimon, type SimonRoundInfo, type Variante } from "../../../lib/movimiento/simon/juego";
import { ruleta } from "../../../lib/movimiento/simon/movimientos";
import { RITMO_ETIQUETA, RITMOS, RONDAS } from "../../../lib/movimiento/simon/reglas";
import { leerMusica } from "../../../lib/movimiento/sonidos";
import { plataforma } from "../../../lib/plataforma";
import { CalibrarRodillas } from "./CalibrarRodillas";
import { Depuracion, type FilaBitacora } from "./Depuracion";
import { EscenarioSimon, VideoEspejo } from "./EscenarioSimon";
import { PanelTerapeuta } from "./PanelTerapeuta";
import { Colocacion, Seguridad } from "./Preparar";
import { ResumenSimon } from "./ResumenSimon";
import { SelectorCamara } from "./SelectorCamara";
import { ahoraSeg, useBucleSimon } from "./useBucleSimon";
import { useCamaraPose } from "./useCamaraPose";

// Simón dice en el consultorio: lo dirige un profesional con permiso de
// movimiento. Se comporta como en iOS: puntos, récord, barra de tiempo, panel
// del terapeuta y subida de nivel opcional. Al terminar (o al parar) la sesión
// se guarda sola en sesiones_movimiento (con cola si no hay red) y queda el
// resumen para el equipo. Sin paciente (Biblioteca: «Probar como en
// consultorio»), no se guarda nada.

type Paso = "ajustes" | "calibrar" | "seguridad" | "colocar" | "juego" | "resumen";

export function SesionConsultorio({ patientId, patientNombre, tareaId, variante = "simon", onCerrar }: { patientId: string | null; patientNombre?: string; tareaId?: string | null; variante?: Variante; onCerrar: () => void }) {
  const qc = useQueryClient();
  const { data: sesiones } = useSesionesMovimiento(patientId ?? undefined);
  const { data: baseline } = useBaselineMovimiento(patientId ?? undefined);
  const [paso, setPaso] = useState<Paso>("ajustes");
  const [ajustes, setAjustes] = useState<AjustesSesion>(() => ({ nivel: 1, rondas: RONDAS.consultorio.porDefecto, trampas: true, subirSolo: true, puntos: true, ritmo: "normal", musica: leerMusica(), secuencias: false, grabar: false, evitar: [], variante }));
  const evitarCargado = useRef(false);
  const [rodillas, setRodillas] = useState<KneeLift | null>(null);
  const [baselineId, setBaselineId] = useState<string | null>(null);
  const [recalibrar, setRecalibrar] = useState(false);
  const [fin, setFin] = useState<FinSesion | null>(null);
  const clara = useRef(new ClaraAudio()).current;
  const dispositivo = useMemo(() => tipoDispositivo(), []);
  // Web en una compu: heavy (baja solo a full o lite si el equipo no da).
  const camara = useCamaraPose({ activa: paso === "calibrar" || paso === "colocar" || paso === "juego", modeloInicial: plataforma === "web" ? modeloConsultorio(dispositivo) : "full" });

  // La última calibración del paciente, si hay (rodillas y movimientos a evitar).
  useEffect(() => {
    if (baseline && !rodillas) {
      setRodillas(baseline.valores.kneeLift ?? null);
      setBaselineId(baseline.id);
    }
    if (baseline && !evitarCargado.current) {
      evitarCargado.current = true;
      setAjustes((a) => ({ ...a, evitar: baseline.valores.evitar ?? [] }));
    }
  }, [baseline, rodillas]);

  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
      clara.detener();
      desactivarAudioJuego();
    };
  }, [clara]);

  function comenzar() {
    desbloquearAudio(ajustes.variante ?? "simon");
    // Si cambiaron los movimientos a evitar, queda una versión nueva de la
    // calibración (con las mismas rodillas): así también vale para casa.
    const antes = [...(baseline?.valores.evitar ?? [])].sort().join();
    const ahora = [...(ajustes.evitar ?? [])].sort().join();
    if (patientId && antes !== ahora) {
      guardarBaseline(patientId, rodillas, baseline?.valores.anchoHombros ?? null, baseline?.ajustado_a_mano ?? false, ajustes.evitar ?? [])
        .then((id) => {
          setBaselineId(id);
          qc.invalidateQueries({ queryKey: ["baseline-movimiento", patientId] });
        })
        .catch(() => {});
    }
    void clara.precargar(clavesDeNivel([...new Set([...ruleta(1), ...ruleta(2), ...ruleta(3)])], "consultorio", false, ajustes.variante));
    setPaso(patientId && !baseline ? "calibrar" : "seguridad");
  }

  async function guardarCalibracion(k: KneeLift, ancho: number | null, aMano: boolean) {
    setRodillas(k);
    if (patientId) {
      const id = await guardarBaseline(patientId, k, ancho, aMano, ajustes.evitar ?? []);
      setBaselineId(id);
      qc.invalidateQueries({ queryKey: ["baseline-movimiento", patientId] });
    }
  }

  const cerrar = () => {
    camara.detener();
    clara.detener();
    onCerrar();
  };

  const contenido = (() => {
    switch (paso) {
      case "ajustes":
        return (
          <Centro>
            <Ajustes
              ajustes={ajustes}
              onCambiar={setAjustes}
              patientNombre={patientNombre}
              conPaciente={!!patientId}
              calibracion={rodillas}
              recordAnterior={recordDe(sesiones, ajustes.variante)}
              onCalibrar={() => setPaso("calibrar")}
              onEmpezar={comenzar}
              onCerrar={cerrar}
            />
          </Centro>
        );
      case "calibrar":
        return (
          <>
            <VideoEspejo videoRef={camara.videoRef} />
            <SelectorCamara camaras={camara.camaras} camaraId={camara.camaraId} onCambiar={camara.cambiarCamara} className="absolute left-[max(16px,env(safe-area-inset-left))] top-[max(16px,env(safe-area-inset-top))] z-20" />
            <CalibrarRodillas
              poseRef={camara.poseRef}
              anterior={rodillas}
              onSaltar={() => setPaso("seguridad")}
              onGuardar={async (k, ancho, aMano) => {
                await guardarCalibracion(k, ancho, aMano);
                setPaso("seguridad");
              }}
            />
          </>
        );
      case "seguridad":
        return (
          <Centro>
            <Seguridad variante="consultorio" onVolver={() => setPaso("ajustes")} onListo={() => setPaso("colocar")} />
          </Centro>
        );
      case "colocar":
        return (
          <>
            <VideoEspejo videoRef={camara.videoRef} />
            <SelectorCamara camaras={camara.camaras} camaraId={camara.camaraId} onCambiar={camara.cambiarCamara} className="absolute left-[max(16px,env(safe-area-inset-left))] top-[max(16px,env(safe-area-inset-top))] z-20" />
            <Colocacion variante="consultorio" estado={camara.estado} luz={camara.luz} contraluz={camara.contraluz} poseRef={camara.poseRef} onVolver={() => setPaso("ajustes")} onEmpezar={() => setPaso("juego")} />
          </>
        );
      case "juego":
        return (
          <>
            <VideoEspejo videoRef={camara.videoRef} />
            <JuegoConsultorio
              ajustes={ajustes}
              rodillas={rodillas}
              mejorAnterior={recordDe(sesiones, ajustes.variante)}
              clara={clara}
              camara={camara}
              recalibrando={recalibrar}
              onRecalibrar={() => setRecalibrar(true)}
              onFin={(f) => {
                const sesion: SesionParaGuardar = {
                  id: f.id,
                  patient_id: patientId ?? "",
                  actividad: actividadDe(ajustes.variante),
                  actividad_version: 1,
                  baseline_id: baselineId,
                  ajustes,
                  nivel_final: f.nivelFinal,
                  puntos: f.puntos,
                  rondas: f.rondas,
                  seguimiento_valido: f.seguimiento.valido,
                  telemetria: f.telemetria,
                  apta_para_casa: null,
                  nota: null,
                  tarea_id: tareaId ?? null,
                  inicio: f.inicio,
                  fin: f.fin,
                };
                setFin(f);
                camara.detener();
                setPaso("resumen");
                if (patientId)
                  void guardarSesion(sesion)
                    .then(async (r) => {
                      // Los puntos del cuerpo, después de la sesión (la ruta lleva su id).
                      if (r === "guardada" && f.grabacion) {
                        const ruta = await subirGrabacion(patientId, f.id, f.grabacion.blob, f.grabacion.gzip);
                        const telemetria = { ...f.telemetria, grabacion: ruta };
                        setFin((x) => (x ? { ...x, telemetria } : x));
                        await guardarSesion({ ...sesion, telemetria });
                      }
                      qc.invalidateQueries({ queryKey: ["sesiones-movimiento", patientId] });
                    })
                    .catch(() => {});
              }}
            />
            {recalibrar && (
              <CalibrarRodillas
                poseRef={camara.poseRef}
                anterior={rodillas}
                onSaltar={() => setRecalibrar(false)}
                onGuardar={async (k, ancho, aMano) => {
                  await guardarCalibracion(k, ancho, aMano);
                  setRecalibrar(false);
                }}
              />
            )}
          </>
        );
      case "resumen":
        return fin ? (
          <Centro>
            <CierreConsultorio
              fin={fin}
              conPaciente={!!patientId}
              onGuardar={async (apta, nota) => {
                if (!patientId) return "guardada";
                const r = await guardarSesion({
                  id: fin.id,
                  patient_id: patientId,
                  actividad: actividadDe(ajustes.variante),
                  actividad_version: 1,
                  baseline_id: baselineId,
                  ajustes,
                  nivel_final: fin.nivelFinal,
                  puntos: fin.puntos,
                  rondas: fin.rondas,
                  seguimiento_valido: fin.seguimiento.valido,
                  telemetria: fin.telemetria,
                  apta_para_casa: apta,
                  nota,
                  tarea_id: tareaId ?? null,
                  inicio: fin.inicio,
                  fin: fin.fin,
                });
                qc.invalidateQueries({ queryKey: ["sesiones-movimiento", patientId] });
                return r;
              }}
              onCerrar={cerrar}
            />
          </Centro>
        ) : null;
    }
  })();

  return createPortal(
    <div className="fixed inset-0 z-[70] overflow-hidden bg-tinta" data-plataforma={plataforma} data-dispositivo={dispositivo}>
      {contenido}
    </div>,
    document.body,
  );
}

type FinSesion = { rondas: SimonRoundInfo[]; puntos: number | null; nivelFinal: number; seguimiento: { valido: number | null; pausas: number }; id: string; inicio: string; fin: string; telemetria: Record<string, unknown>; grabacion?: { blob: Blob; gzip: boolean } };

function Centro({ children }: { children: ReactNode }) {
  return <div className="absolute inset-0 overflow-auto bg-fondo-papel p-4 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] flex">{children ? <div className="m-auto flex w-full justify-center">{children}</div> : null}</div>;
}

function Ajustes({
  ajustes,
  onCambiar,
  patientNombre,
  conPaciente,
  calibracion,
  recordAnterior,
  onCalibrar,
  onEmpezar,
  onCerrar,
}: {
  ajustes: AjustesSesion;
  onCambiar: (a: AjustesSesion) => void;
  patientNombre?: string;
  conPaciente: boolean;
  calibracion: KneeLift | null;
  recordAnterior: number;
  onCalibrar: () => void;
  onEmpezar: () => void;
  onCerrar: () => void;
}) {
  const fila = "flex min-h-12 items-center justify-between gap-3 rounded-xl border border-borde bg-white px-4 py-2 text-[16px] font-semibold";
  const yiguirro = ajustes.variante === "yiguirro";
  const semaforo = ajustes.variante === "semaforo";
  return (
    <div className="grid w-full max-w-xl gap-4 rounded-[26px] bg-white p-5 sm:p-7 text-tinta shadow-elevada">
      <div>
        <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.16em] text-tinta-tenue">Sesión en consultorio</p>
        <h2 className="m-0 font-serif text-[28px] font-normal leading-tight">{yiguirro ? "El yigüirro canta" : semaforo ? "Colores del semáforo" : "Simón dice"}{patientNombre ? ` con ${patientNombre.split(" ")[0]}` : ""}</h2>
        {!conPaciente && <p className="m-0 mt-1 text-[15px] text-tinta-suave">Prueba sin paciente: no se guarda nada.</p>}
      </div>
      <div className="grid gap-2">
        <span className="text-[15px] font-semibold">Juego</span>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["simon", "Simón dice"],
              ["yiguirro", "El yigüirro canta"],
              ["semaforo", "Colores del semáforo"],
            ] as const
          ).map(([v, t]) => (
            <button key={v} type="button" aria-pressed={(ajustes.variante ?? "simon") === v} onClick={() => onCambiar({ ...ajustes, variante: v })} className={`min-h-12 rounded-xl border-2 px-2 text-[16px] font-semibold leading-tight cursor-pointer ${(ajustes.variante ?? "simon") === v ? "border-verde-profundo bg-[#e7f0f0] text-verde-profundo" : "border-borde bg-white"}`}>
              {t}
            </button>
          ))}
        </div>
        {yiguirro && <p className="m-0 text-[14px] leading-snug text-tinta-suave">Solo brazos. Antes de cada orden canta un pájaro: con el yigüirro se hace, con el zanate se queda quieto. Sin secuencias ni subida de nivel.</p>}
        {semaforo && <p className="m-0 text-[14px] leading-snug text-tinta-suave">Solo brazos. Aparece una palabra de color y se responde al color de las letras: verde, brazo derecho; rojo, izquierdo; amarillo, los dos. Nivel 1: una de cada cuatro no coincide; nivel 2: la mitad; nivel 3: además, a mitad del juego vale lo que dice la palabra.</p>}
      </div>
      <div className="grid gap-2">
        <span className="text-[15px] font-semibold">Nivel inicial</span>
        <div className="grid grid-cols-3 gap-2">
          {([1, 2, 3] as const).map((n) => (
            <button key={n} type="button" aria-pressed={ajustes.nivel === n} onClick={() => onCambiar({ ...ajustes, nivel: n })} className={`min-h-12 rounded-xl border-2 text-[16px] font-semibold cursor-pointer ${ajustes.nivel === n ? "border-verde-profundo bg-[#e7f0f0] text-verde-profundo" : "border-borde bg-white"}`}>
              Nivel {n}
            </button>
          ))}
        </div>
      </div>
      <label className={fila}>
        Rondas
        <input type="number" min={RONDAS.consultorio.min} max={RONDAS.consultorio.max} value={ajustes.rondas} onChange={(e) => onCambiar({ ...ajustes, rondas: Math.min(RONDAS.consultorio.max, Math.max(RONDAS.consultorio.min, Number(e.target.value) || RONDAS.consultorio.min)) })} className="w-20 rounded-lg border border-borde px-2 py-1 text-right text-[16px] tabular-nums" />
      </label>
      {(
        [
          ["trampas", yiguirro ? "Con el zanate" : "Con trampas"],
          ["subirSolo", "Subir de nivel solo (4 aciertos seguidos)"],
          ["puntos", "Mostrar puntos"],
          ["secuencias", "A veces, movimientos seguidos («Seguí la secuencia»; tres en nivel 3)"],
          ["cambioDeRegla", "A mitad del juego, la regla al revés (flexibilidad mental)"],
          ["musica", "Música de fondo"],
        ] as const
      ).filter(([k]) => !(yiguirro && (k === "subirSolo" || k === "secuencias" || k === "cambioDeRegla")) && !(semaforo && (k === "trampas" || k === "subirSolo" || k === "secuencias" || k === "cambioDeRegla"))).map(([k, t]) => (
        <label key={k} className={`${fila} cursor-pointer`}>
          {t}
          <input type="checkbox" checked={!!ajustes[k]} onChange={(e) => onCambiar({ ...ajustes, [k]: e.target.checked })} className="h-6 w-6 accent-[#3f6a70]" />
        </label>
      ))}
      <div className="grid gap-2">
        <span className="text-[15px] font-semibold">Ritmo</span>
        <div className="grid grid-cols-3 gap-2">
          {RITMOS.map((r) => (
            <button key={r} type="button" aria-pressed={(ajustes.ritmo ?? "normal") === r} onClick={() => onCambiar({ ...ajustes, ritmo: r })} className={`min-h-12 rounded-xl border-2 text-[16px] font-semibold cursor-pointer ${(ajustes.ritmo ?? "normal") === r ? "border-verde-profundo bg-[#e7f0f0] text-verde-profundo" : "border-borde bg-white"}`}>
              {RITMO_ETIQUETA[r]}
            </button>
          ))}
        </div>
      </div>
      {conPaciente && (
        <fieldset className="m-0 grid gap-2 rounded-xl border border-borde bg-white p-3">
          <legend className="px-1 text-[15px] font-semibold">Movimientos a evitar con esta persona</legend>
          <p className="m-0 text-[13px] text-tinta-suave">También valen para casa. La ruleta no los muestra.</p>
          {GRUPOS_EVITAR.map((g) => {
            const marcados = gruposDe(ajustes.evitar);
            const si = marcados.includes(g.id);
            return (
              <label key={g.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                <input type="checkbox" checked={si} onChange={(e) => onCambiar({ ...ajustes, evitar: movimientosDeGrupos(e.target.checked ? [...marcados, g.id] : marcados.filter((x) => x !== g.id)) })} className="h-5 w-5 accent-[#3f6a70]" />
                {g.etiqueta}
              </label>
            );
          })}
        </fieldset>
      )}
      {conPaciente && (
        <label className={`${fila} cursor-pointer`}>
          <span className="grid">
            Guardar los puntos del cuerpo para ajustar la detección
            <span className="text-[13px] font-normal text-tinta-suave">Solo posiciones de articulaciones, nunca video. Para revisar con el script de repetición.</span>
          </span>
          <input type="checkbox" checked={!!ajustes.grabar} onChange={(e) => onCambiar({ ...ajustes, grabar: e.target.checked })} className="h-6 w-6 shrink-0 accent-[#3f6a70]" />
        </label>
      )}
      {conPaciente && (
        <p className="m-0 text-[15px] text-tinta-suave">
          Calibración de rodillas: {calibracion ? `derecha ${calibracion.right ?? "-"}, izquierda ${calibracion.left ?? "-"}` : "todavía no hay (se hace antes de empezar)"}
          {recordAnterior > 0 ? ` · Récord: ${recordAnterior}` : ""}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onCerrar} className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold cursor-pointer">
          Cerrar
        </button>
        <button type="button" onClick={onCalibrar} className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold cursor-pointer">
          Calibrar rodillas
        </button>
        <button type="button" onClick={onEmpezar} className="min-h-14 flex-1 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer">
          Empezar
        </button>
      </div>
      <p className="m-0 text-[13px] leading-relaxed text-tinta-tenue">Equipo recomendado: laptop o tablet conectada a la TV (pantalla duplicada), webcam a la altura del pecho y la persona sentada a 2 o 3 m, de frente.</p>
    </div>
  );
}

function JuegoConsultorio({
  ajustes,
  rodillas,
  mejorAnterior,
  clara,
  camara,
  recalibrando,
  onRecalibrar,
  onFin,
}: {
  ajustes: AjustesSesion;
  rodillas: KneeLift | null;
  mejorAnterior: number;
  clara: ClaraAudio;
  camara: ReturnType<typeof useCamaraPose>;
  recalibrando: boolean;
  onRecalibrar: () => void;
  onFin: (f: FinSesion) => void;
}) {
  const juego: JuegoSimon = useMemo(
    () =>
      crearJuego(
        {
          modo: "consultorio",
          nivel: ajustes.nivel,
          rondas: ajustes.rondas,
          trampas: ajustes.trampas,
          subirSolo: ajustes.subirSolo,
          correccionDeLado: true,
          mostrarPuntos: ajustes.puntos,
          kneeLift: rodillas,
          mejorAnterior,
          ritmo: ajustes.ritmo,
          secuencias: ajustes.secuencias,
          cambioDeRegla: ajustes.cambioDeRegla,
          evitar: ajustes.evitar,
          introCorta: mejorAnterior > 0,
          variante: ajustes.variante,
        },
        crearAzar(nuevaSemilla()),
      ),
    // Se fija al empezar la sesión.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const inicio = useRef(new Date().toISOString());
  const id = useRef(typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
  // Puntos del cuerpo (si el profesional lo activó): la pose y los momentos del juego.
  const grabador = useRef(ajustes.grabar ? new GrabadorPose({ modo: "consultorio", modelo: camara.modelo, kneeLift: rodillas }) : null);
  const previo = useRef<EstadoSimon | null>(null);
  const alCuadro = (pose: Parameters<GrabadorPose["cuadro"]>[0], e: EstadoSimon, t: number) => {
    const g = grabador.current;
    if (!g) return;
    g.cuadro(pose, t);
    const a = previo.current;
    previo.current = e;
    const ronda = e.ronda + 1;
    if (e.fase === "orden" && a?.fase !== "orden" && a?.fase !== "pausaSeguimiento" && e.movimiento)
      g.evento({ tipo: "orden", ronda, nivel: e.nivel, move: e.secuencia?.[0] ?? e.movimiento, simon: e.esSimon, ...(e.secuencia ? { secuencia: e.secuencia } : {}), kneeNeutral: { ...juego.detector.kneeNeutral }, leanNeutral: juego.detector.leanNeutral }, t);
    if (e.escuchando && !a?.escuchando) g.evento({ tipo: "escuchando", ronda }, t);
    if (e.fase === "resultado" && a?.fase !== "resultado") {
      const ultimo = juego.resultados().at(-1);
      if (ultimo) g.evento({ tipo: "resultado", ronda: ultimo.round, outcome: ultimo.outcome, did: ultimo.did }, t);
    }
  };
  const { estado, medidas, seguimientoValido } = useBucleSimon({ juego, poseRef: camara.poseRef, clara, activo: true, musica: !!ajustes.musica, alCuadro });
  const enviado = useRef(false);
  const [depurar] = useState(() => new URLSearchParams(window.location.search).get("depurar") === "pose");
  const [bitacora, setBitacora] = useState<FilaBitacora[]>([]);

  // La calibración nueva (Recalibrar) entra al juego sin cortar la sesión.
  useEffect(() => {
    juego.detector.knees = rodillas;
  }, [rodillas, juego]);
  // Mientras se recalibra, el juego queda en pausa.
  const pausadoPorCalibrar = useRef(false);
  useEffect(() => {
    const pausado = juego.estadisticas().pausado;
    if (recalibrando && !pausado) {
      juego.pausar(ahoraSeg());
      pausadoPorCalibrar.current = true;
    } else if (!recalibrando && pausadoPorCalibrar.current) {
      juego.pausar(ahoraSeg());
      pausadoPorCalibrar.current = false;
    }
  }, [recalibrando, juego]);

  useEffect(() => {
    if (!depurar) return;
    const r = juego.resultados();
    if (r.length !== bitacora.length) setBitacora((b) => r.map((x, i) => ({ ronda: x.round, nivel: x.level, simon: x.simon, move: x.move, outcome: x.outcome, did: x.did, reaction: x.reaction, observado: b[i]?.observado })));
  }, [estado, depurar, juego, bitacora.length]);

  async function cerrarSesion() {
    if (enviado.current) return;
    enviado.current = true;
    clara.detener();
    const s = juego.estadisticas();
    const grabacion = grabador.current ? await grabador.current.archivo().catch(() => undefined) : undefined;
    onFin({
      grabacion,
      id: id.current,
      inicio: inicio.current,
      fin: new Date().toISOString(),
      rondas: juego.resultados(),
      puntos: ajustes.puntos ? s.puntos : null,
      nivelFinal: juego.estado().nivel,
      seguimiento: { valido: seguimientoValido(), pausas: medidas.current.pausas },
      telemetria: { modelo: camara.modelo, fpsMedio: camara.fpsMedio, pausasSeguimiento: medidas.current.pausas, plataforma, dispositivo: tipoDispositivo(), ...(depurar ? { observado: bitacora.filter((b) => b.observado).map((b) => ({ ronda: b.ronda, observado: b.observado })) } : {}) },
    });
  }

  // La sesión se guarda sola: a los 6 s del cierre pasa al resumen aunque nadie toque nada.
  const terminado = estado?.fase === "terminado";
  useEffect(() => {
    if (!terminado) return;
    const t = window.setTimeout(() => void cerrarSesion(), 6000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminado]);

  if (!estado) return null;
  return (
    <EscenarioSimon
      e={estado}
      modo="consultorio"
      videoRef={camara.videoRef}
      poseRef={camara.poseVistaRef}
      onParar={() => {
        juego.terminar(ahoraSeg());
        void cerrarSesion();
      }}
      onPasar={() => juego.pasar(ahoraSeg())}
      cierre={
        <div className="grid w-full max-w-md justify-items-center gap-3 rounded-[28px] bg-fondo-papel p-6 text-center text-tinta shadow-elevada">
          {estado.nuevoRecord && <p className="m-0 rounded-full bg-mostaza-vital px-4 py-1.5 text-[18px] font-extrabold">¡Nuevo récord!</p>}
          <p className="m-0 font-serif text-[34px] leading-tight text-verde-profundo">¡Terminamos!</p>
          {estado.marcador && <p className="m-0 text-[40px] font-extrabold tabular-nums">{estado.marcador.puntos} puntos</p>}
          <p className="m-0 text-[17px] text-tinta-suave">{textoFrase(estado.fraseFinal ?? "end-great")}</p>
          <button type="button" onClick={() => void cerrarSesion()} className="min-h-14 w-full rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer">
            Ver el resumen
          </button>
        </div>
      }
      panel={
        <PanelTerapeuta
          juego={juego}
          e={estado}
          onOmitir={() => juego.pasar(ahoraSeg())}
          onPausa={() => juego.pausar(ahoraSeg())}
          onRecalibrar={onRecalibrar}
          onTerminar={() => {
            juego.terminar(ahoraSeg());
          }}
        />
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
            datos={{
              fase: estado.fase,
              movimiento: estado.movimiento ?? "-",
              detect: estado.movimiento && camara.poseRef.current ? estado.ruleta.filter((m) => juego.detector.detect(m, camara.poseRef.current!)).join(", ") || "-" : "-",
              diagnose: estado.movimiento && camara.poseRef.current ? (juego.detector.diagnose(estado.movimiento, camara.poseRef.current)?.key ?? "-") : "-",
              sostener: estado.progresoSostener.toFixed(2),
              reloj: estado.tiempoRestante === null ? "-" : estado.tiempoRestante.toFixed(2),
            }}
            bitacora={bitacora}
            onObservado={(ronda, texto) => setBitacora((b) => b.map((x) => (x.ronda === ronda ? { ...x, observado: texto } : x)))}
          />
        ) : null
      }
    />
  );
}

function CierreConsultorio({
  fin,
  conPaciente,
  onGuardar,
  onCerrar,
}: {
  fin: { rondas: SimonRoundInfo[]; puntos: number | null; seguimiento: { valido: number | null; pausas: number } };
  conPaciente: boolean;
  onGuardar: (apta: AptaParaCasa | null, nota: string | null) => Promise<"guardada" | "pendiente">;
  onCerrar: () => void;
}) {
  const [apta, setApta] = useState<AptaParaCasa | null>(null);
  const [nota, setNota] = useState("");
  const [estado, setEstado] = useState<"" | "guardando" | "guardada" | "pendiente" | "error">("");
  return (
    <div className="grid w-full max-w-3xl gap-5 rounded-[26px] bg-white p-5 sm:p-7 text-tinta shadow-elevada">
      <div>
        <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.16em] text-tinta-tenue">Resumen de la sesión</p>
        <h2 className="m-0 font-serif text-[28px] font-normal leading-tight">Simón dice</h2>
      </div>
      <ResumenSimon rondas={fin.rondas} seguimiento={fin.seguimiento} puntos={fin.puntos} />
      {conPaciente ? (
        <div className="grid gap-3 border-t border-borde-suave pt-4">
          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="mb-1 p-0 text-[16px] font-semibold">¿Apta para repetir en casa?</legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["si", "Sí"],
                  ["todavia_no", "Todavía no"],
                  ["no", "No"],
                ] as const
              ).map(([v, t]) => (
                <button key={v} type="button" aria-pressed={apta === v} onClick={() => setApta(v)} className={`min-h-12 rounded-xl border-2 text-[16px] font-semibold cursor-pointer ${apta === v ? "border-verde-profundo bg-[#e7f0f0] text-verde-profundo" : "border-borde bg-white"}`}>
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-1 text-[15px] font-semibold">
            Nota del profesional (opcional)
            <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={3} className="rounded-xl border-[1.5px] border-borde-campo bg-campo px-3 py-2 text-[16px] font-normal" />
          </label>
          {estado === "pendiente" && <p className="m-0 rounded-xl bg-mostaza-vital/60 px-3 py-2 text-[15px] font-semibold">Pendiente de guardar: no hay conexión. Se guarda sola cuando vuelva.</p>}
          {estado === "error" && <p className="m-0 text-[15px] text-alerta-texto">No pudimos guardar la sesión.</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={estado === "guardando"}
              onClick={async () => {
                setEstado("guardando");
                try {
                  const r = await onGuardar(apta, nota.trim() || null);
                  setEstado(r);
                  if (r === "guardada") onCerrar();
                } catch {
                  setEstado("error");
                }
              }}
              className="min-h-14 flex-1 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {estado === "guardando" ? "Guardando…" : "Guardar y volver a la ficha"}
            </button>
          </div>
          <p className="m-0 text-[13px] text-tinta-tenue">La sesión ya quedó guardada al terminar; esto agrega la nota y la indicación para casa.</p>
        </div>
      ) : (
        <button type="button" onClick={onCerrar} className="min-h-14 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer">
          Cerrar
        </button>
      )}
    </div>
  );
}
