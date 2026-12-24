import { weekDays } from "./planWeek";

// El cálculo de los avisos del teléfono (sin nada del teléfono ni de la
// base): de las semanas publicadas de cada persona, qué avisar y cuándo. Lo
// usa src/lib/avisosLocales.ts y se prueba en avisosPlan.test.ts.
//
// El día de una familia:
//   - 7:30 a.m., resumen: las actividades del día en un vistazo (solo si hay
//     dos o más, o alguna sin hora; con una sola alcanza su propio aviso).
//   - A la hora de cada actividad (o 15 minutos antes, si la familia lo
//     eligió), con [Empezar] y [En 30 min]. Las que caen a menos de 30
//     minutos de otra van en un solo aviso.
//   - 7:00 p.m., cierre: si quedó algo sin registrar, una línea amable; y
//     qué dejar a mano para mañana.
//   - 1:30 p.m., comida y agua: un recordatorio para anotar cuánto comió y
//     los vasos de agua; al tocarlo se abre esa pantalla. Si la familia lo
//     pide, también a las 8:00 p.m. (la cena). Si ya está anotado, no suena.
// El participante (la persona que hace las actividades) recibe menos y más
// simple: solo el aviso a la hora de cada actividad y qué preparar, nunca
// «quedó sin registrar». La familia puede apagar los avisos de su teléfono.
// Nada entre las 9:00 p.m. y las 7:00 a.m.

export const HORIZONTE_DIAS = 7;
// iOS guarda hasta 64 avisos programados por app (quedan unos libres para
// los «En 30 min»).
const MAXIMO = 58;
const SILENCIO_DESDE = 21 * 60;
const SILENCIO_HASTA = 7 * 60;
const JUNTAS_MIN = 30;
const RESUMEN = { h: 7, min: 30 };
const CIERRE = { h: 19, min: 0 };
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
}
export const PREFERENCIAS_POR_DEFECTO: Preferencias = { resumen: true, actividad: true, cierre: true, comida: 1, anticipacion: 0, canal: "app" };

export interface Tarea {
  id: string;
  dia: string;
  hora: string | null;
  titulo: string;
  estado: string;
  duracion?: string | null;
  media_resources: { materiales: string | null } | { materiales: string | null }[] | null;
}

export type TipoAviso = "actividad" | "grupo" | "resumen" | "cierre" | "comida";

