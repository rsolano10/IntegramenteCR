// «¿Cómo estás vos?»: una vez por mes, cuatro preguntas a quien cuida. No
// es una escala validada (la de Zarit tiene licencia y queda para cuando el
// equipo clínico defina las valoraciones): sirve para que el equipo sepa a
// quién llamar. Puro, sin Supabase; lo prueba chequeoCuidador.test.ts y lo
// usan la pantalla /app/como-estas, la campana y el panel de la clínica.

export type Carga = "baja" | "media" | "alta";

export interface PreguntaChequeo {
  id: "animo" | "tiempo" | "salud" | "apoyo";
  titulo: (nombre: string) => string;
  opciones: { value: string; label: string; puntos: 0 | 1 | 2 }[];
}

export const PREGUNTAS_CHEQUEO: PreguntaChequeo[] = [
  {
    id: "animo",
    titulo: (n) => `Este último mes, cuidando a ${n}, ¿cómo te has sentido?`,
    opciones: [
      { value: "bien", label: "Bien, con energía", puntos: 0 },
      { value: "a_veces", label: "A veces con cansancio o agobio", puntos: 1 },
      { value: "casi_siempre", label: "Con cansancio o agobio casi siempre", puntos: 2 },
    ],
  },
  {
    id: "tiempo",
    titulo: () => "¿Te queda tiempo para vos?",
    opciones: [
      { value: "si", label: "Sí, lo suficiente", puntos: 0 },
      { value: "poco", label: "Poco", puntos: 1 },
      { value: "casi_nada", label: "Casi nada", puntos: 2 },
    ],
  },
  {
    id: "salud",
    titulo: () => "¿Tu salud o tu descanso se han resentido por cuidar?",
    opciones: [
      { value: "no", label: "No", puntos: 0 },
      { value: "un_poco", label: "Un poco", puntos: 1 },
      { value: "bastante", label: "Bastante", puntos: 2 },
    ],
  },
  {
    id: "apoyo",
    titulo: () => "¿Contás con alguien que te ayude cuando lo necesitás?",
    opciones: [
      { value: "si", label: "Sí", puntos: 0 },
      { value: "a_veces", label: "A veces", puntos: 1 },
      { value: "no", label: "No, casi siempre lo hago sin ayuda", puntos: 2 },
    ],
  },
];

export type RespuestasChequeo = Partial<Record<PreguntaChequeo["id"], string>>;

export const chequeoCompleto = (r: RespuestasChequeo) => PREGUNTAS_CHEQUEO.every((p) => !!r[p.id]);

function puntosDe(r: RespuestasChequeo, id: PreguntaChequeo["id"]): number {
  const p = PREGUNTAS_CHEQUEO.find((x) => x.id === id)!;
  return p.opciones.find((o) => o.value === r[id])?.puntos ?? 0;
}

// Alta: 5 o más de 8, o agobio casi siempre junto con la salud resentida o
// sin ayuda. Media: 3 o más. Así un mes difícil con apoyo no alarma, y uno
// sin apoyo sí.
export function cargaCuidador(r: RespuestasChequeo): Carga {
  const total = PREGUNTAS_CHEQUEO.reduce((s, p) => s + puntosDe(r, p.id), 0);
  const agobio = puntosDe(r, "animo") === 2;
  if (total >= 5 || (agobio && (puntosDe(r, "salud") === 2 || puntosDe(r, "apoyo") === 2))) return "alta";
  if (total >= 3) return "media";
  return "baja";
}

// Lo que pesa, en una línea, para el panel de la clínica.
export function resumenChequeo(r: RespuestasChequeo): string {
  const partes: string[] = [];
  if (puntosDe(r, "animo") === 2) partes.push("agobio casi siempre");
  else if (puntosDe(r, "animo") === 1) partes.push("a veces con agobio");
  if (puntosDe(r, "tiempo") === 2) partes.push("casi sin tiempo propio");
  if (puntosDe(r, "salud") === 2) partes.push("su salud se ha resentido");
  if (puntosDe(r, "apoyo") === 2) partes.push("sin nadie que le ayude");
  return partes.length ? partes.join(", ") : "sin señales fuertes";
}

// Una vez por mes calendario.
export const mesDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export function tocaChequeo(ultimo: string | null | undefined, ahora = new Date()): boolean {
  if (!ultimo) return true;
  return mesDe(new Date(ultimo)) !== mesDe(ahora);
}
