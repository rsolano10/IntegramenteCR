// Vista y oído: lo que contó la familia (pregunta «vista_oido» y los
// antecedentes de visión o audición) y lo que cambia en las actividades.
// Puro: lo usan la pantalla de la actividad (un consejo antes de empezar),
// la ficha de la clínica y el resumen para el médico.

export const OPCIONES_VISTA_OIDO: { value: string; label: string }[] = [
  { value: "lentes", label: "Usa lentes para leer o para ver de cerca" },
  { value: "ve_poco", label: "Le cuesta ver, aunque use lentes" },
  { value: "colores", label: "Le cuesta distinguir algunos colores" },
  { value: "audifonos", label: "Usa audífonos" },
  { value: "oye_poco", label: "Le cuesta oír, aunque use audífonos" },
  { value: "ninguno", label: "Nada de esto" },
];

export interface Sentidos {
  lentes: boolean;
  vista: boolean;
  colores: boolean;
  audifonos: boolean;
  oido: boolean;
}

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function sentidosDe(vistaOido: unknown, antecedentes?: unknown): Sentidos {
  const v = lista(vistaOido);
  const ant = lista(antecedentes);
  return {
    lentes: v.includes("lentes"),
    vista: v.includes("ve_poco") || ant.includes("vision"),
    colores: v.includes("colores"),
    audifonos: v.includes("audifonos"),
    oido: v.includes("oye_poco") || ant.includes("audicion"),
  };
}

export const sinSentidos = (s: Sentidos) => !s.lentes && !s.vista && !s.colores && !s.audifonos && !s.oido;

// Antes de empezar una actividad: cómo preparar el lugar para que vea y
// escuche bien. `deVos`: le habla a la propia persona.
export function consejosSentidos(s: Sentidos, deVos: boolean): string[] {
  const out: string[] = [];
  if (s.oido || s.audifonos) {
    const audif = s.audifonos ? (deVos ? " Si usás audífonos, tenelos puestos." : " Que tenga puestos los audífonos.") : "";
    out.push(deVos ? `Buscá un lugar sin ruido de fondo (sin tele ni radio).${audif}` : `Hablale de frente, despacio y sin ruido de fondo (sin tele ni radio).${audif}`);
  }
  if (s.vista || s.lentes) {
    out.push(deVos ? "Buscá buena luz y tené los lentes a mano." : "Buena luz y los lentes a mano.");
  }
  return out;
}

// Para la clínica (ficha y planificador).
export function notasSentidos(s: Sentidos): string[] {
  const out: string[] = [];
  if (s.oido) out.push("Le cuesta oír: consignas escritas además de habladas, de frente y sin ruido de fondo.");
  else if (s.audifonos) out.push("Usa audífonos: confirmar que los tenga puestos.");
  if (s.vista) out.push("Le cuesta ver: letra grande, buena luz y alto contraste; evitar fichas con detalles finos.");
  else if (s.lentes) out.push("Usa lentes para ver de cerca: tenerlos a mano en actividades con lectura.");
  if (s.colores) out.push("Le cuesta distinguir colores: preferir actividades que no dependan solo del color (en «Colores del semáforo», cada color tiene su forma).");
  return out;
}

// Para el médico: una línea por cosa, sin indicaciones.
export function etiquetasSentidos(s: Sentidos): string[] {
  const out: string[] = [];
  if (s.vista) out.push("Dificultad para ver");
  else if (s.lentes) out.push("Usa lentes para ver de cerca");
  if (s.oido) out.push("Dificultad para oír");
  else if (s.audifonos) out.push("Usa audífonos");
  if (s.colores) out.push("Dificultad para distinguir colores");
  return out;
}
