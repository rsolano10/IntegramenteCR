import { registerPlugin } from "@capacitor/core";
import { esNativa } from "./plataforma";
import { datosWidget, eventosCalendario } from "./hoyNativo";
import type { PersonaConPlanes } from "./avisosPlan";

// La app instalable, fuera de la app: el widget «Hoy» (y lo que responde
// Siri, que lee lo mismo) y las actividades en el calendario del teléfono.
// Se actualizan con los avisos (avisosLocales.ts): al abrir la app, al
// volver a ella y al registrar. En la web no se usa nada de esto.

const DIAS = 7;

// Complemento propio de la app (ios/App/App/WidgetHoyPlugin.swift y
// android/.../WidgetHoyPlugin.java): guarda los datos donde el widget los
// lee y le pide que se vuelva a dibujar.
interface WidgetHoyPlugin {
  guardar(opciones: { datos: string }): Promise<void>;
  borrar(): Promise<void>;
}
const WidgetHoy = registerPlugin<WidgetHoyPlugin>("WidgetHoy");

let ultimoWidget = "";
export async function actualizarWidget(personas: PersonaConPlanes[], ahora: Date) {
  if (!esNativa) return;
  const datos = JSON.stringify(datosWidget(personas, ahora, DIAS));
  if (datos === ultimoWidget) return;
  try {
    await WidgetHoy.guardar({ datos });
    ultimoWidget = datos;
  } catch {
    // Sin widget (versión vieja de la app): no es grave.
  }
}

// ── Calendario del teléfono ───────────────────────────────────────────
// Un calendario propio, «IntegraMente», con las actividades que tienen
// hora. Se rehace entero cada vez que algo cambia: así una actividad que la
// clínica movió o sacó no queda colgada. Sin alarmas (avisa la app).

const CLAVE_ACTIVO = "im-calendario-activo";
const CLAVE_ID = "im-calendario-id";
const CLAVE_HUELLA = "im-calendario-huella";
const NOMBRE = "IntegraMente";

const leer = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const escribir = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    // Sin almacenamiento.
  }
};

export const calendarioActivo = () => esNativa && leer(CLAVE_ACTIVO) === "1";

async function calendario() {
  return (await import("@ebarooni/capacitor-calendar")).CapacitorCalendar;
}

export type ResultadoCalendario = "listo" | "sin-permiso" | "error";

// Pide permiso (lectura y escritura: hace falta para poder borrar lo viejo)
// y deja el calendario activo. Lo llena la próxima sincronización.
export async function activarCalendario(): Promise<ResultadoCalendario> {
  if (!esNativa) return "error";
  try {
    const Cal = await calendario();
    const { result } = await Cal.requestFullCalendarAccess();
    if (result !== "granted") return "sin-permiso";
    escribir(CLAVE_ACTIVO, "1");
    escribir(CLAVE_HUELLA, null);
    window.dispatchEvent(new Event("avisos:reprogramar"));
    return "listo";
  } catch {
    return "error";
  }
}

// Saca el calendario «IntegraMente» del teléfono (con todo lo que tenía).
export async function desactivarCalendario() {
  escribir(CLAVE_ACTIVO, null);
  escribir(CLAVE_HUELLA, null);
  const id = leer(CLAVE_ID);
  escribir(CLAVE_ID, null);
  if (!esNativa || !id) return;
  try {
    await (await calendario()).deleteCalendar({ id });
  } catch {
    // Ya no estaba (la persona lo borró a mano).
  }
}

async function idCalendario(): Promise<string | null> {
  const Cal = await calendario();
  const guardado = leer(CLAVE_ID);
  const { result } = await Cal.listCalendars();
  if (guardado && result.some((c) => c.id === guardado)) return guardado;
  // Si se perdió el id pero el calendario sigue, se reusa.
  const existente = result.find((c) => c.title === NOMBRE && c.allowsContentModifications !== false);
  const id = existente?.id ?? (await Cal.createCalendar({ title: NOMBRE, color: "#3f6a70", accountName: NOMBRE, ownerAccount: NOMBRE })).id;
  escribir(CLAVE_ID, id);
  return id;
}

let sincronizando = false;
export async function sincronizarCalendario(personas: PersonaConPlanes[], ahora: Date) {
  if (!calendarioActivo() || sincronizando) return;
  const eventos = eventosCalendario(personas, ahora, DIAS);
  const huella = JSON.stringify(eventos);
  if (huella === leer(CLAVE_HUELLA)) return;
  sincronizando = true;
  try {
    const Cal = await calendario();
    const permiso = await Cal.checkPermission({ scope: (await import("@ebarooni/capacitor-calendar")).CalendarPermissionScope.WRITE_CALENDAR });
    if (permiso.result !== "granted") return;
    const id = await idCalendario();
    if (!id) return;
    const desde = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
    const viejos = await Cal.listEventsInRange({ from: desde, to: desde + (DIAS + 2) * 86400_000, calendarIds: [id] });
    const ids = viejos.result.map((e) => e.id).filter(Boolean);
    if (ids.length) await Cal.deleteEventsById({ ids, commit: false });
    for (const e of eventos) {
      await Cal.createEvent({ calendarId: id, title: e.titulo, startDate: e.inicio, endDate: e.fin, url: e.enlace, description: "Abrila desde IntegraMente en Casa.", alerts: [], commit: false });
    }
    await Cal.commit().catch(() => {});
    escribir(CLAVE_HUELLA, huella);
  } catch {
    // Se reintenta en la próxima vuelta a la app.
  } finally {
    sincronizando = false;
  }
}

// Al cerrar sesión: nada de esta cuenta queda a la vista fuera de la app.
export async function limpiarFueraDeLaApp() {
  if (!esNativa) return;
  ultimoWidget = "";
  await WidgetHoy.borrar().catch(() => {});
  if (leer(CLAVE_ACTIVO) === "1") {
    // El permiso y la elección quedan; el calendario se vacía.
    const id = leer(CLAVE_ID);
    escribir(CLAVE_HUELLA, null);
    escribir(CLAVE_ID, null);
    if (id) await (await calendario()).deleteCalendar({ id }).catch(() => {});
  }
}
