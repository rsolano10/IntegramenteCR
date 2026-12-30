import { test } from "node:test";
import assert from "node:assert/strict";
import { GUIONES, LISTA_GUIONES, textosDeVoz, ayudaDeEtapa, escenasVisibles, guionDe, opcionDe, opcionesSegun, palabras, plantilla, puedeSeguir, textoPrincipal, LIBRE, agruparEscenas } from "./index.ts";
import { NOMBRES_ICONOS } from "./iconos.ts";
import { COLORES, cambioAlAzar, girar, giroAlAzar, mesaDespues, secuenciaAlAzar, siguienteMano } from "./ger.ts";
import type { Escena, Guion } from "./tipos.ts";

const guiones = Object.entries(GUIONES);

// Todos los textos visibles de un guion, para revisarlos juntos.
function textos(g: Guion): string[] {
  const out = [g.frase, g.cuidado ?? "", ...g.etiquetas, ...g.ayuda, ...Object.values(g.ayudaPorEtapa ?? {})];
  for (const e of g.escenas) {
    for (const v of Object.values(e)) if (typeof v === "string") out.push(v);
    if ("otras" in e && e.otras) out.push(...e.otras);
    if ("recordatorios" in e) out.push(...e.recordatorios);
    if ("items" in e) out.push(...(Array.isArray(e.items) ? e.items : Object.values(e.items).flat()).map((i) => i.texto));
    if ("opciones" in e) out.push(...e.opciones.map((o) => o.texto));
    if ("sugerencias" in e) out.push(...(Array.isArray(e.sugerencias) ? e.sugerencias : Object.values(e.sugerencias).flat()).map((o) => o.texto));
  }
  return out.filter(Boolean);
}

function iconos(g: Guion): string[] {
  const out: string[] = [g.icono];
  for (const e of g.escenas) {
    if ("icono" in e && e.icono) out.push(e.icono);
    if ("items" in e) out.push(...(Array.isArray(e.items) ? e.items : Object.values(e.items).flat()).map((i) => i.icono));
    if ("opciones" in e) out.push(...e.opciones.map((o) => o.icono));
    if ("sugerencias" in e) out.push(...(Array.isArray(e.sugerencias) ? e.sugerencias : Object.values(e.sugerencias).flat()).map((o) => o.icono));
    if (e.tipo === "reto") out.push(...(e.categorias ?? []).map((c) => c.icono));
    if (e.tipo === "objetos") out.push(...e.objetos.map((o) => o.icono));
  }
  return out;
}

const claveDe = (e: Escena) => (e.tipo === "elegir" || e.tipo === "lista" || e.tipo === "ordenar" || e.tipo === "mision" ? e.clave : null);

test("sesiones: cada guion está registrado con su código", () => {
  for (const [codigo, g] of guiones) {
    assert.equal(g.codigo, codigo);
    assert.equal(guionDe(codigo), g);
  }
  assert.equal(Object.keys(GUIONES).length, LISTA_GUIONES.length, "códigos repetidos en la lista");
  assert.equal(guionDe("NO-EXISTE"), null);
  assert.equal(guionDe(null), null);
});

test("sesiones: empiezan y terminan bien", () => {
  for (const [codigo, g] of guiones) {
    assert.equal(g.escenas.at(-1)?.tipo, "cierre", `${codigo} termina en cierre`);
    // «Cuándo parar» en la primera pantalla (junto con los cuidados propios
    // del ejercicio y qué tener a mano).
    if (g.ejercicio) {
      const primera = agruparEscenas(escenasVisibles(g, {}, { dobleTarea: false }))[0];
      const tipos = primera.tipo === "grupo" ? primera.partes.map((p) => p.tipo) : [primera.tipo];
      assert.ok(tipos.includes("seguridad"), `${codigo}: un ejercicio empieza por «Cuándo parar»`);
    }
    assert.ok(g.escenas.length >= 2 && g.escenas.length <= 12, `${codigo}: entre 2 y 12 escenas`);
  }
});

