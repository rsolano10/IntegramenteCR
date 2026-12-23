// El «siguiente paso» de cada familia en Usuarios: una sola acción, la más
// urgente, uniendo lo clínico (evaluar, revisar o asignar la semana) con lo
// de la cuenta (aprobar, cobrar, recontactar). Puro, con pruebas.
import type { FilaCuenta } from "./cuentas";
import type { PatientRow } from "./patients";

export type TipoPaso = "aprobar" | "duplicado" | "sin_semana" | "pagar" | "evaluar" | "revisar" | "asignar" | "contactar";
export type TonoPaso = "principal" | "aviso" | "secundario";

export interface Paso {
  tipo: TipoPaso;
  label: string;
  porque: string;
  tono: TonoPaso;
  // Desde cuándo espera (para ordenar: el que más espera, primero).
  desde: string | null;
}

const DIA = 86_400_000;
const diasHasta = (iso: string | null, ahora: number) => (iso ? Math.ceil((new Date(iso).getTime() - ahora) / DIA) : null);
const diasDesde = (iso: string | null, ahora: number) => (iso ? Math.floor((ahora - new Date(iso).getTime()) / DIA) : null);
const hace = (d: number | null) => (d === null ? "" : d <= 0 ? "hoy" : d === 1 ? "ayer" : `hace ${d} días`);

// Orden de urgencia (para «Lo urgente primero»).
export const ORDEN_PASOS: TipoPaso[] = ["aprobar", "duplicado", "sin_semana", "pagar", "evaluar", "revisar", "asignar", "contactar"];

// «22 nov» (el día siguiente al fin de la última semana).
export const diaCorto = (fecha: string) => {
  const d = new Date(`${fecha}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString("es-CR", { day: "numeric", month: "short" }).replace(".", "");
};

type PacientePaso = Pick<PatientRow, "plan_status" | "needs_review" | "needs_assignment" | "posible_duplicado_de" | "posible_duplicado_nombre" | "sin_semana" | "termina_pronto" | "semana_fin"> & { created_at?: string };

// Todo lo que la familia necesita de la clínica, del más urgente al menos.
// El primero es «el siguiente paso»; los demás se muestran al lado para que
// un pendiente no esconda a otro. Cada uno trae desde cuándo espera.
export function pasosDe(p: PacientePaso, f: FilaCuenta | undefined, ahora = Date.now()): Paso[] {
  if (f?.estado === "pendiente_aprobacion")
    // Mientras espera la aprobación, lo demás no corre todavía.
    return [
      {
        tipo: "aprobar",
        label: "Aprobar cuenta",
        porque: f.requiere_contacto ? "Requiere contacto antes de aprobar" : `Completó el cuestionario ${hace(diasDesde(f.estado_desde, ahora))}`.trim(),
        tono: "principal",
        desde: f.estado_desde,
      },
    ];
  const pasos: Paso[] = [];
  if (p.posible_duplicado_de)
    pasos.push({ tipo: "duplicado", label: "Revisar duplicado", porque: `Se parece a «${p.posible_duplicado_nombre ?? "otro paciente"}»`, tono: "aviso", desde: p.created_at ?? null });
  // La familia no tiene actividades hoy: lo más urgente después de aprobar.
  if (p.sin_semana)
    pasos.push({
      tipo: "sin_semana",
      label: "Armar semana",
      porque: p.semana_fin ? `Sin actividades desde el ${diaCorto(p.semana_fin)}` : "Todavía no tiene semana",
      tono: "aviso",
      desde: p.semana_fin ?? p.created_at ?? null,
    });
  if (f && !f.pagada_desde && (f.estado === "en_demo" || f.estado === "demo_finalizada")) {
    const d = diasHasta(f.demo_fin, ahora);
    if (f.estado === "demo_finalizada")
      pasos.push({ tipo: "pagar", label: "Marcar pagada", porque: `La semana gratis terminó ${hace(diasDesde(f.demo_fin, ahora))}`.trim(), tono: "aviso", desde: f.demo_fin });
    else if (d !== null && d <= 2)
      pasos.push({ tipo: "pagar", label: "Marcar pagada", porque: d <= 0 ? "La semana gratis termina hoy" : d === 1 ? "La semana gratis termina mañana" : "La semana gratis termina en 2 días", tono: "aviso", desde: f.demo_fin });
  }
  if (p.plan_status === "pendiente") pasos.push({ tipo: "evaluar", label: "Evaluar", porque: "Completó el cuestionario: falta su evaluación", tono: "secundario", desde: p.created_at ?? null });
  else {
    if (p.needs_review) pasos.push({ tipo: "revisar", label: "Revisar semana", porque: "Su semana terminó: falta tu revisión", tono: "aviso", desde: p.semana_fin ?? null });
    // «Sin semana» ya pide armarla: no se repite como «asignar».
    if (p.needs_assignment && !p.sin_semana)
      pasos.push({
        tipo: "asignar",
        label: "Asignar semana",
        porque: p.termina_pronto ? "La semana termina pronto y falta la siguiente" : "Falta la próxima semana",
        tono: "secundario",
        desde: p.semana_fin ?? null,
      });
  }
  if (f?.estado === "inactiva")
    pasos.push({ tipo: "contactar", label: "Escribir por WhatsApp", porque: `Sin actividad ${hace(diasDesde(f.ultima_actividad, ahora)) || "hace tiempo"}`, tono: "secundario", desde: f.ultima_actividad });
  return pasos;
}

export function siguientePaso(p: PacientePaso, f: FilaCuenta | undefined, ahora = Date.now()): Paso | null {
  return pasosDe(p, f, ahora)[0] ?? null;
}

// Para ordenar una lista: el que más espera primero (sin fecha, al final).
export const esperaDesde = (paso: Paso) => (paso.desde ? new Date(paso.desde.length === 10 ? `${paso.desde}T12:00:00` : paso.desde).getTime() : Number.POSITIVE_INFINITY);

// Vistas rápidas de la lista (los botones con conteo).
export type Vista = "accion" | "aprobar" | "sin_semana" | "evaluar" | "revisar" | "asignar" | "gratis" | "inactivas" | "todas";

export function enVista(v: Vista, paso: Paso | null, f: FilaCuenta | undefined): boolean {
  switch (v) {
    case "todas":
      return true;
    case "accion":
      return paso !== null;
    case "gratis":
      return paso?.tipo === "pagar";
    case "inactivas":
      return f?.estado === "inactiva";
    default:
      return paso?.tipo === v;
  }
}
