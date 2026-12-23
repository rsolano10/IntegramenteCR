// Huesos, músculos y articulaciones: condiciones que importan para elegir
// movimiento y tareas de la casa aunque hoy no molesten. Salen de los
// antecedentes del cuestionario. Puro, sin Supabase.

export const OPCIONES_MUSCULOESQUELETICAS: { value: string; label: string }[] = [
  { value: "dolor_cronico", label: "Dolor crónico, artritis o artrosis" },
  { value: "osteoporosis", label: "Osteoporosis o huesos débiles" },
  { value: "fractura_previa", label: "Alguna fractura, aunque ya sanó" },
  { value: "lesion_musculo_tendon", label: "Lesión de un músculo o tendón" },
  { value: "cirugia_ortopedica", label: "Cirugía o prótesis de cadera, rodilla, hombro o columna" },
];

const NOTAS: Record<string, { corta: string; clinica: string }> = {
  osteoporosis: { corta: "Osteoporosis", clinica: "Osteoporosis: evitar doblar o girar la espalda con fuerza y cargar peso hasta que un profesional lo valore." },
  fractura_previa: { corta: "Fractura previa", clinica: "Fractura previa: confirmar cuál fue y si dejó alguna restricción antes de asignar ejercicio." },
  lesion_musculo_tendon: { corta: "Lesión de músculo o tendón", clinica: "Lesión de músculo o tendón: mover la zona sin dolor y sin resistencia hasta que un profesional lo valore." },
  cirugia_ortopedica: { corta: "Cirugía o prótesis articular", clinica: "Cirugía o prótesis articular: confirmar qué movimientos le indicaron evitar antes de asignar ejercicio." },
};

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Cualquiera de estas activa la pregunta de zonas del cuerpo. */
export const conMusculoesqueletico = (antecedentes: unknown): boolean => OPCIONES_MUSCULOESQUELETICAS.some((o) => lista(antecedentes).includes(o.value));
/** Para el equipo, al elegir actividades. */
export const notasMusculoesqueleticas = (antecedentes: unknown): string[] => Object.keys(NOTAS).filter((k) => lista(antecedentes).includes(k)).map((k) => NOTAS[k].clinica);
/** Para el médico: solo el dato que contó la familia. */
export const etiquetasMusculoesqueleticas = (antecedentes: unknown): string[] => Object.keys(NOTAS).filter((k) => lista(antecedentes).includes(k)).map((k) => NOTAS[k].corta);

/** Antes de moverse o hacer una tarea de la casa, en palabras de todos los días. */
export function cuidadoHuesos(antecedentes: unknown, modulo: string | null | undefined, deVos = false): string | null {
  if (!["movimiento", "gerontogimnasia", "vida_diaria"].includes(modulo ?? "") || !lista(antecedentes).some((v) => v in NOTAS)) return null;
  const parar = deVos ? "Si algo duele, pará ahí." : "Si algo duele, paren ahí.";
  return lista(antecedentes).includes("osteoporosis")
    ? `Sin cargar peso y sin doblar ni girar la espalda con fuerza. ${parar}`
    : `Movimientos suaves y sin forzar la zona de la lesión o la cirugía. ${parar}`;
}
