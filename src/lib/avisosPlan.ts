import { weekDays } from "./planWeek";

// El cálculo de los avisos locales (sin nada del teléfono ni de la base):
// de las semanas publicadas de cada persona, qué avisar y cuándo. Lo usa
// src/lib/avisosLocales.ts y se prueba en avisosPlan.test.ts.

export const HORIZONTE_DIAS = 14;
// iOS guarda hasta 64 avisos programados por app.
const MAXIMO = 60;

export interface Servicios {
  avisos_app?: "local" | "push" | "ambos" | "apagado";
  momentos?: { manana?: boolean; tarde?: boolean; noche?: boolean; semana?: boolean };
}
export interface Tarea {
  id: string;
  dia: string;
  hora: string | null;
  titulo: string;
  estado: string;
  media_resources: { materiales: string | null } | { materiales: string | null }[] | null;
}
export interface Aviso {
  id: number;
  title: string;
  body: string;
  at: Date;
  extra: { ruta: string; patientId: string };
}

// Un número estable por aviso (los avisos se identifican con enteros).
function idDe(clave: string) {
  let h = 0;
  for (const c of clave) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return Math.abs(h) % 2_000_000_000;
}
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const horaLegible = (h: string) => {
  const [hh, mm] = h.split(":").map(Number);
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`;
};
const aLas = (base: Date, h: number, m: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m, 0, 0);
const claveDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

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
  if (cortos.length <= 1) return cortos[0] ?? "";
  return `${cortos.slice(0, -1).join(", ")} y ${cortos[cortos.length - 1]}`;
}


export interface PersonaConPlanes {
  id: string;
  nombre: string;
  relation: string;
  planes: { publish_at: string; plan_tasks: Tarea[] | null }[];
}

// null = este modo no usa avisos locales (push o apagado).
export function construirAvisos(s: Servicios, personas: PersonaConPlanes[], ahora: Date): Aviso[] | null {
  if (s.avisos_app !== "local" && s.avisos_app !== "ambos") return null;
  const mom = { manana: true, tarde: true, noche: true, semana: true, ...(s.momentos ?? {}) };
  const hasta = new Date(ahora.getTime() + HORIZONTE_DIAS * 86400_000);
  const avisos: Aviso[] = [];

  for (const p of personas) {
    const propia = p.relation === "participante";
    const primer = p.nombre.split(" ")[0];
    const con = propia ? "" : ` con ${primer}`;
    const base = propia ? "/app/participante" : "/app/hoy";
    const planes = p.planes;

    // Cada actividad con su fecha real.
    const porDia = new Map<string, { fecha: Date; tareas: Tarea[] }>();
    let ultimoDia: Date | null = null;
    for (const pl of planes ?? []) {
      const dias = weekDays(new Date(pl.publish_at as string));
      const fin = dias[dias.length - 1].date;
      if (!ultimoDia || fin > ultimoDia) ultimoDia = fin;
      for (const t of (pl.plan_tasks ?? []) as Tarea[]) {
        const d = dias.find((x) => x.dia === t.dia)?.date;
        if (!d) continue;
        const k = claveDia(d);
        const x = porDia.get(k) ?? { fecha: d, tareas: [] };
        x.tareas.push(t);
        porDia.set(k, x);
      }
    }

    for (const { fecha, tareas } of porDia.values()) {
      // Mañana y tarde: la siguiente actividad pendiente (con hora) del día.
      const pendientes = tareas
        .filter((t) => (t.estado === "pendiente" || t.estado === "futuro") && /^\d{2}:\d{2}/.test(t.hora ?? ""))
        .sort((a, b) => ((a.hora ?? "") < (b.hora ?? "") ? -1 : 1));
      for (const m of [
        { id: "manana", h: 8, min: 0, on: mom.manana },
        { id: "tarde", h: 14, min: 45, on: mom.tarde },
      ]) {
        const at = aLas(fecha, m.h, m.min);
        if (!m.on || at <= ahora || at > hasta || pendientes.length === 0) continue;
        const t = pendientes.find((x) => (x.hora ?? "").slice(0, 5) >= hhmm(at)) ?? pendientes[pendientes.length - 1];
        avisos.push({
          id: idDe(`${p.id}|${claveDia(fecha)}|${m.id}`),
          title: `Hoy a las ${horaLegible((t.hora ?? "").slice(0, 5))}`,
          body: `«${t.titulo}»${con}. Tocá para empezar.`,
          at,
          extra: { ruta: `${propia ? "/app/participante/actividad" : "/app/hoy/actividad"}/${t.id}/pasos`, patientId: p.id },
        });
      }
      // Noche anterior: qué preparar.
      const noche = aLas(new Date(fecha.getTime() - 86400_000), 19, 0);
      if (mom.noche && noche > ahora && noche <= hasta) {
        const mats = tareas
          .map((t) => (Array.isArray(t.media_resources) ? t.media_resources[0] : t.media_resources)?.materiales?.trim())
          .filter((x): x is string => !!x);
        const texto = materialesSimples(mats);
        if (texto) avisos.push({ id: idDe(`${p.id}|${claveDia(fecha)}|prep`), title: "Para mañana", body: `Dejá a mano: ${texto}.`, at: noche, extra: { ruta: base === "/app/hoy" ? "/app/hoy" : "/app/participante/hoy", patientId: p.id } });
      }
    }

    // Respaldo: el último día de la última semana, para ver la próxima.
    if (mom.semana && ultimoDia) {
      const at = aLas(ultimoDia, 18, 0);
      if (at > ahora && at <= hasta)
        avisos.push({
          id: idDe(`${p.id}|respaldo|${claveDia(ultimoDia)}`),
          title: propia ? "Tu próxima semana" : `La próxima semana de ${primer}`,
          body: "Abrí la app para ver las actividades que vienen.",
          at,
          extra: { ruta: propia ? "/app/participante/hoy" : "/app/hoy", patientId: p.id },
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
        if (d && claveDia(d) === hoy && (t.estado === "pendiente" || t.estado === "futuro")) n++;
      }
    }
  }
  return n;
}
