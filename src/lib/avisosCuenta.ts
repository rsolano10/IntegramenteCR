import { useCallback, useEffect, useState } from "react";
import type { MyPatient } from "./useMyPatient";
import { rangoSemana, semanaTerminada } from "./planWeek";
import { textoCita, tocaAvisarCita, type Cita } from "./cita";
import { nombrePila } from "./sesiones";

// Los avisos de la campana del encabezado. Política (ver la regla 4.12):
//
//   aviso                      aparece                         ¿se quita?  vuelve a ser «nuevo»
//   Terminó la semana gratis   demo vencida, hasta activar     no          cada 3 días
//   Semana gratis: último día  último día de la prueba         no          ese día
//   Semana gratis: X días      durante la prueba               no          cada día (cambia el número)
//   Falta evaluar la semana    una por semana sin evaluar      no          al aparecer cada semana
//   Programa en pausa          cuenta inactiva                 no          una vez
//   Mensaje del equipo         semana revisada con mensaje     sí (✕)      una vez por mensaje
//                              (14 días); se va al leerlo en el Resumen
//   Semana nueva lista         semana en curso sin abrir       sí (✕)      una vez por semana
//                              se va al abrir Mi semana
//   Avisos del teléfono        app, canal «en la app», avisos  sí (✕)      una vez
//   apagados                   sin pedir o bloqueados
//   Estamos revisando…         en revisión con bienvenida      sí (✕)      una vez
//   ¿Cómo estás vos?           quien cuida, sin chequeo este   sí (✕)      una vez por mes
//                              mes; se va al responderlo
//   Evaluar el día de comida   Nutrición activa y menú del día    no          una vez por día
//                              completo (hoy o ayer), sin
//                              anotar cuánto comió
//   Cita con la nutricionista  desde tres días antes y el mismo   sí (✕)      el mismo día
//                              día, con la hora si la hay
//   Peso del mes               Nutrición activa y 30 días sin     sí (✕)      cada mes
//                              un peso (de casa o de la clínica)
//   Preguntas cortas           hasta tres por día de lo que no    sí (✕)      cada día que quede alguna
//                              se preguntó al inscribirse,
//                              desde el día siguiente
//   Revisión de los 6 meses    cuestionario sin revisar hace   no          una vez por vencimiento
//                              6 meses; se va al editarlo o
//                              confirmar que sigue igual
//
// Los fijos se van solos cuando cambia la situación (se activa el programa,
// se evalúa la semana); llevan una nota que lo dice. El numerito cuenta los
// no vistos: cada aviso tiene un `id` y una `version`; al abrir la campana
// se marcan vistos (id + version) y una versión nueva vuelve a contar.

export type TipoAviso = "demo_fin" | "demo_ultimo" | "demo" | "evaluar" | "pausa" | "mensaje" | "semana_nueva" | "telefono" | "revision" | "cuidador" | "cuestionario" | "dia_comida" | "cita" | "peso" | "preguntas";

export interface AvisoCuenta {
  id: string;
  version: string;
  tipo: TipoAviso;
  titulo: string;
  detalle: string;
  /** Sin ✕: cuándo se va solo. */
  nota?: string;
  /** Clave con la que se guarda que se quitó (solo los que se pueden quitar). */
  claveQuitar?: string;
  /** Para «evaluar», «mensaje» y «semana_nueva»: la semana. */
  planId?: string;
  /** Para «dia_comida»: el día (AAAA-MM-DD). */
  fecha?: string;
  /** Para «cita». */
  cita?: Cita;
  /** Para «telefono»: si el teléfono los bloqueó (hay que ir a Ajustes). */
  bloqueados?: boolean;
}

