import { muestraVideo } from "../../lib/sesiones/clips";
import { Link } from "react-router-dom";
import type { PlanTask } from "../../lib/mockData";
import { CHIP_ESTADO, ETIQUETA_ESTADO, estaRegistrada } from "../../lib/estadoActividad";
import { duracionCorta } from "../../lib/duracion";
import { tieneVideo, tipoDe, tipoFamilia } from "../../lib/mediaResources";
import { IconoActividad } from "./IconoActividad";
import { guionDe } from "../../lib/sesiones";
import { esInteractivo } from "../../lib/clasificarNumeros";

// «Empezar» directo desde la tarjeta (sin la pantalla de antes de empezar):
// solo si esa pantalla no tiene nada que haya que leer antes. Con sesión
// guiada (los materiales y la seguridad están adentro), sin nota del
// equipo, sin un cuidado clave y sin precaución de la ficha.
function empiezaDirecto(task: PlanTask) {
  if (task.notaClinica || task.precaucion) return false;
  const guion = guionDe(task.codigo);
  if (guion) return !guion.cuidado;
  return esInteractivo(task.extras) && task.extras?.modo === "interactiva";
}

// Lo que ya se registró, en una línea: cuenta el día sin ocupar el lugar de
// lo que sigue. Las mismas palabras que en todas partes (Hecha, En parte,
// No se hizo).
export function FilaRegistrada({ task, to, large = false, suelta = true }: { task: PlanTask; to: string; large?: boolean; suelta?: boolean }) {
  const hecha = task.estado === "realizado";
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 py-2 no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo ${large ? "min-h-15" : "min-h-13"} ${
        suelta ? "rounded-[18px] border border-borde bg-white px-3.5 hover:border-verde-serenidad/60" : "px-4 hover:bg-campo"
      }`}
    >
      <span aria-hidden="true" className={`shrink-0 rounded-full flex items-center justify-center ${large ? "w-8 h-8" : "w-7 h-7"} ${suelta ? "" : large ? "mx-2.5" : "mx-[9px]"} ${hecha ? "bg-seccion-fria text-semaforo-verde-texto" : CHIP_ESTADO[task.estado]}`}>
        {hecha ? <Visto /> : <span className="w-2 h-2 rounded-full bg-current" />}
      </span>
      <span className={`min-w-0 flex-1 font-medium leading-snug text-tinta-suave ${large ? "text-[18px]" : "text-[16px]"}`}>{task.titulo}</span>
      <span className={`shrink-0 font-semibold ${large ? "text-[17px]" : "text-[15px]"} ${hecha ? "text-semaforo-verde-texto max-[374px]:sr-only" : "text-tinta-suave"}`}>{ETIQUETA_ESTADO[task.estado]}</span>
    </Link>
  );
}

export function Visto() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// La tarjeta de una actividad, la misma en Hoy y en Mi semana (familia y
// participante): el dibujo (el mismo que adentro), el título, la hora y la
// duración. La próxima del día va destacada, con su botón a todo el ancho:
// «Empezar» (directo a la actividad) o «Ver actividad» si antes hay algo
// que leer. Lo ya registrado va en una línea (FilaRegistrada).
export function TarjetaActividad({
  task,
  to,
  large = false,
  proxima = false,
  suelta = true,
  enLinea = false,
}: {
  task: PlanTask;
  to: string;
  large?: boolean;
  proxima?: boolean;
  // false: dentro de una caja (un día de Mi semana), sin borde propio.
  suelta?: boolean;
  // En la línea del día: la hora arriba del título y sin caja.
  enLinea?: boolean;
}) {
  if (estaRegistrada(task)) return <FilaRegistrada task={task} to={to} large={large} suelta={suelta} />;

  const conVideo = tieneVideo({ media_kind: task.mediaKind, storage_path: task.storagePath, external_url: task.externalUrl }) && muestraVideo(task.codigo, task.externalUrl || task.storagePath);
  const datos = [proxima || enLinea ? null : task.hora, tipoFamilia[tipoDe(task.tipo)], duracionCorta(task.duracion), conVideo ? "Con video" : null].filter(Boolean).join(" · ");
  const juego = task.extras?.modo === "interactiva";
  const nota = task.notaClinica && (
    <span className={`mt-1 flex items-center gap-1.5 font-semibold text-verde-profundo ${large ? "text-[17px]" : "text-[15px]"}`}>
      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-verde-serenidad" />
      Nota del equipo
    </span>
  );

  if (!proxima)
    return (
      <Link
        to={to}
        className={`group flex items-center gap-3 no-underline text-tinta transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo ${large ? "min-h-19" : "min-h-17"} ${
          suelta ? "rounded-[18px] border border-borde bg-white px-3 py-2.5 hover:border-verde-serenidad/60" : enLinea ? "rounded-[18px] px-3 py-2 hover:bg-white" : "px-4 py-2 hover:bg-campo"
        }`}
      >
        <IconoActividad modulo={task.modulo} juego={juego} lado={large ? 52 : 46} />
        <span className="min-w-0 flex-1">
          {enLinea && task.hora && <span className={`block font-semibold leading-snug text-verde-profundo ${large ? "text-[17px]" : "text-[15px]"}`}>{task.hora}</span>}
          <span className={`block font-semibold leading-snug ${large ? "text-[19px]" : "text-[16px]"}`}>{task.titulo}</span>
          <span className={`block leading-snug text-tinta-suave ${large ? "text-[17px]" : "text-[15px]"}`}>{datos}</span>
          {nota}
        </span>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-tinta-suave group-hover:text-verde-profundo">
          <path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
    );

  // Con «Empezar» directo, la tarjeta es un cuadro con dos enlaces (la
  // actividad y «Empezar»); si no, toda la tarjeta es un enlace.
  const directo = empiezaDirecto(task);
  const boton = `mt-3.5 max-[374px]:mt-2.5 flex items-center justify-center gap-2 rounded-full bg-verde-profundo px-7 text-white font-semibold no-underline transition-colors sm:mt-0 sm:shrink-0 ${large ? "min-h-15 max-[374px]:min-h-13 text-[20px]" : "min-h-12 text-[17px]"}`;
  const cuerpo = (
    <span className="flex min-w-0 flex-1 items-center gap-3.5">
      <IconoActividad modulo={task.modulo} juego={juego} lado={large ? 76 : 64} className="max-[374px]:!w-13 max-[374px]:!h-13" />
      <span className="min-w-0">
        <span className={`block font-bold leading-snug text-verde-profundo ${large ? "text-[18px] max-[374px]:text-[16px]" : "text-[15px]"}`}><span className="sr-only">La próxima. </span>{task.hora}</span>
        <span className={`block mt-0.5 font-semibold leading-snug text-tinta ${large ? "text-[23px] max-[374px]:text-[20px]" : "text-[19px] max-[374px]:text-[18px]"}`}>{task.titulo}</span>
        <span className={`block mt-0.5 leading-snug text-tinta-suave ${large ? "text-[17px]" : "text-[15px]"}`}>{datos}</span>
        {nota}
      </span>
    </span>
  );
  const marco = `group relative block sm:flex sm:items-center sm:gap-5 rounded-[22px] border border-verde-serenidad ring-[3px] ring-verde-serenidad/15 bg-white no-underline shadow-[0_18px_40px_-30px_rgba(31,51,56,0.55)] max-[374px]:p-3 ${large ? "p-4.5" : "p-4"}`;

  if (!directo)
    return (
      <Link to={to} className={`${marco} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo`}>
        {cuerpo}
        <span className={`${boton} group-hover:bg-tinta`}>Ver actividad</span>
      </Link>
    );
  return (
    <div className={marco}>
      <Link to={to} aria-label={`${task.titulo}: ver la actividad`} className="absolute inset-0 rounded-[22px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo" />
      {cuerpo}
      <Link
        to={`${to}/pasos`}
        state={{ desdeTablero: true }}
        className={`${boton} relative z-10 hover:bg-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo`}
      >
        <svg width={large ? 18 : 15} height={large ? 18 : 15} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M4.5 2.8v10.4a.6.6 0 0 0 .9.5l8.3-5.2a.6.6 0 0 0 0-1L5.4 2.3a.6.6 0 0 0-.9.5z" />
        </svg>
        Empezar
      </Link>
    </div>
  );
}
