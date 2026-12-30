// Sesión guiada: cada recurso con guion propio se recorre como una serie de
// escenas cortas (una idea por pantalla) en vez de leer la ficha completa.
// El guion vive en el código a propósito: cada actividad tiene su lógica
// (qué se elige, qué se arma, qué se repasa) y no se edita desde la
// Biblioteca. Editar el recurso cambia la ficha completa, no la sesión.
// Los textos cortos salen del texto validado del manual y quedaron
// aprobados por la clínica (`revisado`).

import type { NivelCognitivo } from "../mediaResources";
import type { NombreIcono } from "./iconos";
import type { ColorId } from "./ger";

export interface Opcion {
  id: string;
  texto: string;
  icono: NombreIcono;
  // Cómo se dice dentro de una frase («visitar a un familiar»).
  dicho?: string;
  // Dos cosas para ofrecer si no responde («{situacion.ejemplo}»).
  ejemplo?: string;
}

export interface Item {
  icono: NombreIcono;
  texto: string;
  // En «preparar»: si se puede empezar sin esto. Sin indicar, lo decide el
  // texto (ver esOpcional en preparar.ts).
  opcional?: boolean;
}

// Condición para mostrar una escena según lo que se eligió antes.
export interface Si {
  clave: string;
  es: string[];
}

// En qué momento de la actividad está el teléfono (ver Momentos.tsx):
// «vos» la familia sola, antes de llamar a la persona; «mesa» el teléfono
// apoyado, guiando en voz alta; «pantalla» los dos mirando y tocando.
export type Momento = "vos" | "mesa" | "pantalla";

// Las tres partes de toda actividad: antes (preparar), durante (hacer) y
// después (cerrar). Se calculan a partir de las escenas (ver partes.ts).
export type Parte = "antes" | "durante" | "despues";

// Una carta del mazo: lo que se lee y, en un refrán, su final (se destapa).
export interface Carta {
  id: string;
  texto: string;
  final?: string;
  // Arriba de la carta, chico («¿Quién la decía?», «Un refrán»).
  etiqueta?: string;
  // Otras formas de preguntar lo mismo (en vez de las del mazo).
  preguntas?: string[];
  // Una nota corta para la familia, debajo de la carta.
  nota?: string;
  // Qué hacer si no responde (en vez del del mazo).
  siNo?: string;
}

// Una parte de la música (palmas, brazos): cuánto dura y qué se hace.
export interface ParteMusica {
  titulo: string;
  texto: string;
  icono: NombreIcono;
  segundos: number;
}

interface Base {
  si?: Si;
  momento?: Momento;
  // La parte, cuando no alcanza con la posición (ver partesDe).
  parte?: Parte;
  // Desafío opcional (doble tarea): solo si la clínica lo activó para esta
  // actividad, y después de ofrecerlo («¿Quieren sumarle un reto?»).
  doble?: boolean;
}

// Un paso de «Así se hace» (las consignas, juntas en una pantalla).
export interface PasoGuia {
  titulo: string;
  texto: string;
  icono: NombreIcono;
  si?: Si;
}

