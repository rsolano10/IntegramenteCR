// Genera la base de conocimiento de actividades para Clara
// (business/CLARA_BASE_ACTIVIDADES.md): una ficha por actividad, con el
// guion de la sesión guiada (código) y los campos PÚBLICOS del recurso.
// Nunca lo interno del equipo (media_resources_interno), ni la
// «adaptación» vieja por semáforos, ni nombres de etapas clínicas.
//
// Uso:
//   1. Exportar los recursos (consulta en el comentario de abajo) a un JSON.
//   2. npx tsx scripts/clara/generar-base.ts recursos.json business/CLARA_BASE_ACTIVIDADES.md
//
// select jsonb_agg(jsonb_build_object('codigo', codigo, 'titulo', titulo, 'modulo', modulo,
//   'tipo', tipo, 'duracion', duracion, 'detalle', detalle, 'materiales', materiales,
//   'pasos', pasos, 'precaucion', precaucion, 'ciencia', ciencia, 'por_que', por_que,
//   'sabias_que', sabias_que, 'actividad', actividad, 'dosis', dosis, 'ten_en_cuenta', ten_en_cuenta,
//   'para_cerrar', para_cerrar, 'ayuda', ayuda, 'adaptacion_por_etapa', adaptacion_por_etapa,
//   'modo', extras->>'modo', 'juego', case when extras->>'modo' = 'interactiva' then extras->>'tipo' end,
//   'media_kind', media_kind, 'estado', coalesce(estado_clinico, 'aprobado')) order by modulo, codigo) as filas
// from media_resources where activo and coalesce(estado_clinico, 'aprobado') <> 'bloqueado';

import { readFileSync, writeFileSync } from "node:fs";
import { GUIONES, aTenerAMano, resumenPasos } from "../../src/lib/sesiones";
import { NOMBRE_PARTE, PARTES, partesDe } from "../../src/lib/sesiones/partes";
import { CLIPS, SIN_VIDEO } from "../../src/lib/sesiones/clips";
import type { Escena, Guion } from "../../src/lib/sesiones/tipos";
import { describirEscena } from "../../src/lib/claraActividad";
import { antesDeEmpezar, cuandoParar } from "../../src/lib/bloquesGerontogimnasia";
import { moduloLabel, type ResourceModulo } from "../../src/lib/modulos";

interface Recurso {
  codigo: string;
  titulo: string;
  modulo: ResourceModulo;
  tipo: string;
  duracion: string | null;
  detalle: string | null;
  materiales: string | null;
  pasos: string[] | null;
  precaucion: string | null;
  ciencia: { gancho?: string; evidencia?: string; cierre?: string } | null;
  por_que: string | null;
  sabias_que: string | null;
  actividad: string | null;
  dosis: string | null;
  ten_en_cuenta: string | null;
  para_cerrar: string | null;
  ayuda: string | null;
  adaptacion_por_etapa: Record<string, string> | null;
  modo: string | null;
  juego: string | null;
  media_kind: string | null;
  estado?: string;
}

const [, , entrada, salida] = process.argv;
if (!entrada || !salida) {
  console.error("Uso: npx tsx scripts/clara/generar-base.ts recursos.json salida.md");
  process.exit(1);
}
// Los ejercicios con video que el equipo todavía no aprobó (GER-036 en
// adelante, «En revisión») no entran: Clara no habla de lo que nadie revisó.
const sinAprobar = (r: Recurso) => r.estado === "en_revision" && /^GER-0(3[6-9]|[4-9]\d)$/.test(r.codigo);
const recursos = (JSON.parse(readFileSync(entrada, "utf8")) as Recurso[]).filter((r) => !sinAprobar(r));

const limpio = (t: string | null | undefined) =>
  (t ?? "")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
    .replace(/[ \t]+/g, " ")
    .trim();

// Las adaptaciones, de más autonomía a más apoyo, sin nombrar etapas.
const APOYO: [string, string][] = [
  ["preventivo", "Con mucha autonomía"],
  ["dcl", "Con olvidos leves"],
  ["leve", "Con algo de apoyo"],
  ["moderada", "Con bastante apoyo"],
  ["avanzada", "Con apoyo continuo"],
];

