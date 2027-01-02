import { weekDays } from "./planWeek";
import { planDeFecha } from "../../supabase/functions/_shared/planVigente.ts";
import { rutaNutricion } from "./areas";
import type { EstadoDia } from "./menuNutricion";
import { DIAS_AVISO_CITA, diasHasta, horaLegible, textoCita, type Cita as CitaNutricion } from "./cita";

// El cálculo de los avisos del teléfono (sin nada del teléfono ni de la
// base): de las semanas publicadas de cada persona, qué avisar y cuándo. Lo
// usa src/lib/avisosLocales.ts y se prueba en avisosPlan.test.ts.
//
// Las reglas (2026-12-24):
//   - Como mucho 4 avisos por día y por teléfono, sumando a todas las
//     personas. Entran en este orden: actividades, fin de semana, cierre,
//     comida y resumen.
//   - Hasta 3 actividades en el día: cada una a su hora (o 15 minutos antes),
//     con [Empezar] y [En 30 min]. Con más, un aviso para la mañana, uno para
//     la tarde y uno para la noche. Las que caen a menos de 30 minutos de
//     otra siempre van juntas.
//   - 7:30 a.m., resumen: solo si hay actividades sin hora, o si la familia
//     apagó el aviso de cada actividad.
//   - Cierre (7:00 p.m., o la hora que elija la familia): lo que quedó sin
//     registrar y qué dejar a mano para mañana. Nunca junto a una actividad.
//   - Último día de la semana, 5:00 p.m.: lo que hicieron y la evaluación.
//   - Comida y agua: solo si la familia lo activa o hay un objetivo de
//     nutrición. Si no entra en el tope, va como una línea del cierre.
//   - Cita con la nutricionista: tres días antes y el mismo día, a las 9 de
//     la mañana (antes, si la cita es temprano). Va primero en el tope, y
//     suena aunque nadie haya abierto la app esos días.
//   - Si nadie abre la app ni registra: desde el tercer día, un aviso por
//     día; desde el séptimo, uno por semana (cuatro, y nada más).
// El participante (la persona que hace las actividades) recibe menos y más
// simple: nunca «quedó sin registrar». La familia puede apagar los avisos de
// su teléfono. Nada en las horas de silencio (de 9 p.m. a 7 a.m., o las que
// elija la familia).

export const HORIZONTE_DIAS = 7;
// iOS guarda hasta 64 avisos programados por app (quedan unos libres para
// los «En 30 min»).
const MAXIMO = 58;
export const TOPE_DIARIO = 4;
const SUELTAS = 3;
// Días sin abrir la app: desde cuál baja a uno por día y a uno por semana.
const DIAS_UNO_POR_DIA = 3;
const DIAS_UNO_POR_SEMANA = 7;
const SEMANAS_DE_VUELTA = 4;
const JUNTAS_MIN = 30;
const RESUMEN_MIN = 7 * 60 + 30;
const FIN_SEMANA_MIN = 17 * 60;
const EVALUAR_DIA_MIN = 20 * 60;
const CITA_MIN = 9 * 60;
const COMIDA = [
  { comida: "almuerzo", min: 13 * 60 + 30 },
  { comida: "cena", min: 20 * 60 },
] as const;

export interface Servicios {
  avisos_app?: "local" | "apagado";
  app?: { resumen?: boolean; actividad?: boolean; cierre?: boolean; semana?: boolean; comida?: boolean };
}

export interface Preferencias {
  resumen: boolean;
  actividad: boolean;
  cierre: boolean;
  // Recordatorios de comida y agua por día (0: apagado).
  comida: 0 | 1 | 2;
  anticipacion: 0 | 15;
  canal: "app" | "whatsapp";
  // Horas en punto: silencio desde/hasta y la del cierre del día.
  silencio_desde: number;
  silencio_hasta: number;
  cierre_hora: number;
}
export const PREFERENCIAS_POR_DEFECTO: Preferencias = { resumen: true, actividad: true, cierre: true, comida: 0, anticipacion: 0, canal: "app", silencio_desde: 21, silencio_hasta: 7, cierre_hora: 19 };

