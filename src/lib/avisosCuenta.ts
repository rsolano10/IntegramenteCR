import { useCallback, useEffect, useState } from "react";
import type { MyPatient } from "./useMyPatient";
import { rangoSemana, semanaTerminada } from "./planWeek";

// Los avisos de la campana del encabezado. Política (ver la regla 4.12):
//
//   aviso                      aparece                         ¿se quita?  vuelve a ser «nuevo»
//   Terminó la semana gratis   demo vencida, hasta activar     no          cada 3 días
//   Semana gratis: último día  último día de la prueba         no          ese día
//   Semana gratis: X días      durante la prueba               no          cada día (cambia el número)
//   Falta evaluar la semana    una por semana sin evaluar      no          al aparecer cada semana
//   Programa en pausa          cuenta inactiva                 no          una vez
//   Estamos revisando…         en revisión con bienvenida      sí (✕)      una vez
//
// Los fijos se van solos cuando cambia la situación (se activa el programa,
// se evalúa la semana); llevan una nota que lo dice. El numerito cuenta los
// no vistos: cada aviso tiene un `id` y una `version`; al abrir la campana
// se marcan vistos (id + version) y una versión nueva vuelve a contar.

export type TipoAviso = "demo_fin" | "demo_ultimo" | "demo" | "evaluar" | "pausa" | "revision";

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
  /** Para «evaluar»: la semana. */
  planId?: string;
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
export function avisosDe(patient: MyPatient | null | undefined, porEvaluar: SemanaPorEvaluar[] = [], ahora = Date.now()): AvisoCuenta[] {
  if (!patient) return [];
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
    const anterior = semanaTerminada(s.publishAt);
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
  const PRIORIDAD: Record<TipoAviso, number> = { demo_fin: 0, demo_ultimo: 1, evaluar: 2, demo: 3, pausa: 4, revision: 5 };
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

export function useAvisosCuenta(patient: MyPatient | null | undefined, porEvaluar: SemanaPorEvaluar[] = []) {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const on = () => setVersion((v) => v + 1);
    window.addEventListener(EVENTO, on);
    return () => window.removeEventListener(EVENTO, on);
  }, []);
  // Por si no hay almacenamiento: lo de esta sesión.
  const [quitados, setQuitados] = useState<string[]>([]);
  const [vistos, setVistos] = useState<string[]>([]);

  const activos = avisosDe(patient, porEvaluar).filter((a) => !(a.claveQuitar && (leer(a.claveQuitar) || quitados.includes(a.claveQuitar))));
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