export type Escena = Base &
  (
    | { tipo: "seguridad" }
    | { tipo: "preparar"; titulo: string; nota?: string; items: Item[] }
    | { tipo: "video"; titulo: string; nota?: string }
    | { tipo: "consigna"; titulo: string; texto: string; icono?: NombreIcono; nota?: string; paso?: { n: number; de: number } }
    // Todas las consignas de un ejercicio en una sola pantalla.
    | { tipo: "pasos"; titulo: string; nota?: string; pasos: PasoGuia[] }
    | {
        tipo: "decir";
        titulo: string;
        frase: string;
        icono?: NombreIcono;
        nota?: string;
        otras?: string[];
        pista?: string;
        // Un contador para festejar cada hallazgo («Lo encontró»).
        contar?: string;
      }
    // Un texto breve para leerle en voz alta (noticia, escena, mensaje).
    // `resaltar` marca una palabra dentro del texto.
    | { tipo: "leer"; titulo: string; texto: string; nota?: string; resaltar?: string; icono?: NombreIcono }
    // El material de apoyo del recurso (tabla, tarjetas, temporizador).
    | { tipo: "material"; titulo: string; nota?: string }
    | {
        tipo: "elegir";
        clave: string;
        titulo: string;
        nota?: string;
        opciones: Opcion[];
        // Una opción más para escribir («Otra salida»): se guarda en `${clave}_texto`.
        libre?: string;
      }
    | {
        tipo: "lista";
        clave: string;
        titulo: string;
        frase?: string;
        nota?: string;
        // Sugerencias fijas o según una elección anterior (`segun`).
        sugerencias: Opcion[] | Record<string, Opcion[]>;
        segun?: string;
        minimo: number;
        pista?: string;
        // Agregar algo que no está entre las sugerencias.
        libre?: string;
      }
    | {
        tipo: "ordenar";
        clave: string;
        titulo: string;
        frase?: string;
        nota?: string;
        items: Opcion[] | Record<string, Opcion[]>;
        segun?: string;
        // Ordenar lo que se armó antes en una lista (en vez de `items`).
        desde?: string;
        minimo: number;
        pista?: string;
      }
    // Ritmos para escuchar e imitar. Cada patrón son golpes separados por
    // espacios: «x» golpe, «-» pausa, «A» y «B» dos sonidos distintos.
    // Con `pulso`, un pulso parejo y lento para acompañar.
    | { tipo: "ritmo"; titulo: string; nota?: string; patrones: string[]; pulso?: boolean }
    // `series`: cuántas veces se repite todo (con los dos lados), con un
    // descanso de `descansoEntre` segundos entre una y otra.
    // `guia`: los dibujos del movimiento, a la vista mientras se hace.
    | { tipo: "repeticiones"; titulo: string; nota: string; min: number; max: number; recordatorios: string[]; lados?: boolean; series?: number; descansoEntre?: number; guia?: PasoGuia[] }
    // Sostener una posición unos segundos (cuenta regresiva) o hacer un
    // recorrido (cuenta hacia arriba, con un mínimo).
    | {
        tipo: "tiempo";
        modo: "sostener" | "recorrido";
        titulo: string;
        nota: string;
        segundos: number;
        minimo?: number;
        intentos: number;
        lados?: boolean;
        recordatorios: string[];
        // Descanso guiado entre un intento y el siguiente (series).
        descansoEntre?: number;
        guia?: PasoGuia[];
      }
    | { tipo: "descanso"; titulo: string; segundos: number; texto: string }
    // ─── Gerontogimnasia 11 a 30: doble tarea y retos en pantalla ───
    // Un reto cognitivo mientras se mueve: nombrar cosas de una categoría
    // o decir una secuencia (días, meses, de dos en dos), uno por movimiento.
    | {
        tipo: "reto";
        titulo: string;
        nota?: string;
        // «con cada giro», «cada vez que vuelve a subir»…
        cada: string;
        categorias?: Categoria[];
        secuencia?: string[];
      }
    // Una secuencia de colores para tocar o pisar (al azar o fijas), y si
    // `memorizar`, se muestra unos segundos y se tapa.
    | {
        tipo: "colores";
        titulo: string;
        nota?: string;
        colores: ColorId[];
        largo: number;
        maxLargo?: number;
        fijas?: { etiqueta: string; colores: ColorId[] }[];
        memorizar?: boolean;
        // Qué se hace con cada color: «Tocalo con la punta del pie».
        accion: string;
        meta?: number;
      }
    // Orientación espacial (GER-025): marcas alrededor, giros y «¿qué color
    // quedó al frente?». Sentado: tres marcas en la mesa y mirar hacia una.
    | { tipo: "orientacion"; titulo: string; nota?: string; colores: ColorId[]; sentado?: boolean; cambios: number }
    // Memoria de objetos (GER-024): elegirlos, observarlos, darse vuelta y
    // hacer el movimiento mientras el acompañante cambia algo; ¿qué cambió?
    | { tipo: "objetos"; titulo: string; nota?: string; objetos: Opcion[]; cuantos: number; repeticiones: number; observar: number; rondas: number }
    // Reacción: qué mano devuelve el globo (GER-027) o cuándo soltar la
    // pelota (GER-030), para que el acompañante lo indique.
    // `min`/`max`: segundos por serie (manos) o intentos por serie (soltar).
    | { tipo: "reaccion"; titulo: string; nota?: string; modo: "manos" | "soltar"; series: number; min: number; max: number; contarDeDos?: boolean }
    // ─── Actividades en casa (formato nuevo) ───
    // Solo vos, antes de llamar a la persona: qué tener (sin marcar nada) y
    // dónde dejar el teléfono.
    // `aMano`: los items son cosas para tener a mano (van al tablero).
    | { tipo: "antes"; titulo: string; items: Item[]; telefono: string; aMano?: boolean; consejo?: Item }
    // Manos libres: el teléfono cuenta en voz alta y marca el ritmo; cada
    // repetición tiene sus fases («Estirá», «Bajá despacio»).
    | {
        tipo: "manosLibres";
        titulo: string;
        nota: string;
        veces: number;
        lados?: { primero: string; segundo: string };
        series?: number;
        descansoEntre?: number;
        fases: { texto: string; segundos: number; icono?: NombreIcono }[];
        recordatorios: string[];
        guia?: PasoGuia[];
        // Arranca al llegar: ya tocaron «Empezar» en la pantalla de alistarse.
        directo?: boolean;
      }
    // Un mazo de cartas boca abajo: la persona elige una y la da vuelta; la
    // familia tiene a la vista qué preguntar y qué hacer si no responde.
    | { tipo: "cartas"; clave: string; titulo: string; nota?: string; cartas: Carta[]; preguntas: string[]; siNo: string; minimo: number }
    // La app pone la música, cambia de parte sola y, al final, la corta
    // (¡alto!) unas cuantas veces.
    | { tipo: "musica"; titulo: string; nota?: string; partes: ParteMusica[]; altos: number }
    // Lo que quieran guardar de hoy (opcional): las cartas que salieron y
    // una nota.
    | { tipo: "recuerdo"; clave: string; titulo: string; nota?: string; desde: string[] }
    | { tipo: "sentir"; titulo: string }
    | { tipo: "repaso"; titulo: string; nota?: string; partes: { etiqueta: string; clave: string }[] }
    // `icono`: el dibujo de cada marca; sin él, el de lo elegido antes.
    | { tipo: "mision"; clave: string; titulo: string; texto: string; veces: number; nota?: string; icono?: NombreIcono }
    | { tipo: "cuidados"; titulo: string; nota?: string; items: Item[] }
    | { tipo: "cierre"; texto: string; dato?: boolean }
    // Un juego en pantalla («Un día en el pueblo»), con su propio cuadro.
    | { tipo: "juego" }
    // Varias pantallas cortas de antes de empezar (cuándo parar, cuidados,
    // qué preparar; o el video y cómo se hace), juntas en una sola. No se
    // escribe en los guiones: la arma agruparEscenas() al mostrar la sesión.
    // `preparacion`: todo lo de alistarse de un ejercicio con video, en una
    // sola pantalla (prepararEnUna).
    // `forma`: una de las tres pantallas de una actividad (tresPantallas.ts).
    | { tipo: "grupo"; partes: Escena[]; preparacion?: boolean; forma?: "alistarse" | "juntos" | "trabajo" | "cierre" }
    // El umbral entre «antes» y «durante»: el momento de llamar a la persona
    // y empezar. Tampoco se escribe: lo pone conUmbral() al mostrar la sesión.
    | { tipo: "umbral"; titulo: string }
  );