const CATEGORIAS: Record<ResourceModulo, string> = {
  cognicion: "Ejercicios para la atención, la memoria y la organización, con situaciones de la vida diaria. Incluye los juegos en pantalla de «Un día en el pueblo».",
  gerontogimnasia: "Ejercicios físicos indicados por el equipo (equilibrio, fuerza, movilidad), con video, dosis y señales para parar. La dosis la define el equipo.",
  movimiento: "Juegos con el cuerpo que combinan moverse y pensar: pelota, ritmo, caminatas cortas.",
  musica: "Actividades con música, ritmo y canciones conocidas para estimular la memoria y el ánimo.",
  reminiscencia: "Recuerdos de la propia historia con fotos, objetos y conversaciones.",
  vida_diaria: "Tareas de todos los días (vestirse, alistar el baño, lavar los platos, doblar la ropa, las compras) en pasos cortos y con la menor ayuda posible.",
  sentidos: "Estimulación de los sentidos: olores, texturas, sonidos y sabores conocidos.",
  nutricion: "Fichas de alimentación saludable con recetas y consejos prácticos; respetan las indicaciones de salud de cada persona.",
  bienvenida: "Recursos para empezar: conocer la app y al equipo.",
};

// Sin puntos dobles al juntar frases, ni sugerencias vacías.
const prolijo = (t: string) => t.replace(/\.(,|\.(?!\.))/g, "$1").replace(/ Sugerencias en pantalla: \./g, "").replace(/, o (o)/g, ", u $1");

// Lo que se ve en cada momento, con los botones como se llaman hoy.
function pantalla(e: Escena, g: Guion): string {
  if (e.tipo === "antes") {
    // Un solo renglón sin nada que alcanzar es un consejo, no una lista.
    const lista = e.aMano || e.items.length > 1;
    const consejo = lista ? e.consejo : e.items[0];
    return [lista && e.items.length ? `Tené a mano: ${e.items.map((i) => i.texto).join(", ")}.` : "", `El teléfono: ${e.telefono}`, consejo ? `Consejo: ${consejo.texto}` : ""].filter(Boolean).join(" ");
  }
  if (e.tipo === "video") {
    return CLIPS[g.codigo] || g.codigo in SIN_VIDEO ? "«Ver el video»: el video completo, con sonido." : describirEscena(e, g, {});
  }
  if (e.tipo === "cierre") return "Cuentan si pudieron hacer la actividad: «Sí, la hicimos», «En parte» u «Hoy no».";
  return describirEscena(e, g, {}).replace("Las consignas del ejercicio, juntas:", "Los pasos:").replace("Se puede pausar o ir más despacio.", "Botones: «Pausa», «Más lento», «Voz» y «Prefiero contar yo, tocando la pantalla».");
}

const EN_CADA_PARTE = {
  antes: "todo en una sola pantalla",
  durante: "una sola cosa grande a la vez",
  despues: "todo en la última pantalla",
};

// La sesión, en sus tres partes. La bienvenida va pantalla por pantalla.
function sesion(g: Guion): string[] {
  const linea = (e: Escena) => `${prolijo(pantalla(e, g))}${e.si ? " (Solo si eligieron esa opción.)" : ""}`;
  if (g.codigo.startsWith("BIE")) return ["- **Cómo es, pantalla por pantalla:**", ...g.escenas.map((e, i) => `  ${i + 1}. ${linea(e)}`)];
  const partes = partesDe(g.escenas);
  const l = ["- **Cómo es la sesión guiada:**"];
  for (const p of PARTES) {
    const es = g.escenas.filter((e, i) => partes[i] === p && !(e.tipo === "mision" && e.veces <= 1));
    if (!es.length) continue;
    l.push(`  - **${NOMBRE_PARTE[p]}** (${EN_CADA_PARTE[p]}):`);
    es.forEach((e, i) => l.push(`    ${i + 1}. ${linea(e)}`));
  }
  return l;
}