test("sesiones: presupuesto de palabras (una idea por pantalla)", () => {
  for (const [codigo, g] of guiones) {
    assert.ok(palabras(g.frase) <= 16, `${codigo}: frase de portada`);
    for (const e of g.escenas) {
      const t = textoPrincipal(e);
      const tope = e.tipo === "leer" ? 55 : 16;
      assert.ok(palabras(t) <= tope, `${codigo} ${e.tipo}: «${t}» tiene ${palabras(t)} palabras`);
      if ("titulo" in e) assert.ok(palabras(e.titulo) <= 7, `${codigo}: título «${e.titulo}»`);
      if ("nota" in e && e.nota) assert.ok(palabras(e.nota) <= 22, `${codigo}: nota «${e.nota}»`);
      if ("opciones" in e) for (const o of e.opciones) assert.ok(palabras(o.texto) <= 6, `${codigo}: opción «${o.texto}»`);
      if (e.tipo === "cuidados" || e.tipo === "preparar") for (const i of e.items) assert.ok(palabras(i.texto) <= 18, `${codigo}: «${i.texto}»`);
    }
  }
});

test("sesiones: voseo, sin usted ni tú", () => {
  for (const [codigo, g] of guiones)
    for (const t of textos(g)) {
      assert.doesNotMatch(t, /\busted(es)?\b|\btú\b|\btienes\b|\bpuedes\b/i, `${codigo}: «${t}»`);
      assert.doesNotMatch(t, /\s—\s/, `${codigo}: sin rayas «${t}»`);
    }
});

test("sesiones: los dibujos existen", () => {
  for (const [codigo, g] of guiones) for (const i of iconos(g)) assert.ok((NOMBRES_ICONOS as readonly string[]).includes(i), `${codigo}: dibujo «${i}»`);
});

test("sesiones: cada referencia apunta a una respuesta anterior", () => {
  for (const [codigo, g] of guiones) {
    const vistas = new Set<string>();
    const claves: string[] = [];
    for (const e of g.escenas) {
      const refs: string[] = [];
      if (e.si) refs.push(e.si.clave);
      if ((e.tipo === "lista" || e.tipo === "ordenar") && e.segun) refs.push(e.segun);
      if (e.tipo === "ordenar" && e.desde) refs.push(e.desde);
      if (e.tipo === "repaso") refs.push(...e.partes.map((p) => p.clave));
      for (const t of Object.values(e)) if (typeof t === "string") for (const m of t.matchAll(/\{(\w+)\}/g)) refs.push(m[1]);
      for (const r of refs) assert.ok(vistas.has(r), `${codigo} ${e.tipo}: «${r}» no se respondió antes`);
      const c = claveDe(e);
      if (c) {
        vistas.add(c);
        claves.push(c);
      }
    }
    assert.equal(new Set(claves).size, claves.length, `${codigo}: claves repetidas`);
  }
});

test("sesiones: las sugerencias cubren cada opción elegida", () => {
  for (const [codigo, g] of guiones)
    for (const e of g.escenas) {
      if (e.tipo !== "lista" && e.tipo !== "ordenar") continue;
      const x = e.tipo === "lista" ? e.sugerencias : e.items;
      if (Array.isArray(x)) continue;
      const elegir = g.escenas.find((s) => s.tipo === "elegir" && s.clave === e.segun);
      assert.ok(elegir && elegir.tipo === "elegir", `${codigo}: «segun» apunta a un elegir`);
      for (const o of elegir.opciones) assert.ok(x[o.id]?.length, `${codigo}: faltan sugerencias para «${o.id}»`);
      if (elegir.libre) assert.ok(x.otra?.length, `${codigo}: faltan sugerencias para «otra»`);
      for (const lista of Object.values(x)) assert.equal(new Set(lista.map((o) => o.id)).size, lista.length, `${codigo}: ids repetidos`);
    }
});

