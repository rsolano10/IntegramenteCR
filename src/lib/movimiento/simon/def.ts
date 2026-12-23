import type { Campo, Nivel } from "../../actividades/contrato";
import { NIVELES, nivelLabel } from "../../actividades/contrato";
import { PASOS } from "../fase2/carretas";
import { PATRONES } from "../fase2/lluvia";
import { RITMO_ETIQUETA, RITMOS, RONDAS, type Ritmo } from "./reglas";

// Los juegos de movimiento con cámara como recursos de la Biblioteca (modo
// casa). No usan modo "interactiva": esas viven dentro de Marco.tsx y estos
// necesitan su propio contenedor a pantalla completa, con cámara.
// Tipos: Simón dice, los de la Fase 2 (El yigüirro canta, El desfile de
// carretas y La lluvia en el zinc) y Colores del semáforo.

export const TIPOS_MOVIMIENTO = ["simon-dice", "yiguirro", "semaforo", "carretas", "lluvia"] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

export interface ExtrasMovimiento {
  modo: "movimiento";
  tipo: TipoMovimiento;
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
  // A veces, dos movimientos seguidos («Seguí la secuencia»; tres en retador).
  secuencias?: boolean;
  // A mitad del juego la regla se da vuelta (solo con trampas).
  cambioDeRegla?: boolean;
  // Sumar movimientos nuevos en casa tras 5 aciertos seguidos (viejo: hoy es nivelMax).
  subirEnCasa?: boolean;
  // Dificultad adaptativa en casa, dentro de este rango: sube un nivel tras
  // 5 aciertos seguidos y baja uno tras 2 fallos seguidos, sin decirlo.
  // Por defecto puede bajar hasta suave y no sube (salvo subirEnCasa).
  nivelMin?: Nivel;
  nivelMax?: Nivel;
  // El desfile de carretas: pasos hasta Sarchí (20 a 60; por defecto 30).
  pasos?: number;
  // La lluvia en el zinc: cuántos patrones (4 a 10; por defecto 6).
  patrones?: number;
  // Siempre: primero una sesión en el consultorio (spec 9.3).
  requiereConsultorio: true;
}

export const esMovimiento = (ex: { modo?: string } | null | undefined): ex is ExtrasMovimiento => ex?.modo === "movimiento";
// El tipo de juego (los recursos viejos no lo traen o traen uno desconocido: Simón dice).
export const tipoMovimiento = (ex: Partial<ExtrasMovimiento> | null | undefined): TipoMovimiento => (ex?.tipo && (TIPOS_MOVIMIENTO as readonly string[]).includes(ex.tipo) ? ex.tipo : "simon-dice");
// Solo Simón dice (y sus variantes: el yigüirro y el semáforo) se juega en la sesión del consultorio.
export const conSesionConsultorio = (ex: Partial<ExtrasMovimiento> | null | undefined) => {
  const t = tipoMovimiento(ex);
  return t === "simon-dice" || t === "yiguirro" || t === "semaforo";
};

export interface ConfigCasa {
  nivel: 1 | 2 | 3;
  nivelMin: 1 | 2 | 3;
  nivelMax: 1 | 2 | 3;
  rondas: number;
  trampas: boolean;
  correccionDeLado: boolean;
  ritmo: Ritmo;
  secuencias: boolean;
  cambioDeRegla: boolean;
  subirEnCasa: boolean;
  pasos: number;
  patrones: number;
}

// suave = nivel 1, medio = nivel 2, retador = nivel 3.
export const NIVEL_NUM: Record<Nivel, 1 | 2 | 3> = { suave: 1, medio: 2, retador: 3 };