function ficha(r: Recurso): string {
  const g = GUIONES[r.codigo];
  const l: string[] = [];
  l.push(`### ${r.codigo} · ${limpio(r.titulo)}`);
  const tipo = r.juego ? "Juego en pantalla (Un día en el pueblo)" : g ? "Sesión guiada paso a paso" : r.media_kind === "video" ? "Actividad con video" : "Actividad";
  l.push(`- **Categoría:** ${moduloLabel[r.modulo]} · **Formato:** ${tipo}${r.duracion ? ` · **Duración:** ${limpio(r.duracion)}` : ""}`);
  const frase = g?.frase ?? r.detalle;
  if (frase) l.push(`- **De qué se trata:** ${limpio(frase)}`);
  const ciencia = [r.ciencia?.gancho, r.ciencia?.evidencia, r.ciencia?.cierre].map(limpio).filter(Boolean);
  if (ciencia.length) l.push(`- **Por qué sirve:** ${ciencia.join(" ")}`);
  else if (r.sabias_que || r.por_que) l.push(`- **Por qué sirve:** ${limpio(r.sabias_que ?? r.por_que)}`);

  const aMano = g ? aTenerAMano(g).map((i) => i.texto) : [];
  if (aMano.length) l.push(`- **Para tener a mano:** ${aMano.join(", ")}.`);
  else if (!g && r.materiales) l.push(`- **Materiales:** ${limpio(r.materiales)}`);

  if (g) {
    l.push(...sesion(g));
    if (g.cuidado) l.push(`- **Cuidado antes de empezar:** ${limpio(g.cuidado)}`);
  } else if (r.pasos?.length) {
    l.push("- **Cómo se hace:**");
    r.pasos.forEach((p, i) => l.push(`  ${i + 1}. ${limpio(p)}`));
  }
  if (r.actividad) l.push(`- **La actividad, según la ficha:** ${limpio(r.actividad)}`);
  if (r.dosis) l.push(`- **Dosis propuesta (la indicación individual del equipo manda sobre esta):** ${limpio(r.dosis)}`);

  const ayuda = [...new Set([...(g?.ayuda ?? []), ...(r.ayuda ? [r.ayuda] : [])].map(limpio).filter(Boolean))];
  // La ayuda de la ficha suele ser la del guion, junta en un párrafo.
  if (ayuda.length > 1 && ayuda.slice(0, -1).join(" ") === ayuda[ayuda.length - 1]) ayuda.pop();
  if (ayuda.length) l.push(`- **Si necesita ayuda:** ${ayuda.join(" ")}`);
  const por = (g?.ayudaPorEtapa ?? r.adaptacion_por_etapa ?? {}) as Record<string, string>;
  const adapt = APOYO.filter(([k]) => por[k]).map(([k, label]) => `${label}: ${limpio(por[k])}`);
  if (adapt.length) l.push(`- **Cómo adaptarla (de más autonomía a más apoyo):** ${adapt.join(" · ")}`);
  if (r.precaucion) l.push(`- **Precaución:** ${limpio(r.precaucion)}`);
  if (r.ten_en_cuenta) l.push(`- **Tené en cuenta:** ${limpio(r.ten_en_cuenta)}`);
  if (r.para_cerrar) l.push(`- **Para cerrar:** ${limpio(r.para_cerrar)}`);
  if (r.juego) l.push("- **Niveles:** suave, medio o retador; el equipo sugiere uno según cómo le fue antes. Al terminar, el juego pregunta cómo le resultó.");
  return l.join("\n");
}

const porModulo = new Map<ResourceModulo, Recurso[]>();
for (const r of recursos) porModulo.set(r.modulo, [...(porModulo.get(r.modulo) ?? []), r]);
const orden: ResourceModulo[] = ["cognicion", "gerontogimnasia", "movimiento", "musica", "reminiscencia", "sentidos", "vida_diaria", "nutricion", "bienvenida"];

