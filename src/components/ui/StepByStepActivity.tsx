import { useState, type ReactNode } from "react";
import { avisoBreve } from "../../lib/avisoBreve";
import { esMovimiento } from "../../lib/movimiento/simon/def";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { tableroDe } from "../../lib/useVolver";
import { useParaMi } from "../../lib/useParaMi";
import { usePlanActual, useMarkRegistro, useGuardarProgreso } from "../../lib/usePlan";
import { ErrorDeCarga } from "./ErrorDeCarga";
import { guionDe } from "../../lib/sesiones";
import { guionDeJuego } from "../../lib/sesiones/juego";
import { datosDeTarea } from "../../lib/sesiones/datos";
import { SesionGuiada } from "../sesion/SesionGuiada";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";
import { guardarRecuerdo, useInvalidarRecuerdos } from "../../lib/recuerdos";
import { guiaDeTarea } from "../../lib/pasoAPaso";
import { nivelCognitivoLabel, resourceUrl, type NivelCognitivo } from "../../lib/mediaResources";
import { moduloLabelFamilia } from "../../lib/modulos";
import { esInteractivo } from "../../lib/clasificarNumeros";
import { antesDeEmpezar, cuandoParar } from "../../lib/bloquesGerontogimnasia";
import { Button } from "./Button";
import { BigActionButton } from "./BigActionButton";
import { WarningIcon } from "./Icons";
import { MaterialDeApoyo } from "./ResourceDetailView";
import { IconoActividad } from "../actividad/IconoActividad";
import { RegistroJuegoContexto } from "../../lib/actividades/registroJuego";
import type { PlanTask } from "../../lib/mockData";
import { PistaSubtitulos, conSubtitulos } from "./PistaSubtitulos";
import { Atras } from "./Atras";

// Modo paso a paso: una cosa por pantalla, a pantalla completa (se llega
// desde "Empezar" en Hoy, desde la actividad o desde el recordatorio de
// WhatsApp). Orden: preparación (qué se necesita y los avisos de seguridad;
// en gerontogimnasia, «Cuándo parar» primero) → video si hay → una consigna
// por pantalla, con la ayuda de su etapa a mano → cierre → recién ahí
// «¿Cómo le fue?». Sin el marco de la app alrededor (App.tsx + AppHeader.tsx).

type Fase = { tipo: "preparacion" } | { tipo: "video" } | { tipo: "paso"; i: number } | { tipo: "juego" } | { tipo: "cierre" };
const ETAPAS: NivelCognitivo[] = ["preventivo", "dcl", "leve", "moderada", "avanzada"];

const AYUDAS = ["Recordarle los pasos", "Ayuda para empezar", "Acompañarle de cerca", "La hicimos más corta"];
const AYUDAS_PROPIA = ["Me recordaron los pasos", "Ayuda para empezar", "Me acompañaron", "La hice más corta"];