export interface Tarea {
  id: string;
  dia: string;
  hora: string | null;
  titulo: string;
  estado: string;
  duracion?: string | null;
  media_resources: { materiales: string | null } | { materiales: string | null }[] | null;
}

export type TipoAviso = "actividad" | "grupo" | "franja" | "resumen" | "cierre" | "comida" | "cita" | "evaluar" | "volver";

export interface Aviso {
  id: number;
  title: string;
  body: string;
  at: Date;
  // «actividad»: [Empezar] [En 30 min]; «actividad-simple»: [Empezar].
  actionTypeId?: "actividad" | "actividad-simple";
  // Los avisos de una misma persona se agrupan en el teléfono.
  grupo: string;
  extra: { ruta: string; patientId: string; tipo: TipoAviso; posponerId?: number; tareas?: string[] };
}

export interface PersonaConPlanes {
  id: string;
  nombre: string;
  relation: string;
  // Solo para la cuenta del participante: si la familia dejó encendidos los
  // avisos de su teléfono (por defecto, sí).
  avisos_participante?: boolean;
  // Solo para la cuenta del participante: si una familia la acompaña. Entonces
  // la comida la anota la familia, y su teléfono no lo recuerda.
  con_familia?: boolean;
  // Lo que ya está anotado hoy, y si toca el peso del mes.
  comidaHoy?: { anotadas: string[]; medir: boolean };
  // false: a esta persona no se le recuerda la comida (sin objetivo de
  // nutrición y sin que la familia lo haya pedido).
  comida?: boolean;
  // Con Nutrición activa: cómo va el menú de hoy. No se le recuerda la comida
  // a una hora fija: se pide evaluar el día, y solo cuando lo completan.
  menuHoy?: EstadoDia;
  // La próxima cita con la nutricionista (con Nutrición activa).
  cita?: CitaNutricion | null;
  planes: { id?: string; publish_at: string; origen?: string | null; family_reviewed_at?: string | null; plan_tasks: Tarea[] | null }[];
}

// Un número estable por aviso (los avisos se identifican con enteros). El
// servidor calcula los mismos (supabase/functions/_shared/avisosIds.ts) para
// cancelar en silencio el aviso de una actividad que otra persona registró.
export function idDe(clave: string) {
  let h = 0;
  for (const c of clave) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return Math.abs(h) % 2_000_000_000;
}
export const idActividad = (patientId: string, taskId: string) => idDe(`${patientId}|${taskId}|act`);
export const idPospuesto = (patientId: string, taskId: string) => idDe(`${patientId}|${taskId}|pos`);

const minutosDe = (hora: string) => {
  const [hh, mm] = hora.slice(0, 5).split(":").map(Number);
  return hh * 60 + mm;
};
const aLas = (base: Date, minutos: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate(), Math.floor(minutos / 60), minutos % 60, 0, 0);
const claveDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const pendiente = (t: Tarea) => t.estado === "pendiente" || t.estado === "futuro";
const conHora = (t: Tarea) => /^\d{2}:\d{2}/.test(t.hora ?? "");

// «10-15 min», «De 5 a 10 minutos.», «10–15 minutos» → «unos 10 a 15 minutos».
export function duracionCorta(d: string | null | undefined): string | null {
  const m = (d ?? "").match(/(\d+)\s*(?:(?:-|–|a)\s*(\d+))?/);
  if (!m) return null;
  return m[2] ? `unos ${m[1]} a ${m[2]} minutos` : `unos ${m[1]} minutos`;
}