const md: string[] = [];
md.push(`# Base de conocimiento de Clara: las actividades de IntegraMente en Casa

Generada el ${new Date().toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" })} con \`scripts/clara/generar-base.ts\`, a partir de los guiones de la app y del contenido validado de cada recurso. No editar a mano: se regenera.

Total: ${recursos.length} actividades en ${porModulo.size} categorías.

## Cómo funcionan las actividades en la app

- Cada semana el equipo arma un plan con actividades por día y hora. Se ven en **Hoy** y en **Mi semana**.
- Al tocar una actividad se abre su pantalla: de qué se trata, un cuidado si hace falta, «Así va a ser» (las tres partes: Alistarse, Manos a la obra y Cómo nos fue) y el botón **Empezar**. «Para tener a mano» aparece ahí cuando la actividad es para otro día; la del día lo muestra adentro, en Alistarse.
- **Empezar** abre la **sesión guiada**, que casi siempre son **tres pantallas**:
  1. **Alistarse**: todo junto en una sola pantalla. Los cuidados, lo que hay que elegir (al elegir queda en una línea, con **Cambiar**), **Tené a mano**, dónde poner el teléfono y una frase para invitar a la persona. El botón dice, por ejemplo, **Llamá a Marta y empiecen**, con el nombre de la persona, o **Empezar**.
  2. **Manos a la obra**: una sola cosa grande a la vez, sea una pregunta, una lista o un paso. Debajo de una pregunta pueden estar **Si no responde** (qué hacer) y **Preguntar de otra forma**. Para avanzar, el botón dice **Otra pregunta**, **Lo que sigue** o **El que sigue**; el último dice **Terminamos**. No hace falta completar todo.
  3. **Cómo nos fue**: una sola pantalla para contar cómo salió. Ahí también se puede tocar **Guardar algo que contó en el álbum**; se guarda al terminar.
- En **Vida diaria**, si hay que recordarle los pasos o hacerlos juntos, los pasos salen de a uno. Con **Ver todos los pasos** se ven juntos, y con **Ver los pasos de a uno** se vuelve.
- En los **ejercicios con video**, Alistarse empieza con **Ver el video**: el video completo, **con sonido**, que se puede pausar y ver de nuevo. Debajo están los pasos y los cuidados. Al tocar **Empezar**, partes del video acompañan cada repetición, **sin sonido**: la app dice qué hacer y lleva la cuenta. Hay botones de **Pausa**, **Más lento** y **Voz**; con **Prefiero contar yo, tocando la pantalla** la cuenta la lleva la familia, y **Terminar acá** lleva al final. Algunos ejercicios muestran un dibujo en lugar del video.
- En todas las pantallas: arriba, la **X** para salir y **Escuchar**, que lee lo que se ve; abajo, la flecha para volver atrás y **Ayuda** (consejos de la actividad, cómo adaptarla y Clara).
- En los ejercicios físicos hay un botón **Parar** arriba: muestra las señales para detenerse y permite terminar por hoy.
- Para registrar, la última pantalla pregunta **¿Pudieron hacer la actividad?**. **Sí, la hicimos** guarda con ese toque; con **En parte** u **Hoy no** se puede contar por qué y se toca **Guardar y terminar**. En los ejercicios se pregunta también cómo se siente la persona. Un «Hoy no» no es un fracaso: queda registrado sin penalizar.
- Una actividad de otro día, o una ya registrada, se puede hacer **sin registrar**, para practicar.
- Algunas actividades dejan una **misión de la semana** (por ejemplo, repetirla tres veces). Al contar que la hicieron, la vez de ese día queda marcada sola; también se marca en la pantalla de la actividad.
- Las **actividades extra** («¿Con ganas de más?», al final de Hoy) son sugerencias según el perfil, fuera del plan: se hacen para practicar y no se registran.
- Los estados de una actividad son: **Hecha**, **En parte** y **No se hizo**.

## Cómo responde Clara dentro de una actividad

- La app le manda a Clara la actividad, la pantalla en la que está la persona, la ayuda validada y la adaptación para esa persona. Clara responde sobre eso, corto y concreto.
- Clara no cambia lo que indicó el equipo (dosis, repeticiones, nivel, otro ejercicio). Si lo piden, sugiere consultarlo con el equipo por WhatsApp.
- Clara no nombra etapas, diagnósticos ni puntajes.
- Ante dolor, mareo, falta de aire, caída, confusión repentina o malestar: parar. Si es urgente, 9-1-1.

## Seguridad en los ejercicios físicos

- **Antes de empezar:** ${antesDeEmpezar}
- **Cuándo parar:** ${cuandoParar}

## Las categorías
`);
for (const m of orden) if (porModulo.has(m)) md.push(`- **${moduloLabel[m]}** (${porModulo.get(m)!.length}): ${CATEGORIAS[m]}`);
for (const m of orden) {
  const rs = porModulo.get(m);
  if (!rs) continue;
  md.push(`\n## ${moduloLabel[m]}\n`);
  for (const r of rs) md.push(ficha(r) + "\n");
}

writeFileSync(salida, md.join("\n").replace(/\n{3,}/g, "\n\n"));
console.log(`Listo: ${recursos.length} actividades → ${salida}`);