export interface FuentesAvisos {
  porEvaluar?: SemanaPorEvaluar[];
  /** Semanas revisadas por el equipo con mensaje (últimos 14 días). */
  mensajes?: SemanaPorEvaluar[];
  /** La semana en curso. */
  semanaActual?: SemanaPorEvaluar | null;
  /** Solo en la app, con el canal «en la app»: el estado de los avisos del teléfono. */
  telefono?: "sin-pedir" | "bloqueados" | null;
  /** Quien cuida y todavía no respondió «¿Cómo estás vos?» este mes: el mes («2026-12»). */
  chequeoMes?: string | null;
  /** Cuándo se revisó por última vez el cuestionario (onboarding_answers.revisado_en). */
  cuestionarioRevisadoEn?: string | null;
  /** Días con el menú completo y sin evaluar (hoy y ayer), con Nutrición activa. */
  diasDeComida?: { fecha: string; hoy: boolean }[];
  /** La próxima cita con la nutricionista, con Nutrición activa. */
  cita?: Cita | null;
  /** Toca anotar el peso: el mes («2026-12»). */
  pesoMes?: string | null;
  /** Hoy (AAAA-MM-DD), para la cita. */
  hoy?: string;
  /** Preguntas cortas de hoy: cuántas y el día (AAAA-MM-DD). */
  preguntas?: { cuantas: number; fecha: string } | null;
  /** La cuenta es de la propia persona: se le habla de vos. */
  paraMi?: boolean;
}

/** Cada cuánto pedimos repasar el cuestionario. */
export const DIAS_REVISION_CUESTIONARIO = 182;
export function tocaRevisarCuestionario(revisadoEn: string | null | undefined, ahora = Date.now()): boolean {
  if (!revisadoEn) return false;
  return ahora - new Date(revisadoEn).getTime() >= DIAS_REVISION_CUESTIONARIO * DIA;
}

// Lo que se hace en otras pantallas también quita el aviso (abrir Mi
// semana, leer el mensaje en el Resumen).
export const claveSemanaAbierta = (planId: string) => `im-semana-abierta:${planId}`;
export const claveMensajeLeido = (planId: string) => `im-mensaje-leido:${planId}`;
export function marcarHecho(clave: string) {
  guardar(clave);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO));
}

export interface SemanaPorEvaluar {
  id: string;
  publishAt: string;
}

const DIA = 86_400_000;
function diasRestantes(fin: string | null, ahora: number): number {
  if (!fin) return 0;
  return Math.max(0, Math.ceil((new Date(fin).getTime() - ahora) / DIA));
}