// Igual que los recordatorios de WhatsApp: lo esencial de cada material.
function materialesSimples(lista: string[]): string {
  const cortos = [
    ...new Set(
      lista
        .flatMap((m) => m.split("\n"))
        .map((m) => m.split(/[:(.]/)[0].trim().replace(/;$/, ""))
        .flatMap((m) => m.split(/;\s*/))
        .map((m) => m.trim())
        .filter((m) => m.length > 0)
        .map((m) => (m.length > 45 ? m.split(",")[0].trim() : m))
        .map((m) => (m.length > 45 ? m.slice(0, 45).replace(/[\s,]+\S*$/, "") : m))
        .map((m) => m.charAt(0).toLowerCase() + m.slice(1)),
    ),
  ].slice(0, 3);
  return enLista(cortos);
}
const enLista = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

const materialDe = (t: Tarea) => (Array.isArray(t.media_resources) ? t.media_resources[0] : t.media_resources)?.materiales?.trim();
const actividades = (n: number) => (n === 1 ? "1 actividad" : `${n} actividades`);

// Una actividad con la persona que la hace.
interface Cita {
  p: PersonaConPlanes;
  t: Tarea;
  min: number;
}

// Las que caen a menos de 30 minutos de la primera del grupo van juntas.
function agrupar(citas: Cita[]): Cita[][] {
  const grupos: Cita[][] = [];
  for (const c of citas) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && c.min - ultimo[0].min < JUNTAS_MIN) ultimo.push(c);
    else grupos.push([c]);
  }
  return grupos;
}
const franjaDe = (min: number) => (min < 12 * 60 ? 0 : min < 18 * 60 ? 1 : 2);
const FRANJAS = ["Esta mañana", "Esta tarde", "Esta noche"];

const esPropia = (p: PersonaConPlanes) => p.relation === "participante";
const primerNombre = (p: PersonaConPlanes) => p.nombre.split(" ")[0];
const inicioDe = (p: PersonaConPlanes) => (esPropia(p) ? "/app/participante/hoy" : "/app/hoy");
const grupoDe = (p: PersonaConPlanes) => `persona-${p.id}`;
const personasDe = (citas: Cita[]) => [...new Set(citas.map((c) => c.p))];

// «Esteban: «Memoria» y «Baile»» si hay varias personas; si no, solo los títulos.
function titulosDe(citas: Cita[], maximo = 3): string {
  const ps = personasDe(citas);
  const lista = (xs: Cita[]) => {
    const t = xs.slice(0, maximo).map((c) => `«${c.t.titulo}»`);
    return xs.length > maximo ? `${t.join(", ")} y ${xs.length - maximo} más` : enLista(t);
  };
  return ps.length === 1 ? lista(citas) : ps.map((p) => `${primerNombre(p)}: ${lista(citas.filter((c) => c.p === p))}`).join(". ");
}