export function StepByStepActivity({
  taskId,
  backTo,
  size = "compact",
  tarea,
}: {
  taskId: string | undefined;
  backTo: string;
  size?: "compact" | "large";
  // Una actividad suelta (sugerida, fuera del plan): se hace sin registrar.
  tarea?: PlanTask | null;
}) {
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const desdeTablero = !!(state as { desdeTablero?: boolean } | null)?.desdeTablero;
  // Al terminar de registrar, a la lista (backTo).
  // La X vuelve siempre a la pantalla desde la que se abrió la actividad
  // (su tablero o la tarjeta de Hoy: esas entradas marcan `desdeTablero`).
  // Si se llegó directo (un aviso, WhatsApp), va al tablero de la actividad.
  const volver = () => {
    if (desdeTablero && ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0) navigate(-1);
    else navigate(tableroDe(pathname, backTo), { replace: true });
  };
  const { days, estado: estadoPlan, reintentar, paciente: myPatient } = usePlanActual();
  const { data: perfil } = usePerfilRecursos();
  const markRegistro = useMarkRegistro(myPatient?.id);
  const guardarProgreso = useGuardarProgreso(myPatient?.id);
  const invalidarRecuerdos = useInvalidarRecuerdos(myPatient?.id);

  const task = tarea !== undefined ? tarea : (days?.flatMap((d) => d.tasks).find((t) => t.id === taskId) ?? null);

  const large = size === "large";
  const paraMi = useParaMi();
  const [faseIdx, setFaseIdx] = useState(0);
  const [screen, setScreen] = useState<"guia" | "registro" | "helpPrompt">("guia");
  const [helpText, setHelpText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // «practica»: se hizo sin registrar (desde la pantalla de la actividad).
  const [saved, setSaved] = useState<"done" | "partial" | "no" | "practica" | null>(null);
  const [ayudas, setAyudas] = useState<string[]>([]);
  // Cómo se empezó: normal, cambiando un registro anterior o sin registrar.
  const [params] = useSearchParams();
  const modo = params.get("modo");

  const shell = (children: ReactNode, progreso?: number) => (
    <div className="min-h-screen flex flex-col bg-fondo-papel px-5 py-6 sm:px-8">
      <div className="flex items-center gap-4 max-w-xl w-full mx-auto mb-2">
        {progreso !== undefined ? (
          <div className="flex-1 h-1.5 rounded-full bg-borde-suave overflow-hidden" role="progressbar" aria-label="Avance de la actividad" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progreso * 100)}>
            <div className="h-full rounded-full bg-verde-serenidad transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.max(4, progreso * 100)}%` }} />
          </div>
        ) : (
          <span className="flex-1" />
        )}
        <button
          type="button"
          onClick={volver}
          aria-label="Salir de la actividad"
          className="w-11 h-11 inline-flex items-center justify-center rounded-full text-tinta-tenue hover:bg-campo cursor-pointer border-none bg-transparent"
        >
          <svg width="20" height="20" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path d="M3.5 3.5l11 11M14.5 3.5l-11 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <div className="flex-1 flex flex-col justify-center max-w-xl w-full mx-auto py-4">{children}</div>
    </div>
  );

  // «No encontramos esa actividad» solo cuando el plan ya llegó y no está.
  if (tarea === undefined && estadoPlan === "cargando") return shell(<div />);
  if (tarea === undefined && estadoPlan === "error") return shell(<ErrorDeCarga large={large} onReintentar={reintentar} onVolver={volver} />);

  if (!task) {
    return shell(
      <div>
        <p className={`m-0 ${large ? "text-2xl" : "text-lg"} text-tinta-suave`}>No encontramos esa actividad.</p>
        <div className="flex flex-wrap gap-3 mt-6">
          <Button variant="principal" onClick={reintentar}>
            Reintentar
          </Button>
          <Button variant="secondary" onClick={volver}>
            <Atras />
          </Button>
        </div>
      </div>,
    );
  }

  // Se registra si se empezó la actividad del día o si se eligió cambiar el
  // registro anterior; si no, se hace para practicar.
  const diaDeTarea = days?.find((d) => d.tasks.some((x) => x.id === task.id));
  const registra = !tarea && (modo === "sobrescribir" || (modo !== "sin-registro" && !!diaDeTarea?.isToday && (task.estado === "pendiente" || task.estado === "futuro")));

  // Con guion propio: la sesión guiada; la última pantalla registra. Los
  // juegos en pantalla, también: con un guion de juego (portada, juego, cierre).
  const esJuegoEnPantalla = esInteractivo(task.extras) && task.extras?.modo === "interactiva";
  const guion = guionDe(task.codigo) ?? (esJuegoEnPantalla ? guionDeJuego(task) : null);
  if (guion && screen === "guia" && !saved) {
    // Una actividad suelta no tiene fila en el plan donde guardar lo armado.
    const guardar = (p: Parameters<typeof guardarProgreso>[1]) => (tarea ? Promise.resolve() : guardarProgreso(task.id, p).catch(() => {}));
    return (
      <SesionGuiada
        guion={guion}
        datos={{ ...datosDeTarea(task), nutricion: perfil?.nutricion ?? null, nombre: myPatient?.nombre ?? null }}
        etapas={perfil?.etapas ?? []}
        onRecuerdo={
          myPatient?.id
            ? async (r) => {
                await guardarRecuerdo({ patientId: myPatient.id, planTaskId: tarea ? null : task.id, codigo: task.codigo ?? null, titulo: task.titulo, ...r });
                await invalidarRecuerdos();
              }
            : undefined
        }
        // El tablero ya presentó la actividad: directo a Alistarse. Quien
        // llega por un aviso ve antes la portada, con el cuidado.
        inicio={desdeTablero ? 0 : -1}
        size={size}
        participante={large}
        singular={paraMi}
        progreso={task.progreso}
        onProgreso={guardar}
        guardaProgreso={!tarea}
        onSalir={volver}
        registro={registra}
        onTerminar={async (p, reg) => {
          guardar(p);
          // «¿Cómo le resultó?» del juego (sirve para sugerir el nivel).
          const d = p.respuestas?._dificultad;
          const dificultad = d === "facil" || d === "justo" || d === "dificil" ? d : null;
          if (reg) await markRegistro(task.id, reg.v, reg.comentario, dificultad, reg.ayuda, reg.esfuerzo);
          // El cierre de la sesión ya festejó: se vuelve directo a la lista
          // con un aviso breve, sin otra pantalla. Solo el participante que
          // no pudo hacerla ve el final con «Necesito ayuda».
          if (!(large && reg?.v === "no")) {
            avisoBreve(!reg ? "Listo. ¡Gracias por hacerla!" : reg.v === "no" ? "Quedó registrado. Gracias por contarlo." : "Quedó registrada. ¡Bien hecho!");
            navigate(backTo, { replace: true });
            return;
          }
          setSaved(reg ? reg.v : "practica");
          setScreen("registro");
        }}
        rutaEmergencia={large ? undefined : "/app/emergencia"}
      />
    );
  }

  const guia = guiaDeTarea(task);
  const esGer = task.modulo === "gerontogimnasia";
  const esIntroGer = esGer && task.codigo === "GER-010";
  const videoUrl = task.mediaKind === "video" ? resourceUrl({ storage_path: task.storagePath ?? null, external_url: task.externalUrl ?? null }) : null;
  const posterUrl = task.posterPath ? (resourceUrl({ storage_path: task.posterPath, external_url: null }) ?? undefined) : undefined;
  const dosis = task.indicacionIndividual || task.dosis;
  const avisos = [task.precaucion, task.tenEnCuenta].filter((x): x is string => !!x);
  const hayPreparacion = !!(guia.prepara || avisos.length || dosis || (esGer && !esIntroGer));

  // Ayuda a mano en cada paso: la general y la adaptación de su etapa.
  const etapas = perfil?.etapas ?? [];
  const adaptaciones = task.adaptacionPorEtapa
    ? ETAPAS.filter((e) => task.adaptacionPorEtapa![e] && (!etapas.length || etapas.includes(e)))
    : [];
  const hayAyuda = !!(task.ayuda || task.adaptacion || adaptaciones.length);

  // Simón dice con cámara: directo al juego (su contenedor trae seguridad,
  // preparación, cierre y registro); los pasos de texto no hacen falta.
  const conCamara = esMovimiento(task.extras);
  const esJuego = esInteractivo(task.extras) || conCamara;
  const fases: Fase[] = conCamara ? [{ tipo: "juego" }] : [
    ...(hayPreparacion ? [{ tipo: "preparacion" } as const] : []),
    ...(videoUrl ? [{ tipo: "video" } as const] : []),
    ...guia.pasos.map((_, i) => ({ tipo: "paso", i }) as const),
    // Juego interactivo (p. ej. clasificar números): una fase propia, antes
    // del cierre y del registro.
    ...(esJuego ? [{ tipo: "juego" } as const] : []),
    ...(task.paraCerrar ? [{ tipo: "cierre" } as const] : []),
  ];
  const totalPasos = guia.pasos.length;

  async function save(v: "done" | "partial" | "no", comentario?: string) {
    setSaving(true);
    setError("");
    try {
      await markRegistro(task!.id, v, comentario);
      setSaved(v);
    } catch {
      setSaving(false);
      setError("No pudimos guardar el registro. Probá de nuevo.");
    }
  }

  // «En parte»: qué ayuda hizo falta, opcional (con un toque o escrito).
  function confirmHelp() {
    save("partial", [...ayudas, helpText.trim()].filter(Boolean).join(". ") || undefined);
  }

  const titleClass = large ? "font-serif font-normal text-[30px] leading-tight m-0 mb-5" : "font-serif font-normal text-2xl sm:text-[28px] leading-tight m-0 mb-4";
  const bodyClass = large ? "text-[22px] leading-relaxed text-tinta" : "text-[19px] leading-relaxed text-tinta";
  const smallClass = large ? "text-[18px] leading-relaxed" : "text-base leading-relaxed";
  const eyebrow = `m-0 mb-2 tracking-[0.14em] uppercase text-tinta-suave ${large ? "text-[16px]" : "text-[14px]"}`;
  const bigSize = large ? "lg" : "md";

  const siguiente = () => {
    if (faseIdx < fases.length - 1) return setFaseIdx((i) => i + 1);
    if (!registra) setSaved("practica");
    setScreen("registro");
  };
  // «suave»: cuando la pantalla ya tiene su propia acción principal (el
  // «Empezar» del juego de movimiento), el avance queda en segundo plano.
  const navegacion = (etiqueta: string, tono: "principal" | "suave" = "principal") => (
    <div className="flex gap-3 mt-8">
      {faseIdx > 0 && (
        <Button variant="secondary" onClick={() => setFaseIdx((i) => i - 1)}>
          Anterior
        </Button>
      )}
      <Button variant={tono === "suave" ? "secondary" : "principal"} fullWidth onClick={siguiente}>
        {etiqueta}
      </Button>
    </div>
  );

  if (screen === "guia" && fases.length > 0) {
    const fase = fases[Math.min(faseIdx, fases.length - 1)];
    const progreso = (faseIdx + 1) / (fases.length + 1);
    const ultimaAntesDeRegistrar = faseIdx === fases.length - 1;

    // 1. Preparación: qué se necesita y los avisos, antes de empezar.
    if (fase.tipo === "preparacion") {
      return shell(
        <div>
          <p className={eyebrow}>
            Antes de empezar{task.modulo ? ` · ${moduloLabelFamilia[task.modulo]}` : ""}
            {task.duracion ? ` · ${task.duracion}` : ""}
          </p>
          <h1 className={titleClass}>{task.titulo}</h1>
          <div className="grid gap-3.5">
            {esGer && !esIntroGer && (
              <div className={`rounded-2xl px-5 py-4 bg-aviso border border-mostaza-vital text-tinta ${smallClass}`}>
                <p className="m-0 mb-1 font-bold flex items-center gap-2">
                  <WarningIcon className="shrink-0" /> Cuándo parar
                </p>
                <p className="m-0">{cuandoParar}</p>
              </div>
            )}
            {guia.prepara && (
              <div className={`rounded-2xl px-5 py-4 bg-white border border-borde ${smallClass} text-tinta-suave`}>
                <p className="m-0 mb-1 font-bold text-tinta">Qué vas a necesitar</p>
                <p className="m-0">{guia.prepara}</p>
              </div>
            )}
            {esGer && !esIntroGer && <p className={`m-0 text-tinta-suave ${smallClass}`}>{antesDeEmpezar}</p>}
            {avisos.map((a) => (
              <div key={a} className={`flex items-start gap-2.5 rounded-2xl px-5 py-4 bg-aviso text-semaforo-amarillo-texto ${smallClass}`}>
                <WarningIcon className="mt-1 shrink-0" /> {a}
              </div>
            ))}
            {dosis && (
              <p className={`m-0 text-tinta-suave ${smallClass}`}>
                <strong className="text-tinta">{task.indicacionIndividual ? "Dosis indicada por el equipo:" : "Dosis propuesta del terapeuta:"}</strong> {dosis}
              </p>
            )}
          </div>
          <div className="mt-8">
            <BigActionButton size={bigSize} onClick={siguiente}>
              {avisos.length || esGer ? "Entendido, empezar" : "Empezar"}
            </BigActionButton>
          </div>
        </div>,
        progreso,
      );
    }

    // 2. Video, en su propia pantalla.
    if (fase.tipo === "video" && videoUrl) {
      return shell(
        <div>
          <p className={eyebrow}>Mirá cómo se hace</p>
          <h1 className={titleClass}>{task.titulo}</h1>
          {guia.notas.length > 0 && <p className={`m-0 mb-4 text-tinta-suave ${smallClass}`}>{guia.notas.join(" ")}</p>}
          <video controls playsInline preload="metadata" poster={posterUrl} src={videoUrl} {...conSubtitulos(videoUrl)} className="w-full rounded-2xl bg-tinta object-contain" style={{ maxHeight: "60vh" }}>
            <PistaSubtitulos video={videoUrl} />
          </video>
          {navegacion(totalPasos > 0 ? "Ir a las consignas" : "Siguiente")}
        </div>,
        progreso,
      );
    }

    // 3. Una consigna por pantalla.
    if (fase.tipo === "paso") {
      const paso = guia.pasos[fase.i];
      return shell(
        <div>
          <p className={eyebrow}>
            Paso {fase.i + 1} de {totalPasos}
          </p>
          <h1 className={`${titleClass} text-tinta-suave`}>{task.titulo}</h1>
          <p className={`${bodyClass} m-0`}>{paso.texto}</p>
          {paso.lista && (
            <ul className={`mt-3 mb-0 pl-6 grid gap-2 ${bodyClass}`}>
              {paso.lista.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          )}
          {task.extras && !esJuego && (
            <div className="mt-6">
              <MaterialDeApoyo extras={task.extras} large={large} />
            </div>
          )}
          {hayAyuda && (
            <details className="mt-6 rounded-2xl border border-borde bg-white px-4 py-3">
              <summary className={`cursor-pointer font-semibold text-verde-profundo ${smallClass}`}>¿Necesita ayuda?</summary>
              <div className={`grid gap-2 mt-2.5 text-tinta-suave ${smallClass}`}>
                {task.ayuda && <p className="m-0">{task.ayuda}</p>}
                {task.adaptacion && <p className="m-0 whitespace-pre-line">{task.adaptacion}</p>}
                {adaptaciones.map((e) => (
                  <p key={e} className="m-0">
                    {(adaptaciones.length > 1 || !etapas.length) && <strong className="text-tinta">{nivelCognitivoLabel[e]}: </strong>}
                    {task.adaptacionPorEtapa![e]}
                  </p>
                ))}
              </div>
            </details>
          )}
          {navegacion(ultimaAntesDeRegistrar ? "Terminamos, registrar" : "Siguiente")}
        </div>,
        progreso,
      );
    }

    // 4. Cierre.
    if (fase.tipo === "juego" && task.extras) {
      return shell(
        <div>
          {/* El cierre del juego pregunta cómo le resultó y lo registra. */}
          <RegistroJuegoContexto.Provider
            value={
              registra
                ? {
                    guardar: async (v, dificultad, comentario) => {
                      await markRegistro(task.id, v, comentario, dificultad);
                      setSaved(v);
                      setScreen("registro");
                    },
                    // Solo técnica (cámara, preparación, seguimiento): nunca desempeño.
                    guardarTelemetria: async (t) => {
                      if (tarea) return;
                      const previo = (task.progreso ?? {}) as Record<string, unknown>;
                      const uso = (previo.uso ?? {}) as Record<string, unknown>;
                      await guardarProgreso(task.id, { ...previo, uso: { ...uso, ...t } } as unknown as Parameters<typeof guardarProgreso>[1]);
                    },
                  }
                : null
            }
          >
            <MaterialDeApoyo extras={task.extras} large={large} />
          </RegistroJuegoContexto.Provider>
          {!(conCamara && registra) && navegacion(fases[faseIdx + 1] ? "Siguiente" : registra ? "Registrar cómo les fue" : "Terminar", task.extras.modo === "movimiento" ? "suave" : "principal")}
        </div>,
        progreso,
      );
    }

    if (fase.tipo === "cierre") {
      return shell(
        <div className="text-center">
          <p className={eyebrow}>¡Listo!</p>
          <p className={`m-0 font-serif italic text-verde-profundo leading-snug ${large ? "text-[32px]" : "text-[26px]"}`}>{task.paraCerrar}</p>
          <div className="text-left">{navegacion("Registrar cómo les fue")}</div>
        </div>,
        progreso,
      );
    }
  }

  // Registro: siempre al final.
  if (screen === "helpPrompt") {
    return shell(
      <div>
        <h1 className={titleClass}>{large ? "¿Qué ayuda necesitaste?" : "¿Qué ayuda necesitó?"}</h1>
        <p className={`m-0 -mt-2 mb-4 text-tinta-tenue ${smallClass}`}>Opcional. Podés guardar sin elegir nada.</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {(large ? AYUDAS_PROPIA : AYUDAS).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={ayudas.includes(r)}
              onClick={() => setAyudas((xs) => (xs.includes(r) ? xs.filter((x) => x !== r) : [...xs, r]))}
              className={`min-h-11 px-4 rounded-full border-[1.5px] font-semibold cursor-pointer ${large ? "text-[17px]" : "text-base"} ${ayudas.includes(r) ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta-suave"}`}
            >
              {r}
            </button>
          ))}
        </div>
        <textarea aria-label="Algo más que quieras contar (opcional)"
          value={helpText}
          onChange={(e) => setHelpText(e.target.value)}
          rows={2}
          placeholder="Si querés, contá algo más."
          className={`w-full rounded-xl border-[1.5px] border-borde-campo bg-campo px-4 py-3 font-sans leading-relaxed text-tinta resize-y mb-5 ${large ? "text-[19px]" : "text-[16px]"}`}
        />
        {error && <p className="m-0 mb-4 text-base text-alerta-texto">{error}</p>}
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setScreen("registro")} disabled={saving}>
            Cancelar
          </Button>
          <Button variant="principal" onClick={confirmHelp} disabled={saving}>
            {saving ? "Guardando…" : "Guardar"}
          </Button>
        </div>
      </div>,
      1,
    );
  }

  if (saved) {
    // La pantalla final: una tarjeta de cierre con la imagen de la
    // actividad, un sello de hecho y, en la práctica, la aclaración de que
    // no se registró. Sin puntajes.
    const fin = {
      done: { ceja: "Actividad registrada", titulo: "¡Listo!", texto: "Quedó registrado. Mañana hay otra." },
      partial: { ceja: "Actividad registrada", titulo: "¡Bien hecho!", texto: "Quedó registrado. No pasa nada: cada actividad es distinta." },
      no: { ceja: "Actividad registrada", titulo: "Gracias por contarlo", texto: "Quedó registrado, sin penalizar. Mañana hay otra." },
      practica: { ceja: "Práctica terminada", titulo: "¡Listo!", texto: large ? "Lo hiciste para practicar." : "La hicieron para practicar." },
    }[saved];
    return shell(
      <div className="grid gap-5">
        <section
          role="status"
          className="relative overflow-hidden rounded-[32px] border border-borde bg-white px-6 pt-9 pb-7 sm:px-10 text-center shadow-[0_24px_50px_-36px_rgba(31,51,56,0.6)]"
        >
          {/* Fondo: dos gotas de la marca, suaves */}
          <span aria-hidden="true" className="absolute -top-16 -left-14 w-48 h-48 rounded-full bg-verde-tenue" />
          <span aria-hidden="true" className="absolute -top-10 -right-16 w-40 h-40 rounded-full bg-mostaza-vital/30" />

          <div className="relative mx-auto w-fit motion-safe:animate-[pueblo-aparece_480ms_ease-out_both]">
            <span className="block rounded-[30px] overflow-hidden ring-[6px] ring-white">
              <IconoActividad modulo={task.modulo} juego={task.extras?.modo === "interactiva"} lado={large ? 128 : 112} />
            </span>
            {/* Sello de hecho */}
            <span
              aria-hidden="true"
              className="absolute -right-3 -bottom-3 w-12 h-12 rounded-full bg-verde-profundo text-white flex items-center justify-center ring-4 ring-white motion-safe:animate-[pueblo-asentar_420ms_ease-out_300ms_both]"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>

          <p className={`relative m-0 mt-7 tracking-[0.14em] uppercase font-semibold text-tinta-suave ${large ? "text-[16px]" : "text-[14px]"}`}>{fin.ceja}</p>
          <h1 className={`relative m-0 mt-1.5 font-serif font-normal leading-tight text-tinta ${large ? "text-[40px]" : "text-[34px] sm:text-[38px]"}`}>{fin.titulo}</h1>
          <p className={`relative m-0 mt-2 mx-auto max-w-sm font-semibold leading-snug text-verde-profundo [text-wrap:balance] ${large ? "text-[21px]" : "text-[18px]"}`}>«{task.titulo}»</p>
          <p className={`relative m-0 mt-3 mx-auto max-w-sm leading-relaxed text-tinta [text-wrap:balance] ${large ? "text-[21px]" : "text-[18px]"}`}>{fin.texto}</p>

          {/* Que no se registra se dijo al empezar, no se repite al final. */}
        </section>

        <div className="grid gap-3">
          <Button variant="principal" fullWidth onClick={() => navigate(backTo, { replace: true })}>
            Volver
          </Button>
          {large && saved === "no" && (
            <BigActionButton variant="caution" size="md" onClick={() => navigate("/app/participante/ayuda", { state: { draft: `No pude hacer "${task.titulo}".` } })}>
              Necesito ayuda
            </BigActionButton>
          )}
        </div>
      </div>,
      1,
    );
  }

  return shell(
    <div>
      <h1 className={titleClass}>¿Cómo le fue con "{task.titulo}"?</h1>
      {error && <p className="m-0 mb-4 text-base text-alerta-texto">{error}</p>}
      <div className="grid gap-3">
        <BigActionButton variant="primary" size={bigSize} disabled={saving} onClick={() => save("done")}>
          Sí
        </BigActionButton>
        <BigActionButton variant="soft" size={bigSize} disabled={saving} onClick={() => setScreen("helpPrompt")}>
          En parte
        </BigActionButton>
        <BigActionButton variant="secondary" size={bigSize} disabled={saving} onClick={() => save("no")}>
          No
        </BigActionButton>
      </div>
      {fases.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setScreen("guia");
            setFaseIdx(fases.length - 1);
          }}
          className="mt-5 border-none bg-transparent p-0 min-h-11 inline-flex items-center font-sans text-base text-verde-profundo underline decoration-dotted cursor-pointer"
        >
          Volver a los pasos
        </button>
      )}
    </div>,
    1,
  );
}