// Los avisos que corresponden ahora, ya ordenados por prioridad.
export function avisosDe(patient: MyPatient | null | undefined, fuentes: FuentesAvisos = {}, ahora = Date.now()): AvisoCuenta[] {
  if (!patient) return [];
  const { porEvaluar = [], mensajes = [], semanaActual = null, telefono = null, chequeoMes = null, cuestionarioRevisadoEn = null, diasDeComida = [], cita = null, pesoMes = null, hoy = "", preguntas = null, paraMi = false } = fuentes;
  const pid = patient.id;
  const lista: AvisoCuenta[] = [];

  if (patient.estado_cuenta === "demo_finalizada") {
    const desde = patient.demo_fin ? Math.max(0, Math.floor((ahora - new Date(patient.demo_fin).getTime()) / DIA)) : 0;
    lista.push({
      id: `demo-fin:${pid}`,
      version: String(Math.floor(desde / 3)),
      tipo: "demo_fin",
      titulo: "Terminó tu semana gratis",
      detalle: "¿Seguimos? Activá tu programa o escribinos con tus dudas.",
      nota: "Sigue acá hasta que actives el programa.",
    });
  }

  if (patient.estado_cuenta === "en_demo") {
    const n = diasRestantes(patient.demo_fin, ahora);
    const ultimo = n <= 1;
    lista.push({
      id: `demo:${pid}`,
      version: String(n),
      tipo: ultimo ? "demo_ultimo" : "demo",
      titulo: ultimo ? "Semana gratis: último día" : `Semana gratis: te quedan ${n} días`,
      detalle: ultimo ? "Mañana termina. Activá el programa hoy para seguir sin cortes." : "Activá el programa cuando quieras para seguir después de la semana gratis.",
      nota: "Sigue acá hasta que termine la semana gratis o actives el programa.",
    });
  }

  for (const s of porEvaluar) {
    const anterior = semanaTerminada(s.publishAt, new Date(ahora));
    lista.push({
      id: `evaluar:${s.id}`,
      version: "1",
      tipo: "evaluar",
      titulo: anterior ? `Falta evaluar la semana del ${rangoSemana(s.publishAt)}` : "¡Semana completa! Falta evaluarla",
      detalle: "Contanos cómo estuvo: son tres preguntas, y el equipo prepara la próxima con eso.",
      nota: "Se va sola al evaluarla.",
      planId: s.id,
    });
  }

  for (const d of diasDeComida) {
    lista.push({
      id: `dia-comida:${pid}:${d.fecha}`,
      version: "1",
      tipo: "dia_comida",
      titulo: `Evaluar el día de comida de ${patient.nombre.split(" ")[0]}`,
      detalle: `Completaron el menú de ${d.hoy ? "hoy" : "ayer"}. Falta contar cuánto comió y los vasos de agua.`,
      nota: "Se va solo al evaluarlo.",
      fecha: d.fecha,
    });
  }

  if (cita && hoy && tocaAvisarCita(cita, hoy)) {
    const esHoy = cita.fecha === hoy;
    // El ✕ vale para esa vez: el mismo día se recuerda de nuevo.
    const clave = `${pid}:${cita.fecha}:${cita.hora ?? ""}:${esHoy ? "hoy" : "antes"}`;
    lista.push({
      id: `cita:${pid}`,
      version: clave,
      tipo: "cita",
      titulo: "Cita con la nutricionista",
      detalle: textoCita(cita, hoy),
      claveQuitar: `im-cita-quitada:${clave}`,
      cita,
    });
  }

  if (pesoMes && (patient.estado_cuenta === "activa" || patient.estado_cuenta === "en_demo")) {
    lista.push({
      id: `peso:${pid}`,
      version: pesoMes,
      tipo: "peso",
      titulo: "Peso del mes",
      detalle: paraMi ? "¿Cuánto pesás?" : `¿Cuánto pesa ${nombrePila(patient.nombre) ?? "la persona"}?`,
      claveQuitar: `im-peso-quitado:${pid}:${pesoMes}`,
    });
  }

  if (patient.estado_cuenta === "inactiva") {
    lista.push({
      id: `pausa:${pid}`,
      version: "1",
      tipo: "pausa",
      titulo: "El programa está en pausa",
      detalle: "Cuando quieras retomarlo, escribinos y lo reactivamos.",
      nota: "Sigue acá mientras el programa esté en pausa.",
    });
  }

  for (const m of mensajes) {
    lista.push({
      id: `mensaje:${m.id}`,
      version: "1",
      tipo: "mensaje",
      titulo: "El equipo te dejó un mensaje",
      detalle: `Sobre la semana del ${rangoSemana(m.publishAt)}.`,
      claveQuitar: claveMensajeLeido(m.id),
      planId: m.id,
    });
  }

  if (semanaActual && !semanaTerminada(semanaActual.publishAt, new Date(ahora)) && patient.estado_cuenta !== "pendiente_aprobacion") {
    lista.push({
      id: `semana:${semanaActual.id}`,
      version: "1",
      tipo: "semana_nueva",
      titulo: "Ya está lista la semana nueva",
      detalle: `Las actividades del ${rangoSemana(semanaActual.publishAt)}, preparadas por el equipo.`,
      claveQuitar: claveSemanaAbierta(semanaActual.id),
      planId: semanaActual.id,
    });
  }

  if (telefono) {
    lista.push({
      id: `telefono:${telefono}`,
      version: "1",
      tipo: "telefono",
      titulo: "Los avisos de este teléfono están apagados",
      detalle:
        telefono === "bloqueados"
          ? "Para que te avise a la hora de cada actividad, activalos en Ajustes del teléfono → IntegraMente → Notificaciones."
          : "Activalos para que el teléfono te avise a la hora de cada actividad.",
      claveQuitar: `im-aviso-telefono-quitado:${telefono}`,
      bloqueados: telefono === "bloqueados",
    });
  }

  if (chequeoMes && (patient.estado_cuenta === "activa" || patient.estado_cuenta === "en_demo")) {
    lista.push({
      id: `chequeo:${pid}`,
      version: chequeoMes,
      tipo: "cuidador",
      titulo: "¿Cómo estás vos?",
      detalle: "Cuidar también cansa. Son cuatro preguntas, una vez por mes, y las ve solo el equipo.",
      claveQuitar: `im-chequeo-quitado:${chequeoMes}`,
    });
  }

  if (preguntas && preguntas.cuantas > 0) {
    const n = preguntas.cuantas;
    lista.push({
      id: `preguntas:${pid}`,
      version: preguntas.fecha,
      tipo: "preguntas",
      titulo: n === 1 ? "Una pregunta corta" : `${n} preguntas cortas`,
      detalle: `Lo que no te preguntamos al inscribirte${paraMi ? "" : ` a ${patient.nombre.split(" ")[0]}`}. Toma menos de un minuto y ayuda a ajustar el plan.`,
      claveQuitar: `im-preguntas-quitado:${pid}:${preguntas.fecha}`,
    });
  }

  if (patient.estado_cuenta === "activa" && tocaRevisarCuestionario(cuestionarioRevisadoEn, ahora)) {
    lista.push({
      id: `cuestionario:${pid}`,
      version: cuestionarioRevisadoEn!.slice(0, 10),
      tipo: "cuestionario",
      titulo: paraMi ? "¿Seguís igual que hace seis meses?" : `¿Sigue todo igual con ${patient.nombre.split(" ")[0]}?`,
      detalle: "Pasaron seis meses desde la última revisión de las respuestas. Mirá si algo cambió: con eso el equipo ajusta el plan.",
      nota: "Se va al revisarlo.",
    });
  }

  if (patient.estado_cuenta === "pendiente_aprobacion" && patient.tiene_plan_visible) {
    lista.push({
      id: `revision:${pid}`,
      version: "1",
      tipo: "revision",
      titulo: "Estamos revisando tu cuenta",
      detalle:
        "Normalmente tarda un día hábil. Cuando la aprobemos te avisamos por WhatsApp o por correo, y empieza tu semana gratis. Mientras tanto, conocé la app con estas actividades de bienvenida.",
      // La clave de siempre: quien ya lo cerró no lo vuelve a ver.
      claveQuitar: `im-aviso-revision-cerrado:${pid}`,
    });
  }

  // Lo que vence primero, después lo que pide una acción, al final lo informativo.
  const PRIORIDAD: Record<TipoAviso, number> = { demo_fin: 0, demo_ultimo: 1, evaluar: 2, cita: 3, dia_comida: 4, pausa: 5, mensaje: 6, semana_nueva: 7, demo: 8, peso: 9, cuidador: 10, preguntas: 11, cuestionario: 12, telefono: 13, revision: 14 };
  return lista.sort((a, b) => PRIORIDAD[a.tipo] - PRIORIDAD[b.tipo]);
}

