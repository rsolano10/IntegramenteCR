import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Modal } from "../ui/Modal";
import { Icono } from "../sesion/Icono";
import { MisionSemana } from "../sesion/ResumenSesion";
import { IconoActividad } from "./IconoActividad";
import { CHIP_ESTADO, ETIQUETA_ESTADO } from "../../lib/estadoActividad";
import { moduloTheme } from "../../lib/modulos";
import { tieneVideo, tipoDe, tipoFamilia } from "../../lib/mediaResources";
import { aTenerAMano, conNombre, escenasVisibles, guionDe, mapaDe, sinRegistro, type PasoResumen, type Progreso } from "../../lib/sesiones";
import { guionDeJuego } from "../../lib/sesiones/juego";
import { esInteractivo } from "../../lib/clasificarNumeros";
import { MapaPartes } from "../sesion/Partes";
import { guionEnSingular } from "../../lib/sesiones/singular";
import { cuidadoAplica } from "../../lib/sesiones/cuidados";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";
import { useMyPatient } from "../../lib/useMyPatient";
import { useFaltaTema } from "../../lib/usePreguntasCortas";
import { useParaMi } from "../../lib/useParaMi";
import { metaDeActividad } from "../../lib/metas";
import { cuidadoHuesos } from "../../lib/musculoesqueletico";
import { consejosSentidos, sentidosDe } from "../../lib/sentidos";
import type { PlanDay, PlanTask } from "../../lib/mockData";
import { cuandoEsElDia, diaConFecha } from "../../lib/planWeek";

// La pantalla de una actividad antes de empezar: responde solo qué es,
// cuánto dura y cómo va a ser (las tres partes), más el mensaje del equipo y
// un cuidado clave, y «Empezar», que entra directo a Alistarse, sin otra
// portada. La ciencia se cuenta al final de la sesión, como premio.
// Registrar se hace solo dentro de la actividad.
// Una actividad ya registrada se puede repetir: se elige si el nuevo
// registro reemplaza al anterior o si se hace sin registrar.

export type ModoInicio = "normal" | "sobrescribir" | "sin-registro";