export function configCasa(ex: Partial<ExtrasMovimiento>): ConfigCasa {
  const nivel = ex.nivel && NIVELES.includes(ex.nivel) ? ex.nivel : "suave";
  const r = Number(ex.rondas);
  const n = NIVEL_NUM[nivel];
  const min = ex.nivelMin && NIVELES.includes(ex.nivelMin) ? Math.min(n, NIVEL_NUM[ex.nivelMin]) : 1;
  const max = ex.nivelMax && NIVELES.includes(ex.nivelMax) ? Math.max(n, NIVEL_NUM[ex.nivelMax]) : ex.subirEnCasa === true ? 3 : n;
  return {
    nivel: n,
    nivelMin: min as 1 | 2 | 3,
    nivelMax: max as 1 | 2 | 3,
    rondas: Number.isFinite(r) ? Math.min(RONDAS.casa.max, Math.max(RONDAS.casa.min, Math.round(r))) : RONDAS.casa.porDefecto,
    trampas: ex.trampas !== false,
    correccionDeLado: ex.correccionDeLado !== false,
    ritmo: ex.ritmo && RITMOS.includes(ex.ritmo) ? ex.ritmo : "normal",
    secuencias: ex.secuencias === true,
    cambioDeRegla: ex.cambioDeRegla === true,
    subirEnCasa: max > n,
    pasos: rango(ex.pasos, PASOS),
    patrones: rango(ex.patrones, PATRONES),
  };
}

function rango(v: unknown, r: { min: number; max: number; porDefecto: number }): number {
  const n = Number(v);
  return v !== undefined && v !== null && Number.isFinite(n) ? Math.min(r.max, Math.max(r.min, Math.round(n))) : r.porDefecto;
}

// Lo que cambia entre los juegos: nombre, ajustes de la clínica, validación y resumen.
export interface DefMovimiento {
  tipo: TipoMovimiento;
  version: number;
  nombre: string;
  // Metadato interno para la clínica; nunca se muestra a la familia.
  area: string;
  // Para la portada (casa).
  explicacion: string;
  // Qué ajustes muestra el editor de la clínica.
  ajustes: { nivel: boolean; rondas: boolean; trampas: boolean; correccionDeLado: boolean; secuencias: boolean; cambioDeRegla?: boolean; subirEnCasa: boolean; pasos: boolean; patrones: boolean };
  campos: Campo[];
  validar(ex: Partial<ExtrasMovimiento>): string[];
  resumen(ex: Partial<ExtrasMovimiento>): string;
}

const CAMPO_RITMO: Campo = { clave: "ritmo", tipo: "opcion", etiqueta: "Ritmo sugerido", opciones: RITMOS.map((r) => ({ valor: r, etiqueta: RITMO_ETIQUETA[r] })), ayuda: "La familia lo puede cambiar antes de empezar." };
const nivelDeNum = (n: number): Nivel => (Object.keys(NIVEL_NUM) as Nivel[]).find((k) => NIVEL_NUM[k] === n) ?? "suave";
const nombreNivel = (c: ConfigCasa) => nivelLabel[nivelDeNum(c.nivel)];
// «(se ajusta de suave a retador)» si la dificultad puede cambiar en casa.
const rangoTexto = (c: ConfigCasa) => (c.nivelMin === c.nivelMax ? "" : ` (se ajusta de ${nivelLabel[nivelDeNum(c.nivelMin)].toLowerCase()} a ${nivelLabel[nivelDeNum(c.nivelMax)].toLowerCase()})`);
function validarComun(ex: Partial<ExtrasMovimiento>): string[] {
  return ex.nivel && !NIVELES.includes(ex.nivel) ? ["Elegí un nivel válido."] : [];
}
function validarRango(v: unknown, r: { min: number; max: number }, que: string): string[] {
  if (v === undefined || v === null) return [];
  const n = Number(v);
  return !Number.isFinite(n) || n < r.min || n > r.max ? [`${que} van de ${r.min} a ${r.max}.`] : [];
}