const EVENTO = "im-avisos-cuenta";
const claveVisto = (a: AvisoCuenta) => `im-aviso-visto:${a.id}:${a.version}`;

function leer(k: string): boolean {
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
}
function guardar(k: string) {
  try {
    localStorage.setItem(k, "1");
  } catch {
    // Sin almacenamiento: vale hasta recargar (el estado de React lo refleja).
  }
}

export function useAvisosCuenta(patient: MyPatient | null | undefined, fuentes: FuentesAvisos = {}) {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const on = () => setVersion((v) => v + 1);
    window.addEventListener(EVENTO, on);
    return () => window.removeEventListener(EVENTO, on);
  }, []);
  // Por si no hay almacenamiento: lo de esta sesión.
  const [quitados, setQuitados] = useState<string[]>([]);
  const [vistos, setVistos] = useState<string[]>([]);

  const activos = avisosDe(patient, fuentes).filter((a) => !(a.claveQuitar && (leer(a.claveQuitar) || quitados.includes(a.claveQuitar))));
  const nuevos = activos.filter((a) => !leer(claveVisto(a)) && !vistos.includes(claveVisto(a)));

  const avisar = () => window.dispatchEvent(new Event(EVENTO));
  const firma = activos.map(claveVisto).join("|");
  const marcarVistos = useCallback(() => {
    const claves = firma ? firma.split("|") : [];
    for (const k of claves) guardar(k);
    setVistos((v) => [...v, ...claves]);
    avisar();
  }, [firma]);
  const quitar = (a: AvisoCuenta) => {
    if (!a.claveQuitar) return;
    guardar(a.claveQuitar);
    setQuitados((q) => [...q, a.claveQuitar!]);
    avisar();
  };

  return { activos, nuevos, marcarVistos, quitar };
}