export interface Categoria {
  id: string;
  texto: string;
  icono: NombreIcono;
  // Para ayudar si se traba (se muestran de a una).
  ejemplos: string[];
}

export type TipoEscena = Escena["tipo"];

export interface Guion {
  codigo: string;
  revisado: boolean;
  // Portada: qué es, en una frase, con su dibujo y etiquetas cortas.
  frase: string;
  icono: NombreIcono;
  etiquetas: string[];
  // Una pregunta para invitar (portada y tablero), en vez de describir.
  invitacion?: string;
  // El mapa de las tres partes (antes, durante, después), escrito a mano:
  // qué pasa en cada una y dónde va el teléfono. Lo que falte lo completa
  // mapaDe() a partir de las escenas.
  mapa?: Partial<Record<Parte, { momento: Momento; texto: string }>>;
  // Un solo cuidado clave antes de empezar (el resto, en su escena).
  cuidado?: string;
  // Ejercicio físico: botón «Parar» siempre a mano y escena de seguridad.
  ejercicio?: boolean;
  // Sentado y de bajo riesgo: «Cuándo parar» en su versión corta.
  sentado?: boolean;
  // «Necesita ayuda»: consejos generales y, si hay, por etapa.
  ayuda: string[];
  ayudaPorEtapa?: Partial<Record<NivelCognitivo, string>>;
  escenas: Escena[];
}

// Lo que se responde durante la sesión: una opción (elegir) o varias en
// orden (lista, ordenar).
export type Respuestas = Record<string, string | string[]>;

// Lo que queda guardado en plan_tasks.progreso.
// Cómo se usó la sesión (para la clínica: qué conviene ajustar).
export interface UsoSesion {
  vistas: number; // pantallas vistas (sin la portada)
  total: number;
  ayuda: number; // veces que abrió «Ayuda»
  parar: number; // veces que abrió «Parar»
  segundos: number;
  terminada: boolean;
  clara?: "si" | "masomenos" | "no";
}

export interface Progreso {
  respuestas?: Respuestas;
  uso?: UsoSesion;
  mision?: { clave: string; veces: number; marcas: boolean[]; texto: string; detalle?: string; icono?: NombreIcono };
  terminada?: string;
}
