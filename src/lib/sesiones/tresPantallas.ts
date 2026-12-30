import type { Carta, Escena, Opcion } from "./tipos";
import { partesDe } from "./partes";

// Actividades en tres pantallas (business/ACTIVIDADES_EN_CASA.md): una para
// alistarse, una para hacer y una para contar cómo les fue. No cambia los
// guiones: junta sus escenas al mostrar la sesión.
//
//   alistarse  todo lo de «antes», en una sola pantalla y sin umbral
//   juntos     conversar, armar y seguir pasos: el tema arriba y una sola
//              cosa grande a la vez (los turnos)
//   trabajo    lo que guía la app (ritmo, tiempo…), con su consigna encima
//   cierre     repaso, álbum, misión y «¿Pudieron hacerla?», juntos

type De<T extends Escena["tipo"]> = Extract<Escena, { tipo: T }>;

// Los mazos que arma aCasa() con preguntas seguidas (los escritos a mano,
// como el de los dichos, siguen siendo cartas para dar vuelta).
export const esMazoDePreguntas = (e: Escena): boolean => e.tipo === "cartas" && /^_cartas\d+$/.test(e.clave);

const DE_JUNTOS = new Set<Escena["tipo"]>(["elegir", "consigna", "leer", "material", "decir", "lista", "ordenar", "pasos", "cuidados"]);
const esDeJuntos = (e: Escena) => !e.doble && (DE_JUNTOS.has(e.tipo) || esMazoDePreguntas(e));
const esDeIntro = (e: Escena) => e.tipo === "consigna" || e.tipo === "elegir" || e.tipo === "cuidados";
// Lo que guía la app y admite su consigna en la misma pantalla.
const CON_INTRO = new Set<Escena["tipo"]>(["ritmo", "tiempo", "repeticiones", "musica"]);

export function enTresPantallas(es: Escena[]): Escena[] {
  const partes = partesDe(es);
  const antes = es.filter((_, i) => partes[i] === "antes");
  const durante = es.filter((_, i) => partes[i] === "durante");
  const despues = es.filter((_, i) => partes[i] === "despues");
  const out: Escena[] = [];
  if (antes.length) out.push({ tipo: "grupo", forma: "alistarse", partes: antes, parte: "antes", momento: "vos" });

  let tanda: Escena[] = [];
  const juntos = (partes: Escena[]): Escena => ({ tipo: "grupo", forma: "juntos", partes, parte: "durante", momento: partes.find((p) => p.momento)?.momento ?? "pantalla" });
  const cerrarTanda = () => {
    if (tanda.length) out.push(juntos(tanda));
    tanda = [];
  };
  durante.forEach((e, i) => {
    if (esDeJuntos(e)) return void tanda.push(e);
    if (CON_INTRO.has(e.tipo) && !e.doble) {
      // La consigna de justo antes va con lo que explica; si después solo
      // queda otra consigna («cambien de categoría»), también.
      const intro: Escena[] = [];
      while (tanda.length && esDeIntro(tanda[tanda.length - 1])) intro.unshift(tanda.pop()!);
      cerrarTanda();
      const resto = durante.slice(i + 1);
      const cola = resto.length && resto.every((x) => x.tipo === "consigna" && !x.doble) ? durante.splice(i + 1) : [];
      out.push(intro.length || cola.length ? { tipo: "grupo", forma: "trabajo", partes: [...intro, e, ...cola], parte: "durante", momento: e.momento ?? "pantalla" } : { ...e, parte: "durante" });
      return;
    }
    cerrarTanda();
    // Ya tocaron «Llamá a Ana y empiecen»: el conteo arranca solo.
    out.push({ ...e, parte: "durante", ...(e.tipo === "manosLibres" && out.length === 1 && antes.length ? { directo: true } : {}) } as Escena);
  });
  cerrarTanda();

  if (despues.length) out.push({ tipo: "grupo", forma: "cierre", partes: despues, parte: "despues", momento: despues[despues.length - 1].momento ?? despues[0].momento ?? "pantalla" });
  return out;
}

// ─── Los turnos: una sola cosa grande a la vez ───

export interface PreguntaTurno {
  titulo: string;
  frase: string;
  otras: string[];
  nota?: string;
  // Qué hacer si no responde (solo en las preguntas).
  siNo?: string;
  contar?: string;
  icono?: De<"decir">["icono"];
  // De un mazo de preguntas: qué anotar al mostrarla (para el álbum).
  carta?: { clave: string; id: string };
}