export const SIMON_DEF: DefMovimiento = {
  tipo: "simon-dice",
  version: 1,
  nombre: "Simón dice",
  // Metadato interno para la clínica; nunca se muestra a la familia.
  area: "Movilidad, lateralidad y control inhibitorio",
  explicacion: "Clara dice qué movimiento hacer. Solo se hace si dice «Simón dice». Siempre con la espalda apoyada y con calma.",
  ajustes: { nivel: true, rondas: true, trampas: true, correccionDeLado: true, secuencias: true, cambioDeRegla: true, subirEnCasa: true, pasos: false, patrones: false },
  campos: [
    { clave: "rondas", tipo: "numero", etiqueta: "Rondas por sesión", min: RONDAS.casa.min, max: RONDAS.casa.max, ayuda: "Entre 6 y 12. Por defecto, 8." },
    { clave: "trampas", tipo: "booleano", etiqueta: "Con trampas (órdenes sin «Simón dice»)" },
    { clave: "correccionDeLado", tipo: "booleano", etiqueta: "Una oportunidad de corregir el lado", ayuda: "Solo en el nivel suave." },
    CAMPO_RITMO,
    { clave: "secuencias", tipo: "booleano", etiqueta: "A veces, dos movimientos seguidos («Seguí la secuencia»)", ayuda: "Trabaja memoria. Desde la tercera ronda, nunca dos seguidas. En retador, tres movimientos." },
    { clave: "cambioDeRegla", tipo: "booleano", etiqueta: "A mitad del juego, la regla al revés", ayuda: "Flexibilidad mental: desde la mitad se hace solo lo que Clara dice sin «Simón dice». Necesita trampas. Mejor desde el nivel medio." },
    { clave: "nivelMax", tipo: "opcion", etiqueta: "Si le sale bien, puede subir hasta", opciones: NIVELES.map((v) => ({ valor: v, etiqueta: nivelLabel[v] })), ayuda: "Tras 5 aciertos seguidos suma movimientos nuevos, sin decirle «nivel» a la familia." },
    { clave: "nivelMin", tipo: "opcion", etiqueta: "Si le cuesta, puede bajar hasta", opciones: NIVELES.map((v) => ({ valor: v, etiqueta: nivelLabel[v] })), ayuda: "Tras 2 fallos seguidos vuelve a movimientos más simples, sin decirlo." },
  ],
  validar(ex) {
    return [...validarRango(ex.rondas ?? RONDAS.casa.porDefecto, RONDAS.casa, "Las rondas"), ...validarComun(ex)];
  },
  resumen(ex) {
    const c = configCasa(ex);
    return `${nombreNivel(c)}${rangoTexto(c)} · ${c.rondas} rondas${c.trampas ? " · con trampas" : ""}${c.secuencias ? " · con secuencias" : ""}${c.cambioDeRegla && c.trampas ? " · regla al revés a mitad" : ""} · con cámara (o sin cámara)`;
  },
};

export const YIGUIRRO_DEF: DefMovimiento = {
  tipo: "yiguirro",
  version: 1,
  nombre: "El yigüirro canta",
  area: "Control inhibitorio con señal auditiva y movilidad de brazos",
  explicacion: "Canta un pájaro y Clara dice un movimiento de brazos. Si canta el yigüirro, lo hacés. Si canta el zanate, quieto. Siempre con la espalda apoyada.",
  ajustes: { nivel: true, rondas: true, trampas: true, correccionDeLado: true, secuencias: false, subirEnCasa: false, pasos: false, patrones: false },
  campos: [
    { clave: "rondas", tipo: "numero", etiqueta: "Rondas por sesión", min: RONDAS.casa.min, max: RONDAS.casa.max, ayuda: "Entre 6 y 12. Por defecto, 8." },
    { clave: "trampas", tipo: "booleano", etiqueta: "Con el zanate (rondas para quedarse quieto)" },
    CAMPO_RITMO,
  ],
  validar: (ex) => SIMON_DEF.validar(ex),
  resumen(ex) {
    const c = configCasa(ex);
    return `${nombreNivel(c)} · ${c.rondas} rondas${c.trampas ? " · con el zanate" : " · solo el yigüirro"} · brazos · con cámara (o sin cámara)`;
  },
};

