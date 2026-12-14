import { useCallback, useEffect, useState } from "react";
import type { MyPatient } from "./useMyPatient";

// Los avisos de la cuenta (semana gratis, cuenta en revisión, fin de la
// prueba): viven en la campana del encabezado, no en las pantallas
// principales. Cada aviso tiene una clave propia; en este dispositivo se
// guarda cuáles ya se vieron (el numerito los deja de contar) y cuáles se
// quitaron con la ✕ (dejan de aparecer). La cuenta regresiva lleva los días
// en la clave: con el número nuevo vuelve a ser un aviso nuevo.

export type TipoAviso = "revision" | "demo" | "demo_fin";

export interface AvisoCuenta {
  clave: string;
  tipo: TipoAviso;
  titulo: string;
  detalle: string;
}

function diasRestantes(fin: string | null): number {
  if (!fin) return 0;
  return Math.max(0, Math.ceil((new Date(fin).getTime() - Date.now()) / 86_400_000));
}

// Los avisos que corresponden al estado actual de la cuenta.
export function avisosDe(patient: MyPatient | null | undefined): AvisoCuenta[] {
  if (!patient) return [];
  switch (patient.estado_cuenta) {
    case "pendiente_aprobacion":
      if (!patient.tiene_plan_visible) return [];
      return [
        {
          // La clave de siempre: quien ya lo cerró en Hoy no lo vuelve a ver.
          clave: `im-aviso-revision-cerrado:${patient.id}`,
          tipo: "revision",
          titulo: "Estamos revisando tu cuenta",
          detalle:
            "Normalmente tarda un día hábil. Cuando la aprobemos te avisamos por WhatsApp o por correo, y empieza tu semana gratis. Mientras tanto, conocé la app con estas actividades de bienvenida.",
        },
      ];
    case "en_demo": {
      const n = diasRestantes(patient.demo_fin);
      return [
        {
          clave: `im-aviso-demo-cerrado:${patient.id}:${n}`,
          tipo: "demo",
          titulo: n <= 1 ? "Semana gratis: último día" : `Semana gratis: te quedan ${n} días`,
          detalle: "Activá el programa cuando quieras para seguir después de la semana gratis.",
        },
      ];
    }
    case "demo_finalizada":
      return [
        {
          clave: `im-aviso-demo-fin-cerrado:${patient.id}`,
          tipo: "demo_fin",
          titulo: "Terminó tu semana gratis",
          detalle: "¿Seguimos? Activá tu programa o escribinos con tus dudas.",
        },
      ];
    default:
      return [];
  }
}

const EVENTO = "im-avisos-cuenta";
const leido = (clave: string) => `${clave}:visto`;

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

export function useAvisosCuenta(patient: MyPatient | null | undefined) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const on = () => setVersion((v) => v + 1);
    window.addEventListener(EVENTO, on);
    return () => window.removeEventListener(EVENTO, on);
  }, []);
  // Quitados en esta sesión (por si no hay almacenamiento).
  const [quitados, setQuitados] = useState<string[]>([]);
  const [vistos, setVistos] = useState<string[]>([]);
  void version;

  const activos = avisosDe(patient).filter((a) => !leer(a.clave) && !quitados.includes(a.clave));
  const nuevos = activos.filter((a) => !leer(leido(a.clave)) && !vistos.includes(a.clave));

  const avisar = () => window.dispatchEvent(new Event(EVENTO));
  const marcarVistos = useCallback(() => {
    for (const a of activos) guardar(leido(a.clave));
    setVistos((v) => [...v, ...activos.map((a) => a.clave)]);
    avisar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activos.map((a) => a.clave).join("|")]);
  const quitar = (clave: string) => {
    guardar(clave);
    setQuitados((q) => [...q, clave]);
    avisar();
  };

  return { activos, nuevos, marcarVistos, quitar };
}