export interface Aviso {
  id: number;
  title: string;
  body: string;
  at: Date;
  // «actividad»: [Empezar] [En 30 min]; «actividad-simple»: [Empezar].
  actionTypeId?: "actividad" | "actividad-simple";
  // Los avisos de una misma persona se agrupan en el teléfono.
  grupo: string;
  extra: { ruta: string; patientId: string; tipo: TipoAviso; posponerId?: number };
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
  planes: { publish_at: string; plan_tasks: Tarea[] | null }[];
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
const horaLegible = (h: string) => {
  const [hh, mm] = h.slice(0, 5).split(":").map(Number);
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`;
};
const aLas = (base: Date, minutos: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate(), Math.floor(minutos / 60), minutos % 60, 0, 0);
const claveDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const enSilencio = (minutos: number) => minutos >= SILENCIO_DESDE || minutos < SILENCIO_HASTA;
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

// Las actividades con hora que caen a menos de 30 minutos de la anterior
// del grupo van en un solo aviso.
function agrupar(tareas: Tarea[]): Tarea[][] {
  const grupos: Tarea[][] = [];
  for (const t of tareas) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && minutosDe(t.hora!) - minutosDe(ultimo[0].hora!) < JUNTAS_MIN) ultimo.push(t);
    else grupos.push([t]);
  }
  return grupos;
}

// null = la app no avisa (apagado desde Administración, o la cuenta eligió
// WhatsApp, o la familia apagó el teléfono del participante).
export function construirAvisos(s: Servicios, prefs: Preferencias, personas: PersonaConPlanes[], ahora: Date): Aviso[] | null {
  if (s.avisos_app !== "local") return null;
  if (prefs.canal === "whatsapp") return null;
  const adm = { resumen: true, actividad: true, cierre: true, comida: true, ...(s.app ?? {}) };
  const hasta = new Date(ahora.getTime() + HORIZONTE_DIAS * 86400_000);
  const vale = (at: Date) => at > ahora && at <= hasta;
  const avisos: Aviso[] = [];
  const deComida: Aviso[] = [];

  for (const p of personas) {
    const propia = p.relation === "participante";
    if (propia && p.avisos_participante === false) continue;
    const primer = p.nombre.split(" ")[0];
    const con = propia ? "" : `Con ${primer}`;
    const inicio = propia ? "/app/participante/hoy" : "/app/hoy";
    const rutaActividad = (id: string) => `${propia ? "/app/participante/actividad" : "/app/hoy/actividad"}/${id}/pasos`;
    const grupo = `persona-${p.id}`;

    // Cada actividad con su fecha real.
    const porDia = new Map<string, { fecha: Date; tareas: Tarea[] }>();
    for (const pl of p.planes ?? []) {
      const dias = weekDays(new Date(pl.publish_at));
      for (const t of pl.plan_tasks ?? []) {
        const d = dias.find((x) => x.dia === t.dia)?.date;
        if (!d) continue;
        const k = claveDia(d);
        const x = porDia.get(k) ?? { fecha: d, tareas: [] };
        x.tareas.push(t);
        porDia.set(k, x);
      }
    }
    const tareasDe = (d: Date) => porDia.get(claveDia(d))?.tareas ?? [];

    // Un día más que el horizonte: el cierre de hoy prepara lo de mañana.
    for (let i = 0; i <= HORIZONTE_DIAS; i++) {
      const fecha = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + i);
      const tareas = tareasDe(fecha);
      const pendientes = tareas.filter(pendiente);
      const conHoraPend = pendientes.filter(conHora).sort((a, b) => minutosDe(a.hora!) - minutosDe(b.hora!));
      const grupos = agrupar(conHoraPend);

      // A la hora de cada actividad.
      if (adm.actividad && prefs.actividad) {
        for (const g of grupos) {
          const min = minutosDe(g[0].hora!) - (propia ? 0 : prefs.anticipacion);
          if (enSilencio(min)) continue;
          const at = aLas(fecha, min);
          if (!vale(at)) continue;
          const cuando = !propia && prefs.anticipacion ? `En ${prefs.anticipacion} minutos` : "Ahora";
          if (g.length === 1) {
            const t = g[0];
            const dur = duracionCorta(t.duracion);
            avisos.push({
              id: idActividad(p.id, t.id),
              title: propia ? `Es hora de: ${t.titulo}` : `${cuando}: ${t.titulo}`,
              body: propia ? "Tocá para empezar." : `${con}${dur ? `, ${dur}` : ""}.`,
              at,
              actionTypeId: propia ? "actividad-simple" : "actividad",
              grupo,
              extra: { ruta: rutaActividad(t.id), patientId: p.id, tipo: "actividad", posponerId: idPospuesto(p.id, t.id) },
            });
          } else {
            const titulos = enLista(g.map((t) => `«${t.titulo}»`));
            avisos.push({
              id: idDe(`${p.id}|${claveDia(fecha)}|${g[0].hora!.slice(0, 5)}|grupo`),
              title: propia ? `Es hora de ${g.length} actividades` : `${cuando}: ${g.length} actividades`,
              body: propia ? `${titulos}. Tocá para empezar.` : `${titulos}. ${con}.`,
              at,
              actionTypeId: propia ? "actividad-simple" : "actividad",
              grupo,
              extra: { ruta: inicio, patientId: p.id, tipo: "grupo", posponerId: idDe(`${p.id}|${claveDia(fecha)}|${g[0].hora!.slice(0, 5)}|grupo-pos`) },
            });
          }
        }
      }

      // 7:30 a.m.: el día en un vistazo. Con una sola actividad con hora, su
      // propio aviso alcanza; si la primera es antes de las 7:45, también.
      const sinHoraPend = pendientes.filter((t) => !conHora(t));
      const primera = conHoraPend[0] ? minutosDe(conHoraPend[0].hora!) : null;
      const valeResumen = pendientes.length >= 2 || sinHoraPend.length > 0 || !(adm.actividad && prefs.actividad);
      if (!propia && adm.resumen && prefs.resumen && pendientes.length > 0 && valeResumen && (primera === null || primera >= RESUMEN.h * 60 + 45) && grupos.length < 4) {
        const at = aLas(fecha, RESUMEN.h * 60 + RESUMEN.min);
        if (vale(at)) {
          const lineas = [...conHoraPend.map((t) => `${horaLegible(t.hora!)} ${t.titulo}`), ...sinHoraPend.map((t) => `${t.titulo} (a la hora que puedan)`)];
          const cuerpo = lineas.slice(0, 3).join(" · ") + (lineas.length > 3 ? ` · y ${lineas.length - 3} más` : "");
          avisos.push({
            id: idDe(`${p.id}|${claveDia(fecha)}|resumen`),
            title: `Hoy con ${primer}: ${pendientes.length === 1 ? "1 actividad" : `${pendientes.length} actividades`}`,
            body: cuerpo,
            at,
            grupo,
            extra: { ruta: inicio, patientId: p.id, tipo: "resumen" },
          });
        }
      }

      // Comida y agua: solo con el programa en marcha.
      if (adm.comida && prefs.comida > 0 && p.planes.length > 0 && !(propia && p.con_familia)) {
        for (const c of COMIDA.slice(0, prefs.comida)) {
          if (i === 0 && p.comidaHoy?.anotadas.includes(c.comida)) continue;
          // Nunca encima del aviso de una actividad.
          let min: number = c.min;
          while (grupos.some((g) => Math.abs(minutosDe(g[0].hora!) - min) < 15)) min += 15;
          if (enSilencio(min)) continue;
          const at = aLas(fecha, min);
          if (!vale(at)) continue;
          const pregunta = c.comida === "almuerzo" ? "¿Cómo estuvo el almuerzo?" : "¿Cómo estuvo la cena?";
          deComida.push({
            id: idDe(`${p.id}|${claveDia(fecha)}|comida|${c.comida}`),
            title: propia ? "Tu comida y tu agua" : `Comida y agua de ${primer}`,
            body: `${pregunta} Anotalo con un toque, junto con los vasos de agua.${i === 0 && p.comidaHoy?.medir ? " Toca también el peso de este mes." : ""}`,
            at,
            grupo,
            extra: { ruta: propia ? "/app/participante/comida" : "/app/comida", patientId: p.id, tipo: "comida" },
          });
        }
      }

      // 7:00 p.m.: cierre del día. Lo que quedó sin registrar (solo la
      // familia, nunca el participante) y qué dejar a mano para mañana.
      if (adm.cierre && prefs.cierre) {
        const at = aLas(fecha, CIERRE.h * 60 + CIERRE.min);
        if (vale(at)) {
          const sinRegistrar = propia
            ? []
            : pendientes.filter((t) => !conHora(t) || minutosDe(t.hora!) < CIERRE.h * 60 + CIERRE.min).map((t) => `«${t.titulo}»`);
          const manana = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 1);
          const mats = tareasDe(manana)
            .filter(pendiente)
            .map((t) => (Array.isArray(t.media_resources) ? t.media_resources[0] : t.media_resources)?.materiales?.trim())
            .filter((x): x is string => !!x);
          const preparar = materialesSimples(mats);
          const partes: string[] = [];
          if (sinRegistrar.length) {
            const nombres = sinRegistrar.length > 2 ? `${sinRegistrar.slice(0, 2).join(", ")} y las otras` : enLista(sinRegistrar);
            partes.push(`Si hicieron ${nombres}, ${sinRegistrar.length === 1 ? "podés anotarla" : "podés anotarlas"}.`);
          }
          if (preparar) partes.push(`Para mañana, dejá a mano: ${preparar}.`);
          if (partes.length) {
            avisos.push({
              id: idDe(`${p.id}|${claveDia(fecha)}|cierre`),
              title: sinRegistrar.length ? "Antes de terminar el día" : "Para mañana",
              body: partes.join(" "),
              at,
              grupo,
              extra: { ruta: inicio, patientId: p.id, tipo: "cierre" },
            });
          }
        }
      }
    }
  }
  // Si sobran, se quedan los más cercanos (al abrir la app se reprograma).
  // Los de comida solo ocupan el lugar que dejan las actividades.
  const porHora = (a: Aviso, b: Aviso) => a.at.getTime() - b.at.getTime();
  const base = avisos.sort(porHora).slice(0, MAXIMO);
  return [...base, ...deComida.sort(porHora).slice(0, MAXIMO - base.length)].sort(porHora);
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
        if (d && claveDia(d) === hoy && pendiente(t)) n++;
      }
    }
  }
  return n;
}