export const SEMAFORO_DEF: DefMovimiento = {
  tipo: "semaforo",
  version: 1,
  nombre: "Colores del semáforo",
  area: "Atención selectiva y control inhibitorio (tipo Stroop) con movilidad de brazos",
  explicacion: "Aparece una palabra de color. Se responde al color de las letras, no a lo que dice: verde, el brazo derecho; rojo, el izquierdo; amarillo, los dos. En retador, a mitad del juego vale lo que dice la palabra. Siempre con la espalda apoyada.",
  ajustes: { nivel: true, rondas: true, trampas: false, correccionDeLado: false, secuencias: false, subirEnCasa: false, pasos: false, patrones: false },
  campos: [
    { clave: "rondas", tipo: "numero", etiqueta: "Rondas por sesión", min: RONDAS.casa.min, max: RONDAS.casa.max, ayuda: "Entre 6 y 12. Por defecto, 8. En suave, una de cada cuatro palabras no coincide con su color; desde medio, la mitad. En retador, la regla cambia a mitad del juego." },
    CAMPO_RITMO,
  ],
  validar: (ex) => SIMON_DEF.validar(ex),
  resumen(ex) {
    const c = configCasa(ex);
    return `${nombreNivel(c)} · ${c.rondas} rondas${c.nivel === 3 ? " · cambia a la palabra a mitad" : ""} · brazos · con cámara (o sin cámara)`;
  },
};

export const CARRETAS_DEF: DefMovimiento = {
  tipo: "carretas",
  version: 1,
  nombre: "El desfile de carretas",
  area: "Marcha sentada, ritmo y doble tarea (evocación)",
  explicacion: "Marchá en la silla al ritmo del tambor, una rodilla y después la otra, y decí un cantón de Costa Rica en cada paso. Cada paso acerca la carreta a Sarchí.",
  ajustes: { nivel: false, rondas: false, trampas: false, correccionDeLado: false, secuencias: false, subirEnCasa: false, pasos: true, patrones: false },
  campos: [{ clave: "pasos", tipo: "numero", etiqueta: "Pasos hasta Sarchí", min: PASOS.min, max: PASOS.max, ayuda: "Entre 20 y 60. Por defecto, 30." }, CAMPO_RITMO],
  validar: (ex) => validarRango(ex.pasos, PASOS, "Los pasos"),
  resumen(ex) {
    const c = configCasa(ex);
    return `${c.pasos} pasos · tambor ${RITMO_ETIQUETA[c.ritmo].toLowerCase()} · con cámara (o sin cámara)`;
  },
};

export const LLUVIA_DEF: DefMovimiento = {
  tipo: "lluvia",
  version: 1,
  nombre: "La lluvia en el zinc",
  area: "Memoria de trabajo secuencial y coordinación bilateral",
  explicacion: "Mirá y escuchá dónde caen las gotas en el techo, y repetilo con palmadas en tus rodillas. Cada vez la lluvia trae una gota más.",
  ajustes: { nivel: true, rondas: false, trampas: false, correccionDeLado: false, secuencias: false, subirEnCasa: false, pasos: false, patrones: true },
  campos: [{ clave: "patrones", tipo: "numero", etiqueta: "Patrones por sesión", min: PATRONES.min, max: PATRONES.max, ayuda: "Entre 4 y 10. Por defecto, 6. Desde el nivel medio, también palmadas cruzadas." }, CAMPO_RITMO],
  validar: (ex) => [...validarRango(ex.patrones, PATRONES, "Los patrones"), ...validarComun(ex)],
  resumen(ex) {
    const c = configCasa(ex);
    return `${nombreNivel(c)} · ${c.patrones} patrones${c.nivel >= 2 ? " · con palmadas cruzadas" : ""} · con cámara (o sin cámara)`;
  },
};

export const DEFS_MOVIMIENTO: Record<TipoMovimiento, DefMovimiento> = { "simon-dice": SIMON_DEF, yiguirro: YIGUIRRO_DEF, semaforo: SEMAFORO_DEF, carretas: CARRETAS_DEF, lluvia: LLUVIA_DEF };
export const defMovimiento = (ex: Partial<ExtrasMovimiento> | null | undefined): DefMovimiento => DEFS_MOVIMIENTO[tipoMovimiento(ex)];

export const EXTRAS_POR_DEFECTO: ExtrasMovimiento = { modo: "movimiento", tipo: "simon-dice", version: 1, nivel: "suave", rondas: 8, trampas: true, correccionDeLado: true, requiereConsultorio: true };