export function PanelActividad({
  task,
  dia,
  rutaPasos,
  publishAt,
  large = false,
  onGuardarProgreso,
  practica = false,
  demo,
}: {
  task: PlanTask;
  dia: PlanDay;
  rutaPasos: string;
  // Inicio del plan, para saber la fecha real de cada día.
  publishAt: string | null;
  large?: boolean;
  onGuardarProgreso?: (p: Progreso) => Promise<void>;
  // Una actividad sugerida, fuera del plan: se hace para practicar, sin registro.
  practica?: boolean;
  // El ejemplo del home: «Empezar» abre la sesión ahí mismo, con su nota.
  demo?: { onEmpezar: () => void; nota: string };
}) {
  const navigate = useNavigate();
  const [preguntando, setPreguntando] = useState(false);
  const [verPasos, setVerPasos] = useState(false);
  const { data: perfil } = usePerfilRecursos();
  // Una sola persona (participante o cuenta «para mí»): «podés», no «pueden».
  const paraMi = useParaMi();
  const deVos = large || paraMi;
  // Cómo está la casa se pregunta acá, donde importa: al moverse por ella.
  const { data: persona } = useMyPatient();
  const faltaCasa = useFaltaTema(demo ? null : persona, "casa");
  const preguntarCasa = faltaCasa && !large && (task.modulo === "vida_diaria" || task.modulo === "movimiento" || task.modulo === "gerontogimnasia");
  const pueden = deVos ? "podés" : "pueden";
  const Pueden = deVos ? "Podés" : "Pueden";
  // La familia en celular tiene el menú inferior fijo; el botón va encima.
  const conMenuInferior = !demo && !large && typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;
  const guionOriginal = guionDe(task.codigo);
  // La misma voz que la sesión: a una sola persona se le habla de vos.
  const guion = guionOriginal && deVos ? guionEnSingular(guionOriginal) : guionOriginal;
  const tema = task.modulo ? moduloTheme[task.modulo] : moduloTheme.bienvenida;
  const hecha = ETIQUETA_ESTADO[task.estado] ?? null;
  const hoyPendiente = !!dia.isToday && (task.estado === "pendiente" || task.estado === "futuro");
  const cuando = cuandoEsElDia(dia.dia, publishAt);
  // Las tres partes, las mismas que cuenta la sesión: al tocar «Empezar» se
  // entra directo a Alistarse. Los juegos del pueblo tienen el mismo mapa.
  const guionSesion = guionOriginal ?? (esInteractivo(task.extras) && task.extras?.modo === "interactiva" ? guionDeJuego(task) : null);
  const conVideo = task.mediaKind === "video" && !!(task.storagePath || task.externalUrl);
  const mapaCompleto = guionSesion
    ? conNombre(
        mapaDe(
          deVos ? guionEnSingular(guionSesion) : guionSesion,
          escenasVisibles(guionSesion, task.progreso?.respuestas ?? {}, { dobleTarea: !!task.dobleTarea, nutricion: perfil?.nutricion ?? null }).filter((e) => e.tipo !== "video" || conVideo),
        ),
        deVos ? null : persona?.nombre,
      )
    : null;
  const mapa = mapaCompleto && (hoyPendiente || hecha) ? mapaCompleto : mapaCompleto && sinRegistro(mapaCompleto);
  // Sin sesión guiada (los juegos con cámara): sus pasos, tal como están en la ficha.
  const pasos: PasoResumen[] = guionSesion
    ? []
    : (task.pasos ?? []).map((texto, i, todos) => ({ icono: i === todos.length - 1 ? ("estrella" as const) : ("lista" as const), texto }));
  // Lo de hoy se alista adentro, al empezar. Si es para otro día, la lista se
  // ve acá, para tenerlo listo con tiempo.
  const aMano = guion && !demo && !practica && !hecha && cuando.tiempo === "futuro" ? aTenerAMano(guion) : [];
  // Un solo cuidado clave; en nutrición, solo si le aplica a la persona.
  const cuidado = guion?.cuidado && (task.modulo !== "nutricion" || cuidadoAplica(guionOriginal!.cuidado!, perfil?.nutricion)) ? guion.cuidado : null;
  const frase = guion?.frase ?? task.intro ?? task.detalle ?? "";
  // Para qué sirve, en palabras de la familia (sus metas), y cómo preparar
  // el lugar si le cuesta ver u oír.
  const meta = metaDeActividad(perfil?.metas, task.modulo, task.codigo);
  const huesos = cuidadoHuesos(perfil?.antecedentes, task.modulo, deVos);
  const consejos = perfil ? consejosSentidos(sentidosDe(perfil.vistaOido, perfil.antecedentes), deVos) : [];
  const t = {
    titulo: large ? "text-[28px]" : "text-[26px]",
    cuerpo: large ? "text-[20px]" : "text-[16.5px]",
    seccion: large ? "text-[15px]" : "text-[14px]",
  };

  // `desdeTablero`: la sesión no repite la portada (este tablero ya la presentó).
  const ir = (modo: ModoInicio) => navigate(modo === "normal" ? rutaPasos : `${rutaPasos}?modo=${modo}`, { state: { desdeTablero: true } });

  // Qué dice el botón y qué hace, según el estado de la actividad.
  const accion = demo
    ? { texto: "Empezar", nota: demo.nota, onClick: demo.onEmpezar }
    : practica
    ? { texto: "Empezar", nota: `Es una actividad extra, fuera del plan: ${deVos ? "la hacés" : "la hacen"} para practicar y no cuenta para la semana.`, onClick: () => ir("sin-registro") }
    : hoyPendiente
    ? { texto: "Empezar", nota: null, onClick: () => ir("normal") }
    : hecha
      ? { texto: "Volver a hacerla", nota: null, onClick: () => setPreguntando(true) }
      : {
          // El tiempo verbal según la fecha real: si el día ya pasó o todavía no llega.
          texto: cuando.tiempo === "pasado" ? "Hacerla igual" : "Probarla ahora",
          nota:
            cuando.tiempo === "pasado"
              ? `Esta actividad era para ${diaConFecha(dia.dia, cuando.fecha)}. ${Pueden} hacerla igual, pero ya no se registra.`
              : `Es para ${diaConFecha(dia.dia, cuando.fecha)} y se registra ese día. Ahora ${pueden} probarla, sin registrar.`,
          onClick: () => ir("sin-registro"),
        };

  return (
    <div className="grid gap-4">
      {/* Qué es */}
      <section
        className="relative overflow-hidden rounded-[28px] px-5 py-5 shadow-[0_18px_40px_-28px_rgba(31,51,56,0.6)]"
        style={{ background: `radial-gradient(130% 120% at 0% 0%, #fff 0%, ${tema.from} 55%, ${tema.to} 140%)` }}
      >
        {hecha && (
          <span
            className={`absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${large ? "text-[16px]" : "text-[14px]"} ${CHIP_ESTADO[task.estado]}`}
          >
            {task.estado === "realizado" && <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M2.5 6.2l2.2 2.2 4.8-4.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>}
            {hecha}
          </span>
        )}
        {/* La imagen de la categoría: la misma que en Hoy y Mi semana. */}
        <div className={`flex items-center gap-3.5 ${hecha ? "pt-9 sm:pt-0 sm:pr-28" : ""}`}>
          <IconoActividad modulo={task.modulo} juego={task.extras?.modo === "interactiva"} lado={large ? 84 : 76} />
          <h1 className={`m-0 min-w-0 font-serif font-normal leading-tight text-tinta [overflow-wrap:anywhere] ${t.titulo}`}>{task.titulo}</h1>
        </div>
        {frase && <p className={`m-0 mt-3 max-w-xl leading-relaxed text-tinta/80 ${t.cuerpo}`}>{frase}</p>}
        <span className="mt-3 flex flex-wrap gap-2">
          <span className={`inline-flex items-center rounded-full bg-white/70 px-3 py-1 font-semibold text-tinta ${large ? "text-[17px]" : "text-[14px]"}`}>{tipoFamilia[tipoDe(task.tipo)]}</span>
          {task.duracion && (
            <span className={`inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 font-semibold text-tinta ${large ? "text-[17px]" : "text-[14px]"}`}>
              <Icono nombre="reloj" className="w-5 h-5" relleno={`${tema.to}80`} />
              {task.duracion}
            </span>
          )}
          {tieneVideo({ media_kind: task.mediaKind, storage_path: task.storagePath, external_url: task.externalUrl }) && (
            <span className={`inline-flex items-center rounded-full bg-white/70 px-3 py-1 font-semibold text-tinta ${large ? "text-[17px]" : "text-[14px]"}`}>Con video</span>
          )}
        </span>
        {meta && (
          <p className={`m-0 mt-3 inline-flex items-center gap-2 rounded-full bg-verde-profundo px-3.5 py-1.5 font-semibold text-white ${large ? "text-[17px]" : "text-[14.5px]"}`}>
            <Icono nombre="estrella" className="w-5 h-5" relleno="#ffffff40" />
            {meta.para}
          </p>
        )}
      </section>

      {/* El cuidado clave (seguridad): justo debajo del título, antes de
          cualquier otra cosa y lejos del botón de empezar. */}
      {cuidado && (
        <p role="note" className={`m-0 flex items-start gap-2.5 rounded-2xl bg-aviso border border-[#ecd9ae] px-4 py-3 leading-snug font-medium text-aviso-texto ${large ? "text-[17px]" : "text-[15px]"}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 mt-0.5" aria-hidden="true">
            <path d="M12 3l10 18H2L12 3zM12 10v5M12 18v.5" />
          </svg>
          {cuidado}
        </p>
      )}

      {/* Huesos y articulaciones: cómo moverse (lo contó la familia). */}
      {huesos && !hecha && (
        <section className="rounded-[22px] bg-white border border-borde px-4 py-3.5">
          <p className={`m-0 mb-1 tracking-[0.12em] uppercase font-semibold text-tinta-tenue ${t.seccion}`}>Para cuidar huesos y articulaciones</p>
          <p className={`m-0 leading-relaxed text-tinta ${t.cuerpo}`}>{huesos}</p>
        </section>
      )}

      {/* Vista y oído: cómo preparar el lugar (lo contó la familia). */}
      {consejos.length > 0 && !hecha && (
        <section className="rounded-[22px] bg-white border border-borde px-4 py-3.5">
          <p className={`m-0 mb-1 tracking-[0.12em] uppercase font-semibold text-tinta-tenue ${t.seccion}`}>Para que {deVos ? "veas y escuches" : "vea y escuche"} bien</p>
          <ul className={`m-0 pl-5 grid gap-1 leading-relaxed text-tinta ${t.cuerpo}`}>
            {consejos.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      )}

      {preguntarCasa && (
        <Link to="/app/cuenta/preguntas?tema=casa" className="inline-flex min-h-11 items-center text-base font-semibold text-verde-profundo underline underline-offset-4 decoration-verde-serenidad/60">
          Una pregunta corta sobre la seguridad de la casa
        </Link>
      )}

      {/* Lo que contaron al registrarla */}
      {hecha && task.comentario && (
        <section className="rounded-[22px] bg-white border border-borde px-4 py-3.5">
          <p className={`m-0 mb-1 tracking-[0.12em] uppercase font-semibold text-tinta-tenue ${t.seccion}`}>Lo que contaron</p>
          <p className={`m-0 leading-relaxed text-tinta ${t.cuerpo}`}>«{task.comentario}»</p>
        </section>
      )}

      {/* En qué situación está (era para otro día, es práctica…): arriba,
          para entender el botón antes de llegar a él. */}
      {accion.nota && <p className={`m-0 rounded-2xl bg-campo border border-borde-suave px-4 py-3 leading-relaxed text-tinta-suave ${large ? "text-[17px]" : "text-[14.5px]"}`}>{accion.nota}</p>}

      {/* Lo que mandó el equipo */}
      {task.notaClinica && (
        <section className="rounded-[22px] border-[1.5px] border-verde-serenidad bg-verde-tenue px-4 py-3.5">
          <p className={`m-0 mb-1 tracking-[0.12em] uppercase font-semibold text-verde-profundo ${t.seccion}`}>Mensaje de tu equipo</p>
          <p className={`m-0 leading-relaxed text-tinta ${t.cuerpo}`}>{task.notaClinica}</p>
        </section>
      )}

      {/* La misión de la semana, si la actividad la tiene */}
      {task.progreso?.mision && <MisionSemana key={task.progreso.mision.marcas.join()} progreso={task.progreso} modulo={task.modulo ?? null} onGuardar={onGuardarProgreso} large={large} />}

      {/* Qué tener a mano (antes de cómo va a ser) */}
      {aMano.length > 0 && (
        <section className="rounded-[22px] bg-white border border-borde px-4 py-4">
          <p className={`m-0 mb-3 tracking-[0.12em] uppercase font-semibold text-tinta-tenue ${t.seccion}`}>Para tener a mano</p>
          <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-3 gap-2">
            {aMano.map((it) => (
              <li key={it.texto} className={`flex items-center gap-2.5 rounded-2xl bg-campo px-3 py-2.5 leading-tight text-tinta ${large ? "text-[17px]" : "text-[14.5px]"}`}>
                <Icono nombre={it.icono} className="w-8 h-8 shrink-0 text-tinta" relleno={`${tema.to}80`} />
                {it.texto}
              </li>
            ))}
          </ul>
        </section>
      )}

      {mapa && <MapaPartes mapa={mapa} propia={deVos} large={large} />}

      {/* Sin sesión guiada (los juegos con cámara): sus pasos, plegados en
          una línea. */}
      {pasos.length > 0 && !verPasos && (
        <button
          type="button"
          onClick={() => setVerPasos(true)}
          aria-expanded={false}
          className={`flex items-center justify-between gap-3 rounded-[22px] bg-white border border-borde px-4 py-3.5 text-left cursor-pointer hover:border-verde-serenidad ${large ? "text-[18px]" : "text-[15.5px]"}`}
        >
          <span className="text-tinta">
            <strong className="font-semibold">{pasos.length} pasos</strong>
            <span className="text-tinta-suave">, de a uno, con la app guiando</span>
          </span>
          <span className="shrink-0 font-semibold text-verde-profundo">Ver los pasos</span>
        </button>
      )}
      {pasos.length > 0 && verPasos && (
        <section className="rounded-[22px] bg-white border border-borde px-4 pt-4 pb-2">
          <p className={`m-0 mb-4 tracking-[0.12em] uppercase font-semibold text-tinta-tenue ${t.seccion}`}>Así va a ser</p>
          <ol className="m-0 p-0 list-none">
            {pasos.map((p, i) => {
              const ultimo = i === pasos.length - 1;
              return (
                <li key={i} className="relative grid grid-cols-[48px_1fr] gap-3 pb-5">
                  {/* La línea que une un paso con el siguiente */}
                  {!ultimo && <span className="absolute left-[23px] top-12 bottom-0 w-[2px] rounded-full" style={{ background: `${tema.to}55` }} aria-hidden="true" />}
                  <span className="relative z-[1] w-12 h-12 rounded-full flex items-center justify-center border-2 bg-white" style={{ borderColor: `${tema.to}88` }} aria-hidden="true">
                    <Icono nombre={p.icono} className="w-8 h-8 text-tinta" relleno={`${tema.to}80`} />
                  </span>
                  <div className="pt-1 min-w-0">
                    <p className={`m-0 tracking-[0.1em] uppercase font-semibold ${large ? "text-[13px]" : "text-[13px]"}`} style={{ color: tema.ink }}>
                      {`Paso ${i + 1}`}
                    </p>
                    <p className={`m-0 font-semibold leading-snug text-tinta ${large ? "text-[20px]" : "text-[16.5px]"}`}>{p.texto}</p>
                    {/* Al participante, solo el título del paso: la descripción
                        está escrita para quien acompaña («Preguntale», «Dale tiempo»). */}
                    {p.detalle && !large && <p className={`m-0 mt-1 leading-relaxed text-tinta-suave ${large ? "text-[17px]" : "text-[14.5px]"}`}>{p.detalle}</p>}
                    {p.lista && !large && (p.ordenada ? (
                      <ol className="m-0 mt-1.5 pl-5 list-decimal grid gap-1 leading-relaxed text-tinta-suave text-base">
                        {p.lista.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ol>
                    ) : (
                      <ul className="m-0 mt-1.5 pl-5 list-disc grid gap-1 leading-relaxed text-tinta-suave text-base">
                        {p.lista.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}


      {/* La acción, siempre a mano: fija abajo (sobre el menú inferior en
          celular) mientras se lee la actividad. */}
      <div
        className="sticky z-10 -mx-2 px-2 pt-4 pb-2 bg-[linear-gradient(to_top,var(--color-fondo-papel)_70%,transparent)]"
        style={{ bottom: conMenuInferior ? "calc(4.75rem + env(safe-area-inset-bottom, 0px))" : "0.5rem" }}
      >
        <button
          type="button"
          data-tour="empezar"
          onClick={accion.onClick}
          className={`flex items-center justify-center gap-2.5 rounded-full border-0 bg-verde-profundo text-white font-semibold cursor-pointer hover:bg-tinta transition-colors ${large ? "min-h-16 text-[21px]" : "min-h-14 text-[17px]"}`}
          style={{ width: "100%" }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M5 3.2v9.6a.6.6 0 0 0 .92.5l7.4-4.8a.6.6 0 0 0 0-1L5.92 2.7A.6.6 0 0 0 5 3.2Z" />
          </svg>
          {accion.texto}
        </button>
      </div>

      {preguntando && (
        <Modal onClose={() => setPreguntando(false)}>
          <h3 className="m-0 mb-2 font-serif font-normal text-[24px] leading-tight text-tinta">Esta actividad ya está registrada</h3>
          <p className="m-0 mb-5 text-[16px] leading-relaxed text-tinta-suave">
            Quedó como <strong className="text-tinta">«{hecha}»</strong>. {Pueden} hacerla de nuevo. ¿Qué hacemos con el registro?
          </p>
          <div className="grid gap-2.5">
            <button
              type="button"
              onClick={() => ir("sobrescribir")}
              className="min-h-[56px] rounded-2xl border-0 bg-verde-profundo px-4 text-left text-white cursor-pointer hover:bg-tinta"
            >
              <span className="block font-semibold text-[16.5px]">Hacerla y cambiar el registro</span>
              <span className="block text-[14px] opacity-85">Lo que respondan al final reemplaza lo anterior.</span>
            </button>
            <button
              type="button"
              onClick={() => ir("sin-registro")}
              className="min-h-[56px] rounded-2xl border-[1.5px] border-borde bg-white px-4 text-left text-tinta cursor-pointer hover:border-verde-serenidad"
            >
              <span className="block font-semibold text-[16.5px]">Hacerla sin registrar</span>
              <span className="block text-[14px] text-tinta-suave">Para practicar. El registro anterior queda igual.</span>
            </button>
            <button type="button" onClick={() => setPreguntando(false)} className="min-h-12 rounded-2xl border-0 bg-transparent text-[15.5px] font-semibold text-tinta-suave cursor-pointer">
              Cancelar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