test("sesiones: plantillas y respuestas de COG-005", () => {
  const g = GUIONES["COG-005"];
  const decir = g.escenas.find((e) => e.tipo === "decir")!;
  assert.equal(decir.tipo, "decir");
  if (decir.tipo !== "decir") return;
  assert.equal(plantilla(decir.frase, g, { salida: "parque" }), "Pensemos que vamos a ir al parque. ¿Qué prepararíamos antes de salir?");
  assert.equal(plantilla(decir.frase, g, { salida: "otra", salida_texto: "ver el partido" }), "Pensemos que vamos a ver el partido. ¿Qué prepararíamos antes de salir?");
  // Sin respuesta (vista previa): la primera opción, nunca la llave suelta.
  assert.doesNotMatch(plantilla(decir.frase, g, {}), /\{/);

  const elegir = g.escenas.find((e) => e.tipo === "elegir")!;
  assert.equal(puedeSeguir(elegir, {}), false);
  assert.equal(puedeSeguir(elegir, { salida: "otra" }), false);
  assert.equal(puedeSeguir(elegir, { salida: "otra", salida_texto: "  " }), false);
  assert.equal(puedeSeguir(elegir, { salida: "otra", salida_texto: "la playa" }), true);

  const lista = g.escenas.find((e) => e.tipo === "lista")!;
  if (lista.tipo !== "lista") return;
  assert.ok(opcionesSegun(lista.sugerencias, lista.segun, { salida: "cita" }).some((o) => o.id === "cedula"));
  assert.ok(opcionesSegun(lista.sugerencias, lista.segun, { salida: "otra" }).length > 0);
  assert.equal(puedeSeguir(lista, { llevar: [] }), false);
  assert.equal(puedeSeguir(lista, { llevar: [`${LIBRE}Un paraguas`] }), true);
  assert.equal(opcionDe(g, "llevar", `${LIBRE}Un paraguas`, {})?.texto, "Un paraguas");
  assert.equal(opcionDe(g, "llevar", "cedula", {})?.texto, "La cédula");
});

test("sesiones: escenas condicionadas", () => {
  const g: Guion = {
    codigo: "X",
    revisado: false,
    frase: "x",
    icono: "estrella",
    etiquetas: [],
    ayuda: [],
    escenas: [
      { tipo: "elegir", clave: "a", titulo: "A", opciones: [{ id: "si", texto: "Sí", icono: "bien" }, { id: "no", texto: "No", icono: "molestia" }] },
      { tipo: "consigna", titulo: "Solo si", texto: "Solo si", si: { clave: "a", es: ["si"] } },
      { tipo: "cierre", texto: "Fin" },
    ],
  };
  assert.equal(escenasVisibles(g, {}).length, 2);
  assert.equal(escenasVisibles(g, { a: "no" }).length, 2);
  assert.equal(escenasVisibles(g, { a: "si" }).length, 3);
});

test("sesiones: ayuda por etapa", () => {
  const g = GUIONES["COG-005"];
  assert.deepEqual(
    ayudaDeEtapa(g, ["moderada"]).map((a) => a.etapa),
    ["moderada"],
  );
  // La clínica (sin etapa) ve todas, en orden.
  assert.deepEqual(
    ayudaDeEtapa(g, []).map((a) => a.etapa),
    ["preventivo", "dcl", "leve", "moderada"],
  );
  assert.deepEqual(ayudaDeEtapa(GUIONES["GER-003"], ["leve"]), []);
});

test("sesiones: lo que se lee en voz alta está completo", () => {
  for (const g of LISTA_GUIONES)
    for (const t of textosDeVoz(g)) {
      assert.doesNotMatch(t, /[{}]/, `${g.codigo}: «${t}»`);
      assert.ok(t.length <= 900, `${g.codigo}: texto demasiado largo para la voz`);
    }
});

// ─── Gerontogimnasia 11 a 30 ───

const fijo = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

test("ger: secuencias de colores sin repetir seguido", () => {
  for (let k = 0; k < 50; k++) {
    const s = secuenciaAlAzar(["rojo", "verde"], 6);
    assert.equal(s.length, 6);
    for (let i = 1; i < s.length; i++) assert.notEqual(s[i], s[i - 1]);
  }
  assert.deepEqual(secuenciaAlAzar(["rojo", "verde", "azul"], 3, fijo(0, 0, 0.99)), ["rojo", "verde", "azul"]);
});

test("ger: los giros cambian qué marca queda al frente", () => {
  // 0 frente, 1 derecha, 2 atrás, 3 izquierda.
  assert.equal(girar(0, "derecha"), 1);
  assert.equal(girar(0, "izquierda"), 3);
  assert.equal(girar(0, "media"), 2);
  assert.equal(girar(girar(0, "derecha"), "derecha"), 2);
  assert.equal(girar(girar(0, "izquierda"), "derecha"), 0);
  for (let k = 0; k < 30; k++) assert.notEqual(giroAlAzar("media"), "media");
});

test("ger: el cambio de objetos se puede adivinar", () => {
  const mesa = ["cuchara", "peine", "llaves"];
  const falta = cambioAlAzar(mesa, false, fijo(0.5));
  assert.deepEqual(falta, { tipo: "falta", objeto: "peine" });
  assert.deepEqual(mesaDespues(mesa, falta), ["cuchara", "llaves"]);
  for (let k = 0; k < 30; k++) {
    const c = cambioAlAzar(mesa, true);
    assert.equal(c.tipo, "cambio");
    if (c.tipo !== "cambio") continue;
    assert.notEqual(c.a, c.b, "intercambia dos distintos");
    const d = mesaDespues(mesa, c);
    assert.equal(d.length, 3);
    assert.notDeepEqual(d, mesa);
  }
});

test("ger: las manos se alternan", () => {
  assert.equal(siguienteMano("alternar", null), "derecha");
  assert.equal(siguienteMano("alternar", "derecha"), "izquierda");
  assert.equal(siguienteMano("azar", null, () => 0.9), "izquierda");
});

test("ger: escenas nuevas bien armadas", () => {
  for (const g of LISTA_GUIONES)
    for (const e of g.escenas) {
      if (e.tipo === "reto") assert.ok((e.categorias?.length ?? 0) > 0 || (e.secuencia?.length ?? 0) > 0, `${g.codigo}: reto vacío`);
      if (e.tipo === "colores") {
        for (const c of e.colores) assert.ok(c in COLORES, `${g.codigo}: color ${c}`);
        assert.ok(e.largo <= e.colores.length * 3 && e.largo >= 2);
        for (const f of e.fijas ?? []) for (const c of f.colores) assert.ok(e.colores.includes(c), `${g.codigo}: color fijo fuera de la lista`);
      }
      if (e.tipo === "orientacion") assert.equal(e.colores.length, e.sentado ? 3 : 4, `${g.codigo}: marcas`);
      if (e.tipo === "objetos") assert.ok(e.objetos.length >= e.cuantos && e.cuantos >= 2);
      if (e.tipo === "reaccion") assert.ok(e.min <= e.max && e.series >= 1);
      if (e.tipo === "repeticiones" && e.series) assert.ok(e.series >= 1 && e.series <= 4);
    }
  // Los 20 recursos nuevos tienen sesión propia.
  for (let n = 11; n <= 30; n++) assert.ok(guionDe(`GER-0${n}`), `GER-0${n}`);
  for (let n = 36; n <= 55; n++) assert.ok(guionDe(`GER-0${n}`), `GER-0${n}`);
});

// ─── Experiencia: cuidados y desafíos ───
import { cuidadoAplica } from "./cuidados.ts";

test("cuidados: solo los que le aplican; sin perfil, todos", () => {
  const warfarina = "Si toma warfarina, coordiná con su equipo cuánta hoja come.";
  const tragar = "Si le cuesta tragar, seguí la textura que le indicaron.";
  const general = "Lavá bien la fruta antes de cortarla.";
  const pescado = "Con alergia al pescado, no lo ofrezcás.";
  assert.equal(cuidadoAplica(warfarina, null), true, "sin perfil se muestra");
  assert.equal(cuidadoAplica(warfarina, {}), false);
  assert.equal(cuidadoAplica(warfarina, { anticoagulantes: true }), true);
  assert.equal(cuidadoAplica(tragar, { disfagia: true }), true);
  assert.equal(cuidadoAplica(tragar, { diabetes: true }), false);
  assert.equal(cuidadoAplica(general, {}), true, "lo general siempre");
  assert.equal(cuidadoAplica(pescado, { alergias: { huevo: true } }), false);
  assert.equal(cuidadoAplica(pescado, { alergias: { pescado: true } }), true);
  assert.equal(cuidadoAplica("Con alergia, evitalo.", { alergias: { leche: true } }), true);
  assert.equal(cuidadoAplica("Con gota, enfermedad renal o disfagia, adaptá.", { renal: true }), true);
});

test("cuidados: sin ninguno que aplique, la escena no se ve", () => {
  const g = GUIONES["PRE-005"];
  const con = escenasVisibles(g, {}, { nutricion: { anticoagulantes: true } });
  const sin = escenasVisibles(g, {}, { nutricion: { diabetes: true } });
  assert.ok(con.some((e) => e.tipo === "cuidados"));
  assert.ok(!sin.some((e) => e.tipo === "cuidados"));
  assert.ok(escenasVisibles(g, {}, { nutricion: null }).some((e) => e.tipo === "cuidados"));
  assert.equal(g.escenas[0].tipo, "cuidados", "los cuidados van primero");
});

test("desafíos: solo con la doble tarea activada y si no dijeron «Ahora no»", () => {
  const g = GUIONES["GER-012"];
  const desafios = (o: { dobleTarea?: boolean }, r = {}) => escenasVisibles(g, r, o).filter((e) => e.tipo === "reto" || e.doble).length;
  assert.equal(desafios({ dobleTarea: false }), 0);
  assert.equal(desafios({ dobleTarea: true }), 2);
  assert.equal(desafios({ dobleTarea: true }, { _reto: "no" }), 0);
});

test("gerontogimnasia: consignas juntas, guía en el trabajo y sin «¿Cómo se siente?» aparte", () => {
  for (const g of LISTA_GUIONES.filter((x) => x.codigo.startsWith("GER-") && x.ejercicio)) {
    assert.ok(!g.escenas.some((e) => e.tipo === "sentir"), `${g.codigo}: sentir va en el cierre`);
    assert.ok(!g.escenas.some((e) => e.tipo === "consigna"), `${g.codigo}: consignas en «Así se hace»`);
    const trabajo = g.escenas.find((e) => e.tipo === "repeticiones" || e.tipo === "tiempo");
    if (trabajo && (trabajo.tipo === "repeticiones" || trabajo.tipo === "tiempo")) assert.ok(trabajo.guia?.length, `${g.codigo}: guía a la vista`);
  }
});

// ─── Menos pantallas: agruparEscenas ───
test("las pantallas previas seguidas van juntas, sin perder ninguna", async () => {
  const { agruparEscenas, escenasVisibles, LISTA_GUIONES } = await import("./index");
  for (const g of LISTA_GUIONES) {
    const es = escenasVisibles(g, {}, { dobleTarea: false });
    const ag = agruparEscenas(es);
    const planas = ag.flatMap((e) => (e.tipo === "grupo" ? e.partes : [e]));
    assert.deepEqual(planas, es, `${g.codigo}: se perdió o se movió una pantalla`);
    assert.ok(ag.length <= es.length);
    assert.equal(ag[ag.length - 1].tipo, "cierre", `${g.codigo}: el cierre sigue al final`);
    for (const e of ag) if (e.tipo === "grupo") assert.ok(e.partes.length >= 2 && e.partes.every((p) => p.tipo !== "cierre"));
  }
});

test("una actividad física queda en 5 pantallas", async () => {
  const { agruparEscenas, escenasVisibles, GUIONES } = await import("./index");
  const ag = agruparEscenas(escenasVisibles(GUIONES["GER-009"], {}, { dobleTarea: false }));
  assert.deepEqual(
    ag.map((e) => (e.tipo === "grupo" ? e.partes.map((p) => p.tipo).join("+") : e.tipo)),
    ["cuidados+antes+seguridad", "video+pasos", "manosLibres", "descanso", "cierre"],
  );
});
