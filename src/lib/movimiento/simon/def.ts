import type { Campo, Nivel } from "../../actividades/contrato";
import { NIVELES, nivelLabel } from "../../actividades/contrato";
import { RITMO_ETIQUETA, RITMOS, RONDAS, type Ritmo } from "./reglas";

// Simón dice como recurso de la Biblioteca (modo casa). No usa
// modo "interactiva": esas viven dentro de Marco.tsx y esta necesita su propio
// contenedor a pantalla completa, con cámara.

export interface ExtrasMovimiento {
  modo: "movimiento";
  // En la Fase 2 habrá más tipos.
  tipo: "simon-dice";
  version: number;
  // Por defecto "suave" (= nivel 1).
  nivel?: Nivel;
  // 6 a 12; por defecto 8 (decisión D2).
  rondas?: number;
  trampas?: boolean;
  // Solo aplica en suave.
  correccionDeLado?: boolean;
  // Ritmo sugerido por la clínica (la familia lo puede cambiar).
  ritmo?: Ritmo;
  // A veces, dos movimientos seguidos («Seguí la secuencia»).
  secuencias?: boolean;
  // Sumar movimientos nuevos en casa tras 5 aciertos seguidos.
  subirEnCasa?: boolean;
  // Siempre: primero una sesión en el consultorio (spec 9.3).
  requiereConsultorio: true;
}

export const esMovimiento = (ex: { modo?: string } | null | undefined): ex is ExtrasMovimiento => ex?.modo === "movimiento";

export interface ConfigCasa {
  nivel: 1 | 2 | 3;
  rondas: number;
  trampas: boolean;
  correccionDeLado: boolean;
  ritmo: Ritmo;
  secuencias: boolean;
  subirEnCasa: boolean;
}

// suave = nivel 1, medio = nivel 2, retador = nivel 3.
export const NIVEL_NUM: Record<Nivel, 1 | 2 | 3> = { suave: 1, medio: 2, retador: 3 };

export function configCasa(ex: Partial<ExtrasMovimiento>): ConfigCasa {
  const nivel = ex.nivel && NIVELES.includes(ex.nivel) ? ex.nivel : "suave";
  const r = Number(ex.rondas);
  return {
    nivel: NIVEL_NUM[nivel],
    rondas: Number.isFinite(r) ? Math.min(RONDAS.casa.max, Math.max(RONDAS.casa.min, Math.round(r))) : RONDAS.casa.porDefecto,
    trampas: ex.trampas !== false,
    correccionDeLado: ex.correccionDeLado !== false,
    ritmo: ex.ritmo && RITMOS.includes(ex.ritmo) ? ex.ritmo : "normal",
    secuencias: ex.secuencias === true,
    subirEnCasa: ex.subirEnCasa === true,
  };
}

export const SIMON_DEF = {
  tipo: "simon-dice" as const,
  version: 1,
  nombre: "Simón dice",
  // Metadato interno para la clínica; nunca se muestra a la familia.
  area: "Movilidad, lateralidad y control inhibitorio",
  campos: [
    { clave: "rondas", tipo: "numero", etiqueta: "Rondas por sesión", min: RONDAS.casa.min, max: RONDAS.casa.max, ayuda: "Entre 6 y 12. Por defecto, 8." },
    { clave: "trampas", tipo: "booleano", etiqueta: "Con trampas (órdenes sin «Simón dice»)" },
    { clave: "correccionDeLado", tipo: "booleano", etiqueta: "Una oportunidad de corregir el lado", ayuda: "Solo en el nivel suave." },
    { clave: "ritmo", tipo: "opcion", etiqueta: "Ritmo sugerido", opciones: RITMOS.map((r) => ({ valor: r, etiqueta: RITMO_ETIQUETA[r] })), ayuda: "La familia lo puede cambiar antes de empezar." },
    { clave: "secuencias", tipo: "booleano", etiqueta: "A veces, dos movimientos seguidos («Seguí la secuencia»)", ayuda: "Trabaja memoria. Desde la tercera ronda, nunca dos seguidas." },
    { clave: "subirEnCasa", tipo: "booleano", etiqueta: "Sumar movimientos nuevos si le salen bien", ayuda: "Tras 5 aciertos seguidos pasa al nivel siguiente, sin decirle «nivel» a la familia." },
  ] as Campo[],
  validar(ex: Partial<ExtrasMovimiento>): string[] {
    const errores: string[] = [];
    const r = Number(ex.rondas ?? RONDAS.casa.porDefecto);
    if (!Number.isFinite(r) || r < RONDAS.casa.min || r > RONDAS.casa.max) errores.push(`Las rondas van de ${RONDAS.casa.min} a ${RONDAS.casa.max}.`);
    if (ex.nivel && !NIVELES.includes(ex.nivel)) errores.push("Elegí un nivel válido.");
    return errores;
  },
  resumen(ex: Partial<ExtrasMovimiento>): string {
    const c = configCasa(ex);
    const nivel = nivelLabel[(Object.keys(NIVEL_NUM) as Nivel[]).find((k) => NIVEL_NUM[k] === c.nivel) ?? "suave"];
    return `${nivel} · ${c.rondas} rondas${c.trampas ? " · con trampas" : ""}${c.secuencias ? " · con secuencias" : ""}${c.subirEnCasa ? " · suma movimientos nuevos" : ""} · con cámara (o sin cámara)`;
  },
};

export const EXTRAS_POR_DEFECTO: ExtrasMovimiento = { modo: "movimiento", tipo: "simon-dice", version: 1, nivel: "suave", rondas: 8, trampas: true, correccionDeLado: true, requiereConsultorio: true };
