// Genera la base de consultas de cuidado para Clara
// (business/CLARA_BASE_CONSULTAS.md) a partir del JSON curado por el equipo.
//
// Uso:
//   npx tsx scripts/clara/generar-consultas.ts "business/Clara - Base de conocimiento completa v0.5.json" business/CLARA_BASE_CONSULTAS.md
//
// El JSON trae claves de una app genérica (tabla_cognitiva, solicitar_cita…).
// Acá se traducen a pantallas que existen. Lo que no se pudo confirmar se
// omite. Las reglas generales (seguridad, tono, cierres) van en el prompt del
// agente: por RAG no hay garantía de que lleguen en cada respuesta.

import { readFileSync, writeFileSync } from "node:fs";

interface Entrada {
  id: string;
  publico: string;
  pregunta: string;
  variantes: string[];
  ruta_por_defecto: string;
  respuesta: string;
  regla_de_escalamiento: string | null;
  cierre_valoracion: { texto: string } | null;
  recurso_app: { clave: string } | null;
  derivacion_equipo: { texto_informativo: string; ruta_profesional: string } | null;
}
interface Base {
  version: string;
  fecha: string;
  grupos: { id: string; titulo: string; entradas: Entrada[] }[];
}

const [, , entrada, salida] = process.argv;
if (!entrada || !salida) {
  console.error("Uso: npx tsx scripts/clara/generar-consultas.ts base.json salida.md");
  process.exit(1);
}
const base = JSON.parse(readFileSync(entrada, "utf8")) as Base;

// Sin confirmar: «NeuroActivo» y sus ciclos de cuatro meses no figuran en
// los programas de la app.
const OMITIR = new Set(["APP05"]);

// Respuestas que dependen de cómo es la app hoy.
const RESPUESTAS: Record<string, string> = {
  APP02:
    "En el programa Autoguiado encontrás actividades semanales para practicar en casa. En el programa con sesiones profesionales, el equipo usa una valoración neuropsicológica reciente para escoger objetivos y ajustar las actividades a lo que necesitás. Si ya tenés un informe, primero el equipo puede decirte si les sirve.",
  APP04:
    "Para el programa con sesiones, el equipo parte de una valoración neuropsicológica de los últimos 12 meses. Si ya tenés una, aunque sea de otro centro, pueden decirte si les sirve. El Autoguiado no la pide. No repitás pruebas solo por entrar a la app ni me mandés el informe por este chat.",
  GG17:
    "Los ejercicios que te asignó el equipo aparecen en la app, en «Hoy» el día que tocan y en «Mi semana» todos juntos. Se hacen paso a paso y algunos traen video. Si no te aparece ninguno, no lo sustituyás por un video más difícil: el equipo es quien los asigna.",
  NU66:
    "Las ideas de comida están en Nutrición: menú de la cuenta, «Herramientas». La activa el equipo para cada persona; si no está activa, la tarjeta lo dice. Si el equipo ya te dio indicaciones sobre líquidos, azúcar o texturas, seguí esas indicaciones antes que una idea general.",
};
const AGREGAR: Record<string, string> = {
  AL04: "En Costa Rica, la línea 1322 «Aquí Estoy» da apoyo emocional gratis, las 24 horas.",
};

const EN_LA_APP: Record<string, string> = {
  tabla_cognitiva: "al terminar lo del día, o en un día libre, «¿Con ganas de más?» en «Hoy» abre ideas para practicar",
  reminiscencia: "al terminar lo del día, o en un día libre, «¿Con ganas de más?» en «Hoy» abre ideas por tema",
  rutina_movimiento_asignada: "los ejercicios que asignó el equipo están en «Hoy» y «Mi semana»; solo esos",
  guia_nutricion: "si el equipo activó Nutrición, está en el menú de la cuenta, «Herramientas»",
};

const URGENCIA: Record<string, string> = {
  emergencia_ahora: "emergencia: llamar al 9-1-1 ya",
  valoracion_hoy: "atención de salud hoy mismo",
  consulta: "conviene consultarlo, sin urgencia si está estable",
  orientacion: "orientación para la casa",
};

const todas = base.grupos.flatMap((g) => g.entradas);
const preguntas = new Map(todas.map((e) => [e.id, e.pregunta]));
const REF = /\b(?:EN|DC|DL|DM|DS|EM|AL|APP|TX|GG|DT|MS|NU)\d{2}\b/g;

// Los códigos internos no le sirven a Clara (y podría repetirlos).
function sinCodigos(texto: string): string {
  return texto
    .replace(REF, (id) => {
      const p = preguntas.get(id);
      if (!p) throw new Error(`Referencia desconocida: ${id}`);
      return `ver «${p}»`;
    })
    .replace(/emergencia_ahora/g, "llamar al 9-1-1 ya")
    .replace(/valoracion_hoy/g, "atención hoy");
}

const fichas: string[] = [];
let cuantas = 0;
for (const g of base.grupos) {
  fichas.push(`# ${g.titulo}`);
  for (const e of g.entradas) {
    if (OMITIR.has(e.id)) continue;
    cuantas++;
    const lineas = [
      `## ${e.pregunta}`,
      `También lo dicen así: ${e.variantes.join("; ")}.`,
      `Respuesta: ${RESPUESTAS[e.id] ?? e.respuesta}${AGREGAR[e.id] ? ` ${AGREGAR[e.id]}` : ""}`,
      `Nivel: ${URGENCIA[e.ruta_por_defecto]}.`,
    ];
    if (e.regla_de_escalamiento) lineas.push(`Cuidado: ${sinCodigos(e.regla_de_escalamiento)}`);
    // En una urgencia no se ofrece nada más.
    if (e.ruta_por_defecto === "orientacion" || e.ruta_por_defecto === "consulta") {
      if (e.recurso_app) {
        const enApp = EN_LA_APP[e.recurso_app.clave];
        if (!enApp) throw new Error(`Recurso sin traducir: ${e.recurso_app.clave}`);
        lineas.push(`En la app (opcional): ${enApp}.`);
      }
      // Psicología no figura en el equipo de la app: no se ofrece hasta confirmarla.
      const derivacion = e.derivacion_equipo?.ruta_profesional === "psico" ? undefined : e.derivacion_equipo?.texto_informativo;
      const cierre = e.cierre_valoracion?.texto ?? derivacion;
      if (cierre) lineas.push(`Quién puede ayudar (opcional, una vez por conversación): ${cierre}`);
    }
    fichas.push(lineas.join("\n"));
  }
}

const doc = `<!-- Generado por scripts/clara/generar-consultas.ts desde la versión ${base.version} (${base.fecha}). No editar a mano. -->

Consultas de cuidado: respuestas del equipo de IntegraMente para Clara sobre memoria, emociones, conducta, movimiento, doble tarea, estimulación con los sentidos y comidas en casa. Cada ficha trae la pregunta, otras formas de decirla y la respuesta. Clara la adapta a quien pregunta, sin diagnosticar ni recetar.

${fichas.join("\n\n")}
`;
const sobra = doc.match(REF);
if (sobra) throw new Error(`Quedaron códigos internos: ${sobra.join(", ")}`);
writeFileSync(salida, doc);
console.log(`${cuantas} consultas, ${Math.round(doc.length / 1024)} KB`);
