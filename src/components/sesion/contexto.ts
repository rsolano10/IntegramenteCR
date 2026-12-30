import { createContext, useContext, type MutableRefObject } from "react";
import type { AdaptacionPorEtapa, NivelCognitivo, ResourceExtras } from "../../lib/mediaResources";
import type { ResourceModulo } from "../../lib/modulos";
import type { Escena, Guion, Respuestas } from "../../lib/sesiones";
import type { EntradaMapa } from "../../lib/sesiones/partes";
import type { NutricionFlags } from "../../lib/reglasRecursos";
import type { Ayuda } from "../../lib/desempeno";
import type { Esfuerzo } from "../../lib/esfuerzo";

// Lo que la sesión necesita del recurso o de la tarea del plan.
export interface DatosSesion {
  titulo: string;
  modulo: ResourceModulo | null;
  videoUrl: string | null;
  posterUrl?: string;
  sabiasQue: string | null;
  // Dosis autorizada para esta persona (plan_tasks.indicacion_individual).
  indicacionIndividual: string | null;
  // Material de apoyo del recurso (tabla, tarjetas, temporizador).
  extras?: ResourceExtras | null;
  // La ayuda validada de la ficha: se suma en «Ayuda». (La «adaptación»
  // de los primeros recursos usa los semáforos de la clínica: no se muestra.)
  ayuda?: string | null;
  adaptacion?: string | null;
  adaptacionPorEtapa?: AdaptacionPorEtapa | null;
  // La clínica activó la doble tarea (el reto cognitivo) para esta actividad.
  dobleTarea?: boolean;
  // Perfil de nutrición de la persona: filtra los cuidados (null = sin datos).
  nutricion?: NutricionFlags | null;
  // El nombre de la persona (el primero), para hablarle a la familia de
  // ella: «Llamá a Ana» en vez de «llamá a tu familiar». Sin nombre,
  // «la persona que acompañás».
  nombre?: string | null;
}

export interface Tema {
  claro: string;
  fuerte: string;
  tinta: string;
  // Relleno de los dibujos: el color fuerte del módulo, suavizado.
  relleno: string;
}

export interface RegistroSesion {
  v: "done" | "partial" | "no";
  comentario?: string;
  // Vida diaria: cuánta ayuda hizo falta.
  ayuda?: Ayuda;
  // Ejercicio: si podía conversar mientras se movía.
  esfuerzo?: Esfuerzo;
}

export interface CtxSesion {
  guion: Guion;
  datos: DatosSesion;
  etapas: NivelCognitivo[];
  large: boolean;
  participante: boolean;
  tema: Tema;
  // Las tres partes de esta actividad (antes, durante, después).
  mapa: EntradaMapa[];
  respuestas: Respuestas;
  responder: (clave: string, valor: string | string[]) => void;
  marcas: boolean[];
  marcar: (i: number) => void;
  siguiente: () => void;
  anterior: (() => void) | null;
  abrirAyuda: (() => void) | null;
  abrirParar: () => void;
  // Ya la hicieron antes: saltar preparar, video y consignas.
  repetida: boolean;
  saltarAlTrabajo: (() => void) | null;
  // Termina la sesión: guarda el avance y, si corresponde, el registro.
  terminar: (reg?: RegistroSesion) => Promise<void>;
  // Si al terminar se pregunta «¿Pudieron hacer la actividad?» (no, cuando
  // se hace para practicar o en la prueba de la clínica).
  registro: boolean;
  // Se paró antes de terminar (desde «Parar»).
  paradaAntes: boolean;
  leerSiempre: boolean;
  alternarLeer: () => void;
  // «¿Qué tan fácil les resultó?» (esfuerzo, CES): solo en una de cada
  // cuatro sesiones, para no preguntar siempre.
  preguntarFacil: boolean;
  // Guarda lo que contó (escrito o nota de voz) en el álbum de la familia.
  // null: sin cuenta o sin persona (el ejemplo del home).
  guardarRecuerdo: ((r: RecuerdoSesion) => Promise<void>) | null;
  // Dentro de una pantalla con varios turnos: qué tienen delante ahora (para
  // «Escuchar», «Ayuda» y Clara) y en qué turno iban.
  enfocar: (e: Escena | null) => void;
  // Después de esta pantalla viene el cierre (no otra parte de la actividad).
  ultimaDeHacer: boolean;
  puntos: MutableRefObject<Record<string, number>>;
  // Lo que falta guardar al terminar (la nota para el álbum).
  antesDeTerminar: MutableRefObject<(() => Promise<void>) | null>;
}

export interface RecuerdoSesion {
  texto: string;
  salieron: string[];
  audio: { blob: Blob; segundos: number } | null;
}

// «Leer cada pantalla en voz alta» (lectura automática al llegar a cada
// pantalla): apagado por ahora, se retoma más adelante. «Escuchar» en cada
// pantalla sigue disponible.
export const LEER_CADA_PANTALLA = false;

export const SesionContexto = createContext<CtxSesion | null>(null);

// Dentro de una pantalla agrupada (varias partes juntas), cada parte no
// dibuja su propio pie: hay uno solo, al final.
export const EnGrupo = createContext(false);
// En un grupo, una parte que todavía no deja seguir (lo necesario de
// «preparar» sin marcar) se lo avisa al botón único del grupo.
export const BloqueoGrupo = createContext<((parte: string, bloquea: boolean) => void) | null>(null);

export function useSesion(): CtxSesion {
  const c = useContext(SesionContexto);
  if (!c) throw new Error("Fuera de una sesión guiada");
  return c;
}

// Tamaños de letra según el modo (familia o participante, más grande).
export function useTam() {
  const { large } = useSesion();
  return {
    titulo: large ? "text-[34px]" : "text-[28px] sm:text-[30px]",
    grande: large ? "text-[28px]" : "text-[23px] sm:text-[25px]",
    cuerpo: large ? "text-[21px]" : "text-[17.5px]",
    chico: large ? "text-[18px]" : "text-base",
    ceja: large ? "text-lectura" : "text-base",
  };
}
