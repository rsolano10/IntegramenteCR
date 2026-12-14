import { weekDays } from "./planWeek";
import type { PersonaConPlanes, Tarea } from "./avisosPlan";

// Lo que la app instalable le pasa al teléfono para mostrar fuera de ella:
// el widget «Hoy», la pregunta a Siri «¿Qué me toca hoy?» y el calendario
// del teléfono. Todo sale de las mismas semanas publicadas que usan los
// avisos (avisosLocales.ts), sin nada del teléfono: se prueba en
// hoyNativo.test.ts. El widget y Siri solo eligen el día; los textos ya
// van armados desde acá (voseo, sin puntajes).

export interface ActividadProxima {
  id: string;
  patientId: string;
  // Primer nombre de la persona con quien se hace; null en la cuenta del
  // participante (las actividades son suyas).
  persona: string | null;
  titulo: string;
  fecha: string; // AAAA-MM-DD, hora del teléfono
  hora: string | null; // HH:MM
  horaTexto: string | null; // 9:00 a.m.
  minutos: number; // cuánto dura, para el calendario
  pendiente: boolean;
  // Abre la app en la actividad (integramente://app/...).
  enlace: string;
}

export const ESQUEMA = "integramente";

const claveDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const conHora = (t: Tarea) => /^\d{2}:\d{2}/.test(t.hora ?? "");
const pendiente = (t: Tarea) => t.estado === "pendiente" || t.estado === "futuro";

export function horaTexto(hhmm: string) {
  const [hh, mm] = hhmm.slice(0, 5).split(":").map(Number);
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`;
}

// «10-15 min» → 15; sin dato, media hora. Con tope, por si el texto es raro.
export function minutosDe(duracion: string | null | undefined) {
  const numeros = (duracion ?? "").match(/\d+/g)?.map(Number) ?? [];
  const max = numeros.length ? Math.max(...numeros) : 30;
  return Math.min(120, Math.max(10, max));
}

// El enlace que abre la app en una ruta, eligiendo antes a la persona.
export function enlaceApp(ruta: string, patientId?: string) {
  return `${ESQUEMA}:/${ruta}${patientId ? `?paciente=${encodeURIComponent(patientId)}` : ""}`;
}

// Las actividades desde hoy hasta `dias` días después, en orden: por día,
// las que tienen hora primero (por hora) y después las que no.
export function actividadesProximas(personas: PersonaConPlanes[], ahora: Date, dias: number): ActividadProxima[] {
  const desde = claveDia(ahora);
  const hasta = claveDia(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + dias));
  const lista: ActividadProxima[] = [];
  for (const p of personas) {
    const propia = p.relation === "participante";
    const ruta = (id: string) => `${propia ? "/app/participante/actividad" : "/app/hoy/actividad"}/${id}/pasos`;
    for (const pl of p.planes ?? []) {
      const fechas = weekDays(new Date(pl.publish_at));
      for (const t of pl.plan_tasks ?? []) {
        const d = fechas.find((x) => x.dia === t.dia)?.date;
        if (!d) continue;
        const fecha = claveDia(d);
        if (fecha < desde || fecha > hasta) continue;
        const hora = conHora(t) ? t.hora!.slice(0, 5) : null;
        lista.push({
          id: t.id,
          patientId: p.id,
          persona: propia ? null : p.nombre.split(" ")[0],
          titulo: t.titulo,
          fecha,
          hora,
          horaTexto: hora ? horaTexto(hora) : null,
          minutos: minutosDe(t.duracion),
          pendiente: pendiente(t),
          enlace: enlaceApp(ruta(t.id), p.id),
        });
      }
    }
  }
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? "99").localeCompare(b.hora ?? "99") || (a.persona ?? "").localeCompare(b.persona ?? ""));
}

// ── Widget «Hoy» y Siri ───────────────────────────────────────────────

export interface DiaWidget {
  // La primera que queda sin anotar (o null si no queda ninguna).
  siguiente: { titulo: string; horaTexto: string | null; persona: string | null; enlace: string } | null;
  pendientes: number;
  total: number;
  // El renglón de abajo del widget.
  pie: string;
  // Lo que responde Siri.
  frase: string;
}

export interface DatosWidget {
  version: 1;
  // Hasta qué día alcanza lo que se sabe (después: «Abrí la app»).
  hasta: string;
  // Al tocar el widget sin actividad pendiente: el inicio.
  inicio: string;
  dias: Record<string, DiaWidget>;
}

const enLista = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join("; ")} y ${xs[xs.length - 1]}`);

function frasePara(pendientes: ActividadProxima[], total: number): string {
  if (!total) return "Hoy no hay actividades.";
  if (!pendientes.length) return "Por hoy ya está todo anotado.";
  const partes = pendientes.slice(0, 4).map((a) => [a.titulo, a.horaTexto ? `a las ${a.horaTexto}` : null, a.persona ? `con ${a.persona}` : null].filter(Boolean).join(", "));
  const resto = pendientes.length > 4 ? ` y ${pendientes.length - 4} más` : "";
  const cuantas = pendientes.length === 1 ? "Para hoy queda una actividad" : `Para hoy quedan ${pendientes.length} actividades`;
  return `${cuantas}: ${enLista(partes)}${resto}.`;
}

export function datosWidget(personas: PersonaConPlanes[], ahora: Date, dias: number): DatosWidget {
  const lista = actividadesProximas(personas, ahora, dias);
  const soloPropia = personas.length > 0 && personas.every((p) => p.relation === "participante");
  const porDia: Record<string, DiaWidget> = {};
  for (let i = 0; i <= dias; i++) {
    const fecha = claveDia(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + i));
    const delDia = lista.filter((a) => a.fecha === fecha);
    const pend = delDia.filter((a) => a.pendiente);
    const s = pend[0];
    porDia[fecha] = {
      siguiente: s ? { titulo: s.titulo, horaTexto: s.horaTexto, persona: s.persona, enlace: s.enlace } : null,
      pendientes: pend.length,
      total: delDia.length,
      pie: !delDia.length ? "Hoy no hay actividades." : !pend.length ? "Ya está todo anotado por hoy." : pend.length === 1 ? "Es la única que queda hoy." : `Quedan ${pend.length} para hoy.`,
      frase: frasePara(pend, delDia.length),
    };
  }
  return {
    version: 1,
    hasta: claveDia(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + dias)),
    inicio: enlaceApp(soloPropia ? "/app/participante/hoy" : "/app/hoy"),
    dias: porDia,
  };
}

// ── Calendario del teléfono ───────────────────────────────────────────

export interface EventoCalendario {
  clave: string;
  titulo: string;
  inicio: number; // ms
  fin: number; // ms
  enlace: string;
}

// Solo las que tienen hora (las demás no tienen lugar en un calendario).
// Sin alarma: los avisos ya los da la app.
export function eventosCalendario(personas: PersonaConPlanes[], ahora: Date, dias: number): EventoCalendario[] {
  return actividadesProximas(personas, ahora, dias)
    .filter((a) => a.hora)
    .map((a) => {
      const [y, m, d] = a.fecha.split("-").map(Number);
      const [hh, mm] = a.hora!.split(":").map(Number);
      const inicio = new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
      return {
        clave: `${a.patientId}|${a.id}`,
        titulo: a.persona ? `${a.titulo} · con ${a.persona}` : a.titulo,
        inicio,
        fin: inicio + a.minutos * 60_000,
        enlace: a.enlace,
      };
    });
}