export interface Turno {
  // Qué hacer antes de preguntar, en una línea.
  intro: (De<"consigna"> | De<"cuidados">)[];
  pregunta?: PreguntaTurno;
  // Lo que se toca en este turno.
  foco?: De<"lista"> | De<"ordenar"> | De<"elegir"> | De<"leer"> | De<"material"> | De<"pasos">;
  // Opciones para ofrecer si hace falta (se muestran con un toque).
  material?: De<"material">;
}

const deDecir = (d: De<"decir">): PreguntaTurno => ({ titulo: d.titulo, frase: d.frase, otras: d.otras ?? [], nota: d.nota, siNo: d.pista, contar: d.contar, icono: d.icono });
const deCarta = (e: De<"cartas">, c: Carta): PreguntaTurno => ({
  titulo: c.etiqueta ?? "",
  frase: c.texto,
  otras: c.preguntas ?? [],
  nota: c.nota,
  siNo: c.siNo ?? (c.texto.trim().endsWith("?") ? e.siNo : undefined),
  carta: { clave: e.clave, id: c.id },
});

// Lo que hay que hacer antes de la frase que sigue (una pausa, ir a buscar
// algo) no va con ella: primero se hace.
const esPausa = (e: Escena) => e.tipo === "consigna" && /pausa|su turno|¡vamos|un punto más|a ordenar/i.test(e.titulo);

export function turnosDe(partes: Escena[]): { tema: De<"elegir">[]; turnos: Turno[] } {
  let k = 0;
  while (k < partes.length && partes[k].tipo === "elegir") k++;
  // Si solo hay que elegir, eso es la actividad (no el tema de otra cosa).
  if (k === partes.length) k = 0;
  const tema = partes.slice(0, k) as De<"elegir">[];
  const turnos: Turno[] = [];
  let intro: Turno["intro"] = [];
  const abrir = (t: Omit<Turno, "intro">) => {
    turnos.push({ intro, ...t });
    intro = [];
  };
  for (const e of partes.slice(k)) {
    const ultimo = turnos[turnos.length - 1];
    switch (e.tipo) {
      case "consigna":
      case "cuidados":
        intro.push(e);
        if (esPausa(e)) abrir({});
        break;
      case "decir":
        abrir({ pregunta: deDecir(e) });
        break;
      case "cartas":
        for (const c of e.cartas) abrir({ pregunta: deCarta(e, c) });
        break;
      case "lista":
      case "ordenar":
      case "elegir":
        // Lo que responde se anota debajo de la pregunta que lo pide.
        if (!intro.length && ultimo?.pregunta && !ultimo.foco && !ultimo.material) ultimo.foco = e;
        else abrir({ foco: e });
        break;
      case "material":
        if (!intro.length && ultimo?.pregunta && !ultimo.foco) ultimo.material = e;
        else abrir({ foco: e });
        break;
      case "leer":
      case "pasos":
        abrir({ foco: e });
        break;
    }
  }
  if (intro.length) abrir({});
  return { tema, turnos };
}

// La escena equivalente a un turno: lo que se lee con «Escuchar», la pista
// de «Ayuda» y lo que Clara sabe que tienen delante.
export function escenaDeTurno(t: Turno): Escena {
  const partes: Escena[] = [...t.intro];
  if (t.pregunta) partes.push({ tipo: "decir", titulo: t.pregunta.titulo, frase: t.pregunta.frase, otras: t.pregunta.otras, nota: t.pregunta.nota, pista: t.pregunta.siNo });
  if (t.foco) partes.push(t.foco);
  if (t.material) partes.push(t.material);
  return partes.length === 1 ? partes[0] : { tipo: "grupo", partes };
}

// Qué dice el botón que pasa al turno siguiente.
export function etiquetaSiguiente(actual: Turno, proximo: Turno | undefined): string {
  if (!proximo) return "Terminamos";
  const pregunta = (t: Turno) => !!t.pregunta && t.pregunta.frase.trim().endsWith("?");
  return pregunta(actual) && pregunta(proximo) && !proximo.intro.length ? "Otra pregunta" : "Lo que sigue";
}

// ─── La misión de la semana, al terminar ───

// Al contar que la hicieron, queda marcada la vez de hoy (si no la marcaron
// ya a mano en esta sesión).
export function marcasAlTerminar(marcas: boolean[], hecha: boolean, tocadas: boolean): boolean[] {
  if (!hecha || tocadas) return marcas;
  const k = marcas.indexOf(false);
  return k < 0 ? marcas : marcas.map((v, i) => v || i === k);
}

export const ejemploDe = (o: Opcion | null | undefined) => o?.ejemplo ?? "…";
