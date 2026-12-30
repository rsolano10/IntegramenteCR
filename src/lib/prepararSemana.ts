// La próxima semana, ya preparada a partir de la última: queda lo que
// funcionó, se cambia lo que no y se ajusta el nivel de los juegos. Cada
// cambio dice por qué. Nada se publica solo. Puro, con pruebas.
import type { ResourceModulo } from "./modulos";
import type { Nivel } from "./actividades/contrato";
import { evaluarAsignacion, gruposDeLaSemana, type PerfilRecursos, type RecursoAsignable } from "./reglasRecursos";

export interface TareaPrevia {
  dia: string;
  hora: string | null;
  titulo: string;
  estado: string;
  media_resource_id: string | null;
  dificultad_percibida?: string | null;
  nivel_interactivo?: Nivel | null;
  indicacion_individual?: string | null;
  doble_tarea?: boolean | null;
}

export interface RecursoSemana extends RecursoAsignable {
  id: string;
  titulo: string;
  modulo: ResourceModulo;
  activo?: boolean;
}

export interface CambioPreparado {
  quitado: string;
  puesto: string | null;
  motivo: string;
}

export interface TareaPreparada {
  recursoId: string;
  dia: string;
  hora: string;
  nivel: Nivel | null;
  indicacion: string;
  dobleTarea: boolean;
}

export interface SemanaPreparada {
  tareas: TareaPreparada[];
  cambios: CambioPreparado[];
  iguales: number;
  // De la anterior, las que nadie registró: de esas no se sabe cómo le fue.
  sinRegistrar: number;
}

const MINUSCULA: Record<string, string> = { no: "No se hizo", dificil: "Resultó difícil" };

// `repetir`: igual a la anterior; solo sale lo que ya no se puede asignar.
export function prepararSemana({
  previas,
  catalogo,
  perfil,
  dias,
  modo,
  usados = [],
}: {
  previas: TareaPrevia[];
  catalogo: RecursoSemana[];
  perfil: PerfilRecursos;
  dias: { dia: string }[];
  modo: "ajustada" | "repetir";
  // Recursos de semanas anteriores: se prefiere lo que todavía no hizo.
  usados?: string[];
}): SemanaPreparada {
  const porId = new Map(catalogo.map((r) => [r.id, r]));
  const enDias = new Set(dias.map((d) => d.dia));
  const cambios: CambioPreparado[] = [];
  const tareas: TareaPreparada[] = [];
  const elegidos: RecursoSemana[] = [];
  let iguales = 0;
  const base = previas.filter((t) => t.media_resource_id && enDias.has(t.dia));
  const enUso = new Set(base.map((t) => t.media_resource_id!));
  const yaHechos = new Set(usados);
  // El mismo recurso repetido en la semana se decide una sola vez, con lo peor
  // que pasó: si un día no se hizo y otro sí, se queda.
  const resultado = new Map<string, "bien" | "no" | "dificil">();
  for (const t of base) {
    const id = t.media_resource_id!;
    const este = t.dificultad_percibida === "dificil" ? "dificil" : t.estado === "no" ? "no" : "bien";
    const antes = resultado.get(id);
    resultado.set(id, antes === undefined ? este : antes === "dificil" || este === "dificil" ? "dificil" : antes === "bien" || este === "bien" ? "bien" : "no");
  }
  const decidido = new Map<string, RecursoSemana | null>();

  for (const t of base) {
    const id = t.media_resource_id!;
    if (!decidido.has(id)) {
      const actual = porId.get(id);
      const grupos = gruposDeLaSemana(elegidos);
      const conIndicacionIndividual = !!t.indicacion_individual?.trim();
      const ev = actual ? evaluarAsignacion(actual, perfil, { gruposSemana: grupos, conIndicacionIndividual }) : ({ permitido: false, motivo: "Ya no está en la biblioteca." } as const);
      const como = resultado.get(id)!;
      // Los juegos difíciles bajan de nivel; no hace falta cambiarlos.
      const esJuego = !!t.nivel_interactivo;
      const cambiar = !ev.permitido || (modo === "ajustada" && (como === "no" || (como === "dificil" && !esJuego)));
      if (!cambiar) {
        decidido.set(id, actual!);
        elegidos.push(actual!);
      } else {
        const motivo = !ev.permitido ? ev.motivo : `${MINUSCULA[como]} la semana pasada.`;
        const modulo = actual?.modulo;
        const nuevo =
          modulo === undefined
            ? undefined
            : catalogo
                .filter((c) => c.modulo === modulo && c.activo !== false && c.estado_clinico === "aprobado" && !enUso.has(c.id) && evaluarAsignacion(c, perfil, { gruposSemana: grupos }).permitido)
                .sort((a, b) => Number(yaHechos.has(a.id)) - Number(yaHechos.has(b.id)) || (a.codigo ?? "").localeCompare(b.codigo ?? ""))[0];
        if (!nuevo && ev.permitido) {
          // Sin reemplazo posible: mejor lo conocido que un día vacío.
          decidido.set(id, actual!);
          elegidos.push(actual!);
        } else {
          decidido.set(id, nuevo ?? null);
          if (nuevo) {
            enUso.add(nuevo.id);
            elegidos.push(nuevo);
          }
          cambios.push({ quitado: actual?.titulo ?? t.titulo, puesto: nuevo?.titulo ?? null, motivo });
        }
      }
    }
    const r = decidido.get(id);
    if (!r) continue;
    const mismo = r.id === id;
    if (mismo) iguales++;
    tareas.push({
      recursoId: r.id,
      dia: t.dia,
      hora: t.hora ?? "",
      // Se respeta el nivel que ya tenía; subir o bajar lo sugiere el historial.
      nivel: mismo ? (t.nivel_interactivo ?? null) : null,
      indicacion: mismo ? (t.indicacion_individual ?? "") : "",
      dobleTarea: mismo && !!t.doble_tarea,
    });
  }
  const sinRegistrar = base.filter((t) => t.estado === "pendiente" || t.estado === "futuro").length;
  return { tareas, cambios, iguales, sinRegistrar };
}