// null = la app no avisa (apagado desde Administración, o la cuenta eligió
// WhatsApp).
export function construirAvisos(s: Servicios, prefs: Preferencias, todas: PersonaConPlanes[], ahora: Date): Aviso[] | null {
  if (s.avisos_app !== "local") return null;
  if (prefs.canal === "whatsapp") return null;
  const adm = { resumen: true, actividad: true, cierre: true, comida: true, ...(s.app ?? {}) };
  const enSilencio = (m: number) => m >= prefs.silencio_desde * 60 || m < prefs.silencio_hasta * 60;
  const conActividad = adm.actividad && prefs.actividad;
  const personas = todas.filter((p) => !(esPropia(p) && p.avisos_participante === false));

  // Cada actividad con su fecha real.
  const porDia = new Map<string, { p: PersonaConPlanes; t: Tarea }[]>();
  for (const p of personas) {
    for (const pl of p.planes ?? []) {
      const dias = weekDays(new Date(pl.publish_at));
      for (const t of pl.plan_tasks ?? []) {
        const d = dias.find((x) => x.dia === t.dia)?.date;
        // Solo lo que la app muestra ese día (ver planVigente.ts).
        if (d && planDeFecha(p.planes, claveDia(d), ahora) === pl) porDia.set(claveDia(d), [...(porDia.get(claveDia(d)) ?? []), { p, t }]);
      }
    }
  }

  const avisos: Aviso[] = [];
  for (let i = 0; i < DIAS_UNO_POR_SEMANA; i++) {
    const fecha = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + i);
    const manana = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 1);
    const dia = claveDia(fecha);
    const pend = (porDia.get(dia) ?? []).filter((x) => pendiente(x.t));
    // Con las ya registradas también: así el día se agrupa igual antes y
    // después de anotar, y el tope cuenta lo que ya sonó.
    const todasCitas: Cita[] = (porDia.get(dia) ?? [])
      .filter((x) => conHora(x.t))
      .map((x) => ({ ...x, min: minutosDe(x.t.hora!) }))
      .sort((a, b) => a.min - b.min);
    const citas = todasCitas.filter((c) => pendiente(c.t));
    const sinHora = pend.filter((x) => !conHora(x.t));
    const suena = (c: Cita) => !enSilencio(c.min - (esPropia(c.p) ? 0 : prefs.anticipacion));
    const audibles = citas.filter(suena);
    const vale = (min: number) => !enSilencio(min) && aLas(fecha, min) > ahora;
    // El primer momento libre desde `min`: a media hora o más de toda actividad.
    const libreDesde = (min: number) => {
      while (citas.some((c) => Math.abs(c.min - min) < JUNTAS_MIN)) min += JUNTAS_MIN;
      return min;
    };

    // Un aviso para una o varias actividades.
    const avisoDe = (g: Cita[], tipo: "grupo" | "franja", rotulo: string | null, clave: string): Aviso => {
      const { p, t } = g[0];
      const propia = esPropia(p);
      const at = aLas(fecha, g[0].min - (propia ? 0 : prefs.anticipacion));
      const cuando = !propia && prefs.anticipacion ? `En ${prefs.anticipacion} minutos` : "Ahora";
      if (g.length === 1) {
        const dur = duracionCorta(t.duracion);
        return {
          id: idActividad(p.id, t.id),
          title: propia ? `Es hora de: ${t.titulo}` : `${cuando}: ${t.titulo}`,
          body: propia ? "Tocá para empezar." : `Con ${primerNombre(p)}${dur ? `, ${dur}` : ""}.`,
          at,
          actionTypeId: propia ? "actividad-simple" : "actividad",
          grupo: grupoDe(p),
          extra: { ruta: `${propia ? "/app/participante/actividad" : "/app/hoy/actividad"}/${t.id}/pasos`, patientId: p.id, tipo: "actividad", posponerId: idPospuesto(p.id, t.id), tareas: [t.id] },
        };
      }
      const varias = personasDe(g).length > 1;
      const titulo = rotulo ? `${rotulo}: ${actividades(g.length)}` : propia ? `Es hora de ${actividades(g.length)}` : `${cuando}: ${actividades(g.length)}`;
      return {
        id: idDe(`${clave}|${tipo}`),
        title: titulo,
        body: propia ? `${titulosDe(g)}. Tocá para empezar.` : varias ? `${titulosDe(g)}.` : `${titulosDe(g)}. Con ${primerNombre(p)}.`,
        at,
        actionTypeId: propia ? "actividad-simple" : "actividad",
        grupo: grupoDe(p),
        extra: { ruta: inicioDe(p), patientId: p.id, tipo, posponerId: idDe(`${clave}|${tipo}-pos`), tareas: g.map((c) => c.t.id) },
      };
    };

    // La cita con la nutricionista.
    const deCita: Aviso[] = [];
    let citasDelDia = 0;
    for (const p of personas) {
      const c = p.cita;
      if (!c || (esPropia(p) && p.con_familia)) continue;
      const faltan = diasHasta(c.fecha, dia);
      if (faltan !== 0 && faltan !== DIAS_AVISO_CITA) continue;
      // El mismo día, al menos una hora antes.
      const tope = faltan === 0 && c.hora ? minutosDe(c.hora) - 60 : 24 * 60;
      let min = Math.min(Math.max(CITA_MIN, prefs.silencio_hasta * 60), tope);
      if (libreDesde(min) <= tope) min = libreDesde(min);
      if (enSilencio(min)) continue;
      citasDelDia++;
      const at = aLas(fecha, min);
      if (at <= ahora) continue;
      const texto = faltan > 0 ? textoCita(c) : c.hora ? `A las ${horaLegible(c.hora)}` : "Es hoy";
      deCita.push({
        id: idDe(`${p.id}|cita|${dia}`),
        title: `${faltan === 0 ? "Hoy" : `En ${DIAS_AVISO_CITA} días`}: cita con la nutricionista`,
        body: `${esPropia(p) ? "" : `${primerNombre(p)}: `}${texto}.`.replace("..", "."),
        at,
        grupo: grupoDe(p),
        extra: { ruta: rutaNutricion("indicaciones", esPropia(p)), patientId: p.id, tipo: "cita" },
      });
    }
    avisos.push(...deCita);

    // Varios días sin abrir la app: un solo aviso, con todo el día.
    if (i >= DIAS_UNO_POR_DIA) {
      if (conActividad && audibles.length && vale(audibles[0].min)) avisos.push(avisoDe(audibles, "franja", "Hoy", `dia|${dia}`));
      continue;
    }

    const delDia: Aviso[] = [];
    // Los lugares se cuentan aunque el aviso ya haya sonado: si se abre la
    // app a media tarde, el día sigue teniendo el mismo tope.
    let lugares = TOPE_DIARIO - citasDelDia;
    const poner = (a: Aviso) => {
      lugares--;
      if (a.at > ahora) delDia.push(a);
    };

    if (conActividad) {
      const todas = todasCitas.filter(suena);
      const sueltas = agrupar(todas);
      const enFranjas = sueltas.length > SUELTAS;
      const grupos = enFranjas ? [0, 1, 2].map((f) => todas.filter((c) => franjaDe(c.min) === f)).filter((g) => g.length) : sueltas;
      for (const g of grupos) {
        const quedan = g.filter((c) => pendiente(c.t));
        const f = franjaDe(g[0].min);
        if (quedan.length) poner(avisoDe(quedan, enFranjas ? "franja" : "grupo", enFranjas ? FRANJAS[f] : null, enFranjas ? `franja|${dia}|${f}` : `${g[0].p.id}|${dia}|${g[0].t.hora!.slice(0, 5)}`));
        else if (aLas(fecha, g[0].min) <= ahora) lugares--;
      }
    }

    // Último día de la semana: lo que hicieron, y contarle al equipo cómo
    // estuvo (una vez, si hubo avances y todavía no la evaluaron).
    for (const p of personas) {
      const pl = (p.planes ?? []).find((x) => {
        const dias = weekDays(new Date(x.publish_at));
        return claveDia(dias[dias.length - 1].date) === dia;
      });
      const hechas = (pl?.plan_tasks ?? []).filter((t) => t.estado === "realizado" || t.estado === "parcial").length;
      if (!pl?.id || pl.family_reviewed_at || hechas === 0 || lugares <= 0) continue;
      const propia = esPropia(p);
      const evalua = !(propia && p.con_familia);
      const min = libreDesde(FIN_SEMANA_MIN);
      if (enSilencio(min)) continue;
      poner({
        id: idDe(`${p.id}|${pl.id}|evaluar`),
        title: propia ? `Esta semana hiciste ${actividades(hechas)}` : `Esta semana: ${actividades(hechas)} con ${primerNombre(p)}`,
        body: evalua ? "¡Qué bien! Contanos cómo estuvo: son tres preguntas, y con eso el equipo prepara la próxima." : "¡Qué bien! Cada una suma.",
        at: aLas(fecha, min),
        grupo: grupoDe(p),
        extra: { ruta: evalua ? `${propia ? "/app/participante" : "/app"}/revision?plan=${pl.id}` : inicioDe(p), patientId: p.id, tipo: "evaluar" },
      });
    }

    // Cierre del día, uno por teléfono.
    let cierre: Aviso | null = null;
    if (adm.cierre && prefs.cierre && lugares > 0) {
      const min = libreDesde(prefs.cierre_hora * 60);
      const sinRegistrar = pend.filter((x) => !esPropia(x.p) && (!conHora(x.t) || minutosDe(x.t.hora!) < min));
      const paraManana = (porDia.get(claveDia(manana)) ?? []).filter((x) => pendiente(x.t) && materialDe(x.t));
      const preparar = materialesSimples(paraManana.map((x) => materialDe(x.t)!));
      const partes: string[] = [];
      if (sinRegistrar.length) {
        const nombres = sinRegistrar.map((x) => `«${x.t.titulo}»`);
        partes.push(`Si hicieron ${nombres.length > 2 ? `${nombres.slice(0, 2).join(", ")} y las otras` : enLista(nombres)}, ${nombres.length === 1 ? "podés anotarla" : "podés anotarlas"}.`);
      }
      if (preparar) partes.push(`Para mañana, dejá a mano: ${preparar}.`);
      if (partes.length && !enSilencio(min)) {
        const p = (sinRegistrar[0] ?? paraManana[0]).p;
        // Una sola por registrar: esa actividad. Solo materiales: el día de
        // mañana en Mi semana. Varias: Hoy.
        const ruta = esPropia(p)
          ? inicioDe(p)
          : sinRegistrar.length === 1
            ? `/app/hoy/actividad/${sinRegistrar[0].t.id}`
            : sinRegistrar.length === 0
              ? `/app/plan#dia-${paraManana[0].t.dia}`
              : inicioDe(p);
        cierre = {
          id: idDe(`${dia}|cierre`),
          title: sinRegistrar.length ? "Antes de terminar el día" : "Para mañana",
          body: partes.join(" "),
          at: aLas(fecha, min),
          grupo: grupoDe(p),
          extra: { ruta, patientId: p.id, tipo: "cierre" },
        };
        poner(cierre);
      }
    }

    // Comida y agua: solo con el programa en marcha. Una por comida y por
    // teléfono; si acompaña a varias personas, las nombra juntas.
    if (adm.comida && prefs.comida > 0) {
      for (const c of COMIDA.slice(0, prefs.comida)) {
        const quienes = personas.filter((p) => p.comida !== false && !p.menuHoy && p.planes.length > 0 && !(esPropia(p) && p.con_familia) && !(i === 0 && p.comidaHoy?.anotadas.includes(c.comida)));
        if (!quienes.length) continue;
        const min = libreDesde(c.min);
        if (enSilencio(min)) continue;
        if (lugares <= 0) {
          if (cierre && !cierre.body.includes("comida")) cierre.body += " Y si querés, anotá la comida y el agua de hoy.";
          continue;
        }
        const p = quienes[0];
        poner({
          id: idDe(`${dia}|comida|${c.comida}`),
          title: esPropia(p) ? "Tu comida y tu agua" : `Comida y agua de ${enLista(quienes.map(primerNombre))}`,
          body: `${c.comida === "almuerzo" ? "¿Cómo estuvo el almuerzo?" : "¿Cómo estuvo la cena?"} Anotalo con un toque, junto con los vasos de agua.${i === 0 && quienes.some((x) => x.comidaHoy?.medir) ? " Toca también el peso de este mes." : ""}`,
          at: aLas(fecha, min),
          grupo: grupoDe(p),
          extra: { ruta: esPropia(p) ? "/app/participante/comida" : "/app/comida", patientId: p.id, tipo: "comida" },
        });
      }
    }

    // Con menú de Nutrición: evaluar el día, solo si hoy ya lo completaron.
    if (adm.comida && prefs.comida > 0 && i === 0) {
      for (const p of personas.filter((x) => x.menuHoy === "completo" && x.comida !== false && !(esPropia(x) && x.con_familia))) {
        const enUnRato = ahora.getHours() * 60 + ahora.getMinutes() + 15;
        const min = libreDesde(Math.max(EVALUAR_DIA_MIN, enUnRato));
        if (enSilencio(min)) continue;
        if (lugares <= 0) {
          if (cierre && !cierre.body.includes("comida")) cierre.body += ` Y ya pueden evaluar el día de comida${esPropia(p) ? "" : ` de ${primerNombre(p)}`}.`;
          continue;
        }
        poner({
          id: idDe(`${dia}|comida|dia|${p.id}`),
          title: esPropia(p) ? "Evaluá tu día de comida" : `Evaluar el día de comida de ${primerNombre(p)}`,
          body: `¡Menú completo! Contanos cuánto ${esPropia(p) ? "comiste" : "comió"} y los vasos de agua: es un minuto.`,
          at: aLas(fecha, min),
          grupo: grupoDe(p),
          extra: { ruta: `${rutaNutricion("dia", esPropia(p))}?fecha=${dia}`, patientId: p.id, tipo: "comida" },
        });
      }
    }

    // Resumen de la mañana: lo que ningún otro aviso va a decir.
    const delResumen = pend.filter((x) => !esPropia(x.p));
    if (adm.resumen && prefs.resumen && lugares > 0 && delResumen.length && (!conActividad || sinHora.some((x) => !esPropia(x.p)))) {
      const min = Math.max(RESUMEN_MIN, prefs.silencio_hasta * 60);
      if (vale(min) && !(citas[0] && citas[0].min < min + 15)) {
        const varias = new Set(delResumen.map((x) => x.p)).size > 1;
        const lineas = [
          ...citas.filter((c) => !esPropia(c.p)).map((c) => `${horaLegible(c.t.hora!)} ${c.t.titulo}`),
          ...sinHora.filter((x) => !esPropia(x.p)).map((x) => `${x.t.titulo} (a la hora que puedan)`),
        ];
        poner({
          id: idDe(`${dia}|resumen`),
          title: varias ? `Hoy: ${actividades(delResumen.length)}` : `Hoy con ${primerNombre(delResumen[0].p)}: ${actividades(delResumen.length)}`,
          body: lineas.slice(0, 3).join(" · ") + (lineas.length > 3 ? ` · y ${lineas.length - 3} más` : ""),
          at: aLas(fecha, min),
          grupo: grupoDe(delResumen[0].p),
          extra: { ruta: inicioDe(delResumen[0].p), patientId: delResumen[0].p.id, tipo: "resumen" },
        });
      }
    }
    avisos.push(...delDia);
  }

  // Una semana o más sin abrir la app: una invitación por semana.
  const conPrograma = personas.filter((p) => p.planes.length > 0);
  if (conActividad && conPrograma.length) {
    const p = conPrograma[0];
    for (let n = 1; n <= SEMANAS_DE_VUELTA; n++) {
      const fecha = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + n * DIAS_UNO_POR_SEMANA);
      avisos.push({
        id: idDe(`volver|${n}`),
        title: esPropia(p) ? "¿Hacemos una actividad?" : `¿Retomamos con ${enLista(conPrograma.map(primerNombre))}?`,
        body: `Cuando ${esPropia(p) ? "quieras" : "quieran"}, acá seguimos. Con una actividad corta ya alcanza.`,
        at: aLas(fecha, 10 * 60),
        grupo: grupoDe(p),
        extra: { ruta: inicioDe(p), patientId: p.id, tipo: "volver" },
      });
    }
  }
  return avisos.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAXIMO);
}

// Cuántas actividades de hoy quedan sin registrar, sumando todas las
// personas: el número del ícono de la app.
export function pendientesDeHoy(personas: PersonaConPlanes[], ahora: Date): number {
  const hoy = claveDia(ahora);
  let n = 0;
  for (const p of personas) {
    for (const pl of p.planes ?? []) {
      const dias = weekDays(new Date(pl.publish_at));
      for (const t of pl.plan_tasks ?? []) {
        const d = dias.find((x) => x.dia === t.dia)?.date;
        if (d && claveDia(d) === hoy && pendiente(t) && planDeFecha(p.planes, hoy, ahora) === pl) n++;
      }
    }
  }
  return n;
}
