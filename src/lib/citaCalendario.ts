import { avisoBreve } from "./avisoBreve";
import { TITULO_CITA, icsCita, momentoCita, type Cita } from "./cita";
import { esNativa } from "./plataforma";

// «Al calendario»: en la app se abre el evento del teléfono, listo para
// guardar; en la web se baja el evento (.ics), que abre cualquier calendario.
export async function citaAlCalendario(c: Cita) {
  try {
    if (esNativa) {
      const { CapacitorCalendar } = await import("@ebarooni/capacitor-calendar");
      const { inicio, fin, todoElDia } = momentoCita(c);
      await CapacitorCalendar.createEventWithPrompt({ title: TITULO_CITA, startDate: inicio.getTime(), endDate: fin.getTime(), isAllDay: todoElDia });
      return;
    }
    const url = URL.createObjectURL(new Blob([icsCita(c)], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "cita-nutricionista.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    avisoBreve("No se pudo abrir el calendario.");
  }
}
