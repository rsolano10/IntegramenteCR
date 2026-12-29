// La próxima cita con la nutricionista: cómo se dice, desde cuándo se avisa y
// el evento para el calendario. Puro (cita.test.ts).
import { aFecha } from "./menuNutricion";

export interface Cita {
  // AAAA-MM-DD.
  fecha: string;
  // HH:MM (o HH:MM:SS, como la devuelve la base).
  hora: string | null;
}
// Se avisa tres días antes y el mismo día.
export const DIAS_AVISO_CITA = 3;

export const horaLegible = (h: string) => {
  const [hh, mm] = h.slice(0, 5).split(":").map(Number);
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`;
};
export const diasHasta = (fecha: string, hoy: string) => Math.round((aFecha(fecha).getTime() - aFecha(hoy).getTime()) / 86_400_000);

// «Viernes 8 de enero, 10:00 a.m.»; con `hoy`, «Hoy» y «Mañana».
export function textoCita(c: Cita, hoy?: string): string {
  const n = hoy ? diasHasta(c.fecha, hoy) : -1;
  // Sin la coma que ponen algunos teléfonos después del día.
  const dia = n === 0 ? "hoy" : n === 1 ? "mañana" : aFecha(c.fecha).toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  return `${dia[0].toLocaleUpperCase("es")}${dia.slice(1)}${c.hora ? `, ${horaLegible(c.hora)}` : ""}`;
}

// En pantalla, «10:00 a.m.» no se parte en dos renglones.
export const sinCortarHora = (t: string) => t.replace(/ (?=[ap]\.m\.)/g, "\u00a0");

// La cita que todavía no pasó (el mismo día cuenta entero).
export const citaVigente = (fecha: string | null | undefined, hora: string | null | undefined, hoy: string): Cita | null => (fecha && fecha.slice(0, 10) >= hoy ? { fecha: fecha.slice(0, 10), hora: hora ?? null } : null);
export const tocaAvisarCita = (c: Cita, hoy: string) => {
  const n = diasHasta(c.fecha, hoy);
  return n >= 0 && n <= DIAS_AVISO_CITA;
};

// Inicio y fin, en la hora de Costa Rica (UTC−6, sin cambio de horario). Sin
// hora, todo el día.
export function momentoCita(c: Cita): { inicio: Date; fin: Date; todoElDia: boolean } {
  if (!c.hora) {
    const inicio = new Date(`${c.fecha}T00:00:00`);
    return { inicio, fin: new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 1), todoElDia: true };
  }
  const inicio = new Date(`${c.fecha}T${c.hora.slice(0, 5)}:00-06:00`);
  return { inicio, fin: new Date(inicio.getTime() + 3_600_000), todoElDia: false };
}
export const TITULO_CITA = "Cita con la nutricionista";
export function icsCita(c: Cita, ahora = new Date()): string {
  const { inicio, fin, todoElDia } = momentoCita(c);
  const utc = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const dia = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IntegraMente en Casa//ES",
    "BEGIN:VEVENT",
    `UID:cita-nutricion-${c.fecha}@integramentecr.com`,
    `DTSTAMP:${utc(ahora)}`,
    ...(todoElDia ? [`DTSTART;VALUE=DATE:${dia(inicio)}`, `DTEND;VALUE=DATE:${dia(fin)}`] : [`DTSTART:${utc(inicio)}`, `DTEND:${utc(fin)}`]),
    `SUMMARY:${TITULO_CITA}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
