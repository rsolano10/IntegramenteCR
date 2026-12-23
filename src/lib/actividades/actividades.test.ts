import { test } from "node:test";
import assert from "node:assert/strict";
import { crearAzar } from "./azar.ts";
import { NIVELES, resolverConfig, type ExtrasInteractiva } from "./contrato.ts";
import { ACTIVIDADES, prepararSesion } from "./registro.ts";
import { esGrupoValido, generarClasificar, clasificarObjetos } from "./clasificarObjetos.ts";
import { alcanzable, colones, combinacion, generarPago, generarVuelto, pagoExacto, revisarPago } from "./pagoExacto.ts";
import { esSiguienteValida, generarPasos, generarSecuencia, ordenarSecuencia, siguienteCorrecta } from "./ordenar.ts";
import { formarPalabra, generarPalabra, palabraFormada, prefijoCorrecto } from "./formarPalabra.ts";
import { continuar, estadoParejas, generarParejas, parejas, parejasCompletas, voltear } from "./parejas.ts";
import { generarPosiciones, revisarPosiciones } from "./recordarPosiciones.ts";
import { generarIguales, indicesObjetivo, revisarIguales } from "./encontrarIguales.ts";
import { contarPorTipo, generarContar, revisarConteo } from "./contarPorTipo.ts";
import { generarPregunta, momentoCR, orientacionHoy, parteDelDia } from "./orientacionHoy.ts";
import { esInteractivo } from "../clasificarNumeros.ts";
import { generarIntruso } from "./intruso.ts";
import { CONJUNTOS } from "./bancos/intrusos.ts";
import { LUGARES, OBJETOS, generarCorredor, lugarEsPiso, revisarCorredor } from "./queCambio.ts";
import { PINTURAS, celda, contraste, generarRueda, objetivo, revisarRueda } from "./pintarRueda.ts";
import { DICHOS } from "./bancos/dichos.ts";
import { generarDicho, dichos } from "./dichos.ts";
import { PRODUCTOS } from "./bancos/mandado.ts";
import { mandado, revisarBolsa } from "./mandado.ts";
import { TEXTOS } from "./bancos/comprension.ts";
import { comprension } from "./comprension.ts";
import { CONSIGNAS, agregarPalabras, normalizar, pizarra } from "./pizarra.ts";
import { corral, porton } from "./corral.ts";
import { DIAS } from "./bancos/agenda.ts";
import { HORAS, agenda, franjaFija, resolverAgenda, revisarAgenda, type EjercicioAgenda } from "./agenda.ts";
import { CASAS, COLUMNAS, FILAS, REFERENCIAS, descripcionCasa, generarSena, recorrer } from "./senas.ts";

const ex = (tipo: string, extra: Partial<ExtrasInteractiva> = {}): ExtrasInteractiva => ({ modo: "interactiva", tipo, ...extra });
// Martes 10 de noviembre de 2026, 9 a. m. en Costa Rica (15:00 UTC).
const AHORA = new Date("2026-11-10T15:00:00Z");

// ─── Transversal ───

test("cada tipo del registro está completo y su configuración por defecto valida en los tres niveles", () => {
  const tipos = new Set<string>();
  for (const def of ACTIVIDADES) {
    assert.ok(def.tipo && def.nombre && def.area && def.funcion && def.version >= 1, def.tipo);
    assert.ok(!tipos.has(def.tipo), `tipo repetido: ${def.tipo}`);
    tipos.add(def.tipo);
    for (const campo of def.campos) for (const n of NIVELES) assert.ok(campo.clave in def.porNivel[n], `${def.tipo}: ${campo.clave} sin valor en ${n}`);
    for (const nivel of NIVELES) {
      const config = def.porNivel[nivel];
      assert.deepEqual(def.validar(config), [], `${def.tipo} ${nivel}`);
      const s = prepararSesion(ex(def.tipo, { nivel }), 1, AHORA);
      assert.ok(s.ok, `${def.tipo} ${nivel}`);
      if (s.ok) assert.ok(s.ejercicios.length >= 1);
      assert.ok(def.consigna(config).length > 10);
    }
  }
  assert.equal(ACTIVIDADES.length, 21);
});

test("misma semilla, mismos ejercicios; otra semilla, otros", () => {
  for (const def of ACTIVIDADES) {
    if (def.tipo === "orientacion-hoy") continue; // depende del momento, no del azar
    const a = prepararSesion(ex(def.tipo, { nivel: "medio" }), 42, AHORA);
    const b = prepararSesion(ex(def.tipo, { nivel: "medio" }), 42, AHORA);
    const c = prepararSesion(ex(def.tipo, { nivel: "medio" }), 7, AHORA);
    assert.ok(a.ok && b.ok && c.ok);
    assert.deepEqual(a.ejercicios, b.ejercicios, def.tipo);
    assert.notDeepEqual(a.ejercicios, c.ejercicios, def.tipo);
  }
});

test("config.semilla fija la sesión aunque cambie la semilla de afuera", () => {
  const a = prepararSesion(ex("parejas", { config: { semilla: 5 } }), 1);
  const b = prepararSesion(ex("parejas", { config: { semilla: 5 } }), 2);
  assert.ok(a.ok && b.ok);
  assert.deepEqual(a.ejercicios, b.ejercicios);
});

test("cantidad de ejercicios: 5 por defecto, entre 3 y 10", () => {
  const n = (e?: number) => {
    const s = prepararSesion(ex("parejas", { ejercicios: e }), 1);
    return s.ok ? s.ejercicios.length : -1;
  };
  assert.equal(n(), 5);
  assert.equal(n(1), 3);
  assert.equal(n(50), 10);
  assert.equal(n(7), 7);
});

test("tipo inexistente o configuración inválida: errores, nunca excepción", () => {
  assert.equal(prepararSesion(ex("no-existe"), 1).ok, false);
  const s = prepararSesion(ex("parejas", { config: { pares: 40 } }), 1);
  assert.equal(s.ok, false);
  if (!s.ok) assert.match(s.errores[0], /entre 3 y 8/);
  assert.equal(prepararSesion(ex("pago-exacto", { config: { denominaciones: [] } }), 1).ok, false);
});

test("la clínica pisa campo por campo; las claves desconocidas se ignoran", () => {
  const c = resolverConfig(parejas, ex("parejas", { nivel: "retador", config: { pares: 4, inventado: 1 } }));
  assert.equal(c.pares, 4);
  assert.equal(c.numerarReverso, false);
  assert.ok(!("inventado" in c));
});

test("las actividades nuevas se marcan como interactivas", () => {
  assert.ok(esInteractivo(ex("parejas")));
  assert.ok(esInteractivo({ modo: "clasificar" }));
  assert.ok(!esInteractivo({ modo: "tabla" }));
});

// ─── Cada cosa en su lugar ───

test("clasificar: respeta grupos y cantidad, al menos uno por grupo, ejemplos aparte", () => {
  for (let s = 1; s < 40; s++) {
    const c = { ...clasificarObjetos.porNivel.retador, paquete: ["cocina", "casa", "reciclaje", "categorias"][s % 4] };
    const ej = generarClasificar(c, crearAzar(s));
    assert.equal(ej.grupos.length, 4);
    assert.equal(ej.elementos.length, 12);
    for (const g of ej.grupos) assert.ok(ej.elementos.some((e) => esGrupoValido(e, g.id)));
    assert.ok(ej.elementos.every((e) => e.validos.length > 0));
    assert.equal(new Set(ej.elementos.map((e) => e.texto)).size, 12);
  }
  const suave = generarClasificar(clasificarObjetos.porNivel.suave, crearAzar(3));
  assert.equal(suave.ejemplos.length, 2);
  assert.ok(suave.ejemplos.every((x) => !suave.elementos.some((e) => e.texto === x.texto)));
});

test("clasificar: un elemento puede tener más de un grupo válido", () => {
  assert.ok(esGrupoValido({ validos: ["refri", "alacena"] }, "alacena"));
  assert.ok(clasificarObjetos.validar({ paquete: "cocina", grupos: 2, elementosPorEjercicio: 12, mostrarAyuda: true }).length > 0);
});

// ─── Pagar justo ───

test("pago: el monto siempre es alcanzable, múltiplo y en rango", () => {
  for (const nivel of NIVELES)
    for (let s = 1; s < 40; s++) {
      const c = pagoExacto.porNivel[nivel];
      const ej = generarPago(c, crearAzar(s));
      assert.ok(ej.monto >= c.montoMin && ej.monto <= c.montoMax);
      assert.equal(ej.monto % c.multiploDe, 0);
      const comb = combinacion(ej.monto, ej.denominaciones);
      assert.ok(comb && comb.reduce((a, b) => a + b, 0) === ej.monto);
    }
});

test("pago: cualquier combinación que sume vale; la dirección del error", () => {
  assert.equal(revisarPago(1350, [500, 500, 100, 100, 100, 50]), "justo");
  assert.equal(revisarPago(1350, [1000, 100, 100, 100, 50]), "justo");
  assert.equal(revisarPago(1350, [1000]), "falta");
  assert.equal(revisarPago(1350, [2000]), "sobra");
  assert.equal(alcanzable(150, [100, 500]), false);
  assert.equal(colones(1350), "₡1 350");
  assert.equal(colones(500), "₡500");
  assert.ok(pagoExacto.validar({ montoMin: 150, montoMax: 150, denominaciones: [100], multiploDe: 50, mostrarSuma: true }).length > 0);
});

// ─── Ordenar ───

test("paso a paso: subconjunto en orden, intercambiables aceptados", () => {
  const [ej] = generarPasos({ rutinas: ["cafe"], pasos: 7 }, 1, crearAzar(2));
  assert.equal(ej.tarjetas.length, 7);
  const porOrden = (o: number) => ej.tarjetas.find((t) => t.orden === o)!.id;
  // «Poner a hervir el agua» y «Poner la bolsita» (0 y 1) en cualquier orden.
  assert.ok(esSiguienteValida(ej, [], porOrden(0)));
  assert.ok(esSiguienteValida(ej, [], porOrden(1)));
  assert.ok(!esSiguienteValida(ej, [], porOrden(2)));
  assert.ok(esSiguienteValida(ej, [porOrden(1)], porOrden(0)));
  assert.equal(siguienteCorrecta(ej, [porOrden(0)]), porOrden(1));
  for (let s = 1; s < 30; s++) {
    const [e3] = generarPasos({ rutinas: [], pasos: 3 }, 1, crearAzar(s));
    assert.equal(e3.tarjetas.length, 3);
    assert.notDeepEqual(
      e3.tarjetas.map((t) => t.orden),
      [0, 1, 2],
    );
  }
});

test("en orden: números distintos, en rango y desordenados; palabras en orden alfabético", () => {
  for (let s = 1; s < 30; s++) {
    const ej = generarSecuencia(ordenarSecuencia.porNivel.retador, crearAzar(s));
    const vals = ej.tarjetas.map((t) => Number(t.texto));
    assert.equal(new Set(vals).size, 9);
    assert.ok(vals.every((v) => v >= 1 && v <= 1000));
    const ordenados = [...ej.tarjetas].sort((a, b) => a.orden - b.orden).map((t) => Number(t.texto));
    assert.deepEqual(ordenados, [...ordenados].sort((a, b) => a - b));
  }
  const pal = generarSecuencia({ ...ordenarSecuencia.porNivel.medio, contenido: "palabras", cantidad: 5, palabras: ["Rosa", "ana", "Bernardo", "Zoila", "mario"] }, crearAzar(1));
  assert.deepEqual(
    [...pal.tarjetas].sort((a, b) => a.orden - b.orden).map((t) => t.texto),
    ["ana", "Bernardo", "mario", "Rosa", "Zoila"],
  );
  const desc = generarSecuencia({ ...ordenarSecuencia.porNivel.suave, sentido: "descendente" }, crearAzar(1));
  const d = [...desc.tarjetas].sort((a, b) => a.orden - b.orden).map((t) => Number(t.texto));
  assert.deepEqual(d, [...d].sort((a, b) => b - a));
  const misma = generarSecuencia({ ...ordenarSecuencia.porNivel.medio, contenido: "palabras", cantidad: 5, mismaInicial: true }, crearAzar(4));
  assert.equal(new Set(misma.tarjetas.map((t) => t.texto[0].toUpperCase())).size, 1);
});

// ─── Armá la palabra ───

test("palabra: largo en rango, primera letra puesta en suave, tildes y ñ como una letra", () => {
  const s = prepararSesion(ex("formar-palabra", { nivel: "suave", ejercicios: 10 }), 3);
  assert.ok(s.ok);
  for (const ej of s.ejercicios as ReturnType<typeof generarPalabra>[]) {
    assert.ok(ej.objetivo.length >= 3 && ej.objetivo.length <= 4);
    assert.equal(ej.fijas, 1);
    assert.equal(ej.fichas[0].letra, ej.objetivo[0]);
    assert.ok(ej.pista);
  }
  const pina = generarPalabra("piña", null, formarPalabra.porNivel.medio, crearAzar(1), []);
  assert.deepEqual(pina.objetivo, ["p", "i", "ñ", "a"]);
  assert.ok(palabraFormada(pina, ["P", "I", "Ñ", "A"]));
  assert.equal(prefijoCorrecto(pina.objetivo, ["p", "i", "a"]), 2);
});

test("palabra: acepta otra palabra del banco con las mismas letras y usa la lista propia", () => {
  const ej = generarPalabra("amor", null, formarPalabra.porNivel.medio, crearAzar(1), ["roma", "ramo", "mesa"]);
  assert.ok(palabraFormada(ej, ["r", "a", "m", "o"]));
  assert.ok(!palabraFormada(ej, ["m", "a", "r", "o"]));
  const s = prepararSesion(ex("formar-palabra", { config: { palabras: ["Lucía", "Tito"] } }), 1);
  assert.ok(s.ok);
  if (s.ok) assert.ok((s.ejercicios as { objetivo: string[] }[]).every((e) => ["Lucía", "Tito"].includes(e.objetivo.join(""))));
  assert.ok(formarPalabra.validar({ ...formarPalabra.porNivel.suave, palabras: ["dos palabras"] }).length > 0);
});

// ─── Parejas ───

test("parejas: cada pareja tiene dos cartas; no se voltean solas", () => {
  const ej = generarParejas(parejas.porNivel.retador, crearAzar(9));
  assert.equal(ej.cartas.length, 16);
  for (let k = 0; k < 8; k++) assert.equal(ej.cartas.filter((c) => c.pareja === k).length, 2);
  const a = ej.cartas[0];
  const par = ej.cartas.find((c) => c.id !== a.id && c.pareja === a.pareja)!;
  const otra = ej.cartas.find((c) => c.pareja !== a.pareja)!;
  let e = estadoParejas();
  e = voltear(ej, e, a.id).estado;
  const r = voltear(ej, e, otra.id);
  assert.equal(r.resultado, "distintas");
  assert.equal(r.estado.esperando, true);
  // Mientras esperan «Continuar», no se puede voltear otra.
  assert.equal(voltear(ej, r.estado, par.id).resultado, "nada");
  e = continuar(r.estado);
  assert.deepEqual(e.volteadas, []);
  e = voltear(ej, voltear(ej, e, a.id).estado, par.id).estado;
  assert.deepEqual(e.encontradas.sort(), [a.id, par.id].sort());
  assert.ok(!parejasCompletas(ej, e));
  const ip = generarParejas({ ...parejas.porNivel.suave, contenido: "icono-palabra" }, crearAzar(1));
  for (let k = 0; k < 3; k++) assert.deepEqual(ip.cartas.filter((c) => c.pareja === k).map((c) => c.cara.tipo).sort(), ["icono", "palabra"]);
});

// ─── Ventanas encendidas ───

test("ventanas: encendidas distintas dentro de la grilla; reintento conserva aciertos", () => {
  for (let s = 1; s < 30; s++) {
    const ej = generarPosiciones({ filas: 4, columnas: 4, encendidas: 6, permitirVerDeNuevo: false }, crearAzar(s));
    assert.equal(new Set(ej.encendidas).size, 6);
    assert.ok(ej.encendidas.every((i) => i >= 0 && i < 16));
  }
  const ej = { filas: 2, columnas: 3, encendidas: [1, 4] };
  assert.ok(revisarPosiciones(ej, [4, 1]).correcto);
  const r = revisarPosiciones(ej, [1, 2]);
  assert.deepEqual(r, { correcto: false, aciertos: [1], sobran: [2], faltan: 1 });
});

// ─── Buscá los iguales ───

test("iguales: cantidad exacta de objetivos; parecido alto usa la misma familia", () => {
  for (const contenido of ["figuras", "letras", "numeros"] as const)
    for (let s = 1; s < 30; s++) {
      const ej = generarIguales({ contenido, total: 20, objetivos: 6, parecido: "alto" }, crearAzar(s));
      assert.equal(ej.celdas.length, 20);
      assert.equal(indicesObjetivo(ej).length, 6);
    }
  const ej = generarIguales({ contenido: "letras", total: 12, objetivos: 4, parecido: "alto" }, crearAzar(2));
  const objetivo = indicesObjetivo(ej);
  assert.ok(revisarIguales(ej, objetivo).correcto);
  const r = revisarIguales(ej, [...objetivo.slice(1), ej.celdas.findIndex((x) => x !== ej.modelo)]);
  assert.equal(r.faltan.length, 1);
  assert.equal(r.sobran.length, 1);
});

// ─── ¿Cuántos hay? ───

test("contar: cantidades entre 1 y el máximo; señala el primer tipo a revisar", () => {
  for (let s = 1; s < 30; s++) {
    const ej = generarContar({ tipos: 4, maxPorTipo: 9, banco: "mesa", agrupados: false, tamanoVariado: true }, crearAzar(s));
    assert.equal(ej.tipos.length, 4);
    for (const t of ej.tipos) {
      assert.ok(t.cantidad >= 1 && t.cantidad <= 9);
      assert.equal(ej.items.filter((i) => i.tipo === t.id).length, t.cantidad);
    }
  }
  const ej = generarContar({ tipos: 2, maxPorTipo: 4, banco: "frutas", agrupados: true, tamanoVariado: false }, crearAzar(1));
  const bien = Object.fromEntries(ej.tipos.map((t) => [t.id, t.cantidad]));
  assert.equal(revisarConteo(ej, bien), null);
  assert.equal(revisarConteo(ej, { ...bien, [ej.tipos[1].id]: 0 })?.id, ej.tipos[1].id);
  // Agrupados: cada tipo junto.
  assert.deepEqual(
    ej.items.map((i) => i.tipo),
    ej.tipos.flatMap((t) => Array(t.cantidad).fill(t.id)),
  );
});

// ─── El día de hoy ───

test("orientación: usa la hora de Costa Rica, no la del navegador", () => {
  // 3 a. m. UTC del miércoles = 9 p. m. del martes en Costa Rica.
  const m = momentoCR(new Date("2026-11-11T03:00:00Z"));
  assert.equal(m.diaSemana, 2);
  assert.equal(m.hora, 21);
  assert.equal(parteDelDia(m.hora), 2);
  assert.equal(parteDelDia(9), 0);
  assert.equal(parteDelDia(14), 1);
});

test("orientación: respuestas correctas, opciones sin repetir y con la correcta", () => {
  const c = orientacionHoy.porNivel.retador;
  const az = crearAzar(1);
  const r = Object.fromEntries(c.preguntas.map((p) => [p, generarPregunta(p, c, AHORA, az)]));
  assert.equal(r["dia-semana"].correcta, "martes");
  assert.equal(r.ayer.correcta, "lunes");
  assert.equal(r.manana.correcta, "miércoles");
  assert.equal(r.mes.correcta, "noviembre");
  assert.equal(r.anio.correcta, "2026");
  assert.equal(r["parte-dia"].correcta, "la mañana");
  assert.equal(r.epoca.correcta, "la época lluviosa (invierno)");
  for (const ej of Object.values(r)) {
    assert.ok(ej.opciones.includes(ej.correcta));
    assert.equal(new Set(ej.opciones).size, ej.opciones.length);
  }
  assert.equal(r["dia-semana"].opciones.length, 4);
  // Cercanos: los días de al lado.
  assert.ok(r["dia-semana"].opciones.includes("lunes") && r["dia-semana"].opciones.includes("miércoles"));
  const dic = generarPregunta("epoca", c, new Date("2026-12-15T15:00:00Z"), az);
  assert.equal(dic.correcta, "la época seca (verano)");
  const s = prepararSesion(ex("orientacion-hoy", { nivel: "suave", ejercicios: 9 }), 1, AHORA);
  assert.ok(s.ok && s.ejercicios.length === 2);
});

// ─── «Un día en el pueblo»: contenido generado ───

test("taller: ruedas generadas, la modelo distinta de las demás, más parecidas en «alto»", async () => {
  const { claveRoseton } = await import("./roseton.ts");
  for (const parecido of ["bajo", "medio", "alto"] as const)
    for (let s = 1; s < 25; s++) {
      const ej = generarIguales({ contenido: "ruedas", total: 12, objetivos: 4, parecido }, crearAzar(s));
      assert.equal(ej.celdas.length, 12);
      assert.equal(indicesObjetivo(ej).length, 4);
      assert.ok(ej.ruedas && ej.celdas.every((k) => ej.ruedas![k] && claveRoseton(ej.ruedas![k]) === k));
    }
  // En «alto» cambia un solo detalle; en «bajo», varios.
  const cambios = (parecido: "bajo" | "alto") => {
    const ej = generarIguales({ contenido: "ruedas", total: 6, objetivos: 2, parecido }, crearAzar(3));
    const m = ej.ruedas![ej.modelo];
    const otra = ej.ruedas![ej.celdas.find((k) => k !== ej.modelo)!];
    return (["petalos", "anillos", "forma", "colores", "puntos"] as const).filter((k) => JSON.stringify(m[k]) !== JSON.stringify(otra[k])).length;
  };
  assert.equal(cambios("alto"), 1);
  assert.ok(cambios("bajo") >= 2);
});

test("mosaico: baldosas distintas entre parejas, iguales dentro de cada pareja", () => {
  const ej = generarParejas(parejas.porNivel.retador, crearAzar(4));
  const claves = new Map<number, string[]>();
  for (const c of ej.cartas) claves.set(c.pareja, [...(claves.get(c.pareja) ?? []), c.cara.tipo === "baldosa" ? c.cara.valor : ""]);
  assert.equal(claves.size, 8);
  for (const [, v] of claves) assert.equal(v[0], v[1]);
  assert.equal(new Set([...claves.values()].map((v) => v[0])).size, 8);
});

test("feria y canasto: contenido de acá por defecto", () => {
  const f = generarClasificar(clasificarObjetos.porNivel.suave, crearAzar(2));
  assert.ok(f.grupos.every((g) => ["frutas", "verduras", "raices", "olores"].includes(g.id)));
  assert.ok(f.elementos.every((e) => e.dibujo));
  const c = generarContar(contarPorTipo.porNivel.medio, crearAzar(2));
  assert.ok(c.tipos.every((t) => ["mango", "jocote", "pejibaye", "cas", "mamon"].includes(t.id)));
});

test("almanaque: pistas en la escena en suave, no en retador", () => {
  assert.equal(orientacionHoy.porNivel.suave.pistasEnEscena, true);
  assert.equal(orientacionHoy.porNivel.retador.pistasEnEscena, false);
});

test("cada actividad resume sus tres niveles (para elegir la dificultad al asignar)", async () => {
  const { resumenNivel } = await import("./registro.ts");
  for (const def of ACTIVIDADES)
    for (const nivel of NIVELES) {
      const r = resumenNivel(ex(def.tipo), nivel);
      assert.ok(r && r.length > 8 && !r.includes("undefined") && !r.includes("NaN"), `${def.tipo} ${nivel}: ${r}`);
    }
  assert.notEqual(resumenNivel(ex("parejas"), "suave"), resumenNivel(ex("parejas"), "retador"));
});

// ─── Fase 2 ───

test("olla: un solo intruso, la cantidad pedida y de la dificultad pedida", () => {
  const azar = crearAzar(3);
  for (const sutileza of ["evidente", "categoria", "propiedad"] as const)
    for (const elementos of [4, 5, 6]) {
      const ej = generarIntruso({ elementos, sutileza, mostrarCriterio: true }, azar);
      const k = CONJUNTOS.find((x) => x.id === ej.conjunto)!;
      assert.equal(k.sutileza, sutileza);
      assert.equal(ej.cosas.length, elementos);
      const intrusos = ej.cosas.filter((x) => k.intrusos.includes(x));
      assert.equal(intrusos.length, 1);
      assert.equal(ej.cosas[ej.intruso], intrusos[0]);
      assert.ok(ej.criterio.includes(intrusos[0].texto.toLowerCase()));
    }
});

test("olla: el banco no tiene cosas que estén a la vez en van y en intrusos de un conjunto", () => {
  for (const k of CONJUNTOS) {
    const van = new Set(k.van.map((x) => x.texto));
    for (const x of k.intrusos) assert.ok(!van.has(x.texto), `${k.id}: ${x.texto}`);
    assert.equal(k.revisado, true, "aprobado por la clínica");
  }
});

test("olla: no repite el mismo conjunto dos veces seguidas", () => {
  const s = prepararSesion(ex("intruso", { nivel: "suave", ejercicios: 8 }), 9);
  assert.ok(s.ok);
  if (s.ok) {
    const ids = (s.ejercicios as { conjunto: string }[]).map((e) => e.conjunto);
    for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1]);
  }
});

test("corredor: la cantidad de cosas y de cambios, cada cambio en una cosa distinta", () => {
  const azar = crearAzar(11);
  for (const [objetos, cambios, tipos] of [
    [6, 1, ["quitar"]],
    [9, 2, ["quitar", "color"]],
    [12, 3, ["quitar", "color", "mover"]],
  ] as const) {
    for (let r = 0; r < 20; r++) {
      const ej = generarCorredor({ objetos, cambios, tiposDeCambio: [...tipos], permitirVerDeNuevo: true }, azar);
      assert.equal(ej.antes.length, LUGARES);
      assert.equal(ej.antes.filter(Boolean).length, objetos);
      assert.equal(ej.cambios.length, cambios);
      assert.equal(new Set(ej.cambios.map((c) => c.objeto)).size, cambios);
      // Con los tres tipos y tres cambios, aparece cada tipo.
      if (cambios === 3) assert.deepEqual(new Set(ej.cambios.map((c) => c.tipo)), new Set(tipos));
      for (const c of ej.cambios) {
        const o = OBJETOS.find((x) => x.id === c.objeto)!;
        if (c.tipo === "quitar") assert.equal(ej.despues[c.lugares[0]], null);
        if (c.tipo === "color") assert.notEqual(ej.despues[c.lugares[0]]!.color, ej.antes[c.lugares[0]]!.color);
        if (c.tipo === "mover") {
          assert.equal(ej.antes[c.lugares[1]], null);
          assert.equal(ej.despues[c.lugares[1]]!.objeto, c.objeto);
          assert.equal(lugarEsPiso(c.lugares[0]), lugarEsPiso(c.lugares[1]));
        }
        // Las cosas del piso van en el piso.
        for (const i of c.lugares) if (ej.antes[i]) assert.equal(lugarEsPiso(i), o.piso);
      }
    }
  }
});

test("corredor: el lugar vacío cuenta; lo que no cambió sobra; mover vale de los dos lados", () => {
  const ej = generarCorredor({ objetos: 12, cambios: 3, tiposDeCambio: ["quitar", "color", "mover"], permitirVerDeNuevo: false }, crearAzar(4));
  const mov = ej.cambios.find((c) => c.tipo === "mover")!;
  const otros = ej.cambios.filter((c) => c !== mov).map((c) => c.lugares[0]);
  assert.ok(revisarCorredor(ej, [...otros, mov.lugares[0]]).completo);
  assert.ok(revisarCorredor(ej, [...otros, mov.lugares[1]]).completo);
  const sinCambio = ej.antes.findIndex((p, i) => p && !ej.cambios.some((c) => c.lugares.includes(i)));
  const r = revisarCorredor(ej, [otros[0], sinCambio]);
  assert.deepEqual(r.sobran, [sinCambio]);
  assert.equal(r.faltan, 2);
});

test("rueda: usa todos los colores pedidos y el tamaño pedido", () => {
  const azar = crearAzar(5);
  for (const [sectores, anillos, colores] of [[4, 1, 2], [8, 1, 3], [8, 2, 4], [12, 2, 4]] as const) {
    const ej = generarRueda({ sectores, anillos, colores, rotada: false }, azar);
    assert.equal(ej.modelo.length, sectores * anillos);
    assert.equal(ej.pinturas.length, colores);
    assert.deepEqual(new Set(ej.modelo), new Set(ej.pinturas));
    assert.equal(ej.giro, 0);
  }
});

test("rueda: igual al modelo está completa; sin girar, un giro no vale; girada, cualquier giro vale", () => {
  const ej = generarRueda({ sectores: 8, anillos: 2, colores: 4, rotada: false }, crearAzar(2));
  assert.ok(revisarRueda(ej, ej.modelo, false).completa);
  const girada = objetivo(ej, 3);
  const r = revisarRueda(ej, girada, false);
  if (girada.some((v, i) => v !== ej.modelo[i])) assert.ok(!r.completa);
  const ejR = generarRueda({ sectores: 8, anillos: 2, colores: 4, rotada: true }, crearAzar(2));
  assert.ok(ejR.giro >= 1 && ejR.giro < 8);
  for (let k = 0; k < 8; k++) assert.ok(revisarRueda(ejR, objetivo(ejR, k), true).completa, `giro ${k}`);
  // Lo que no coincide se marca; lo correcto no.
  const casi = [...ej.modelo];
  casi[celda(2, 1, 8)] = ej.modelo[celda(2, 1, 8)] === ej.pinturas[0] ? ej.pinturas[1] : ej.pinturas[0];
  assert.deepEqual(revisarRueda(ej, casi, false).malas, [celda(2, 1, 8)]);
  assert.deepEqual(revisarRueda(ej, Array(16).fill(null), false).malas.length, 16);
});

test("rueda: los botes se distinguen (contraste y marca distinta)", () => {
  assert.equal(new Set(PINTURAS.map((p) => p.marca)).size, PINTURAS.length);
  for (const a of PINTURAS) for (const b of PINTURAS) if (a !== b) assert.ok(contraste(a.color, b.color) >= 1.4, `${a.id}/${b.id}`);
});

test("señas: el pueblo tiene una casa por cuadra libre, cada una con descripción distinta", () => {
  assert.equal(CASAS.length, COLUMNAS * FILAS - REFERENCIAS.length);
  assert.equal(new Set(CASAS.map(descripcionCasa)).size, CASAS.length);
  assert.equal(new Set(CASAS.map((c) => `${c.col},${c.fila}`)).size, CASAS.length);
});

test("señas: el recorrido no sale del mapa y llega a una casa; tramos perpendiculares", () => {
  const azar = crearAzar(8);
  for (const tramos of [1, 2, 3]) {
    for (let r = 0; r < 60; r++) {
      const variadas = r % 2 === 0;
      const ej = generarSena({ tramos, marcarPartida: true, casaDescrita: true, partidasVariadas: variadas, mostrarFlecha: false, leerEnVoz: false }, azar);
      assert.equal(ej.tramos.length, tramos);
      if (!variadas) assert.equal(ej.partida, "iglesia");
      const partida = REFERENCIAS.find((x) => x.id === ej.partida)!;
      const camino = recorrer(partida, ej.tramos)!;
      assert.ok(camino, "no sale del mapa");
      const fin = camino[camino.length - 1];
      assert.deepEqual([CASAS[ej.destino].col, CASAS[ej.destino].fila], [fin.col, fin.fila]);
      for (let k = 1; k < ej.tramos.length; k++) {
        const vertical = (x: string) => x === "norte" || x === "sur";
        assert.notEqual(vertical(ej.tramos[k].rumbo), vertical(ej.tramos[k - 1].rumbo));
      }
      assert.ok(ej.sena.includes("metros al"));
      assert.ok(ej.sena.endsWith(`${descripcionCasa(CASAS[ej.destino])}.`));
    }
  }
});

test("señas: sin descripción de la casa en retador", () => {
  const ej = generarSena({ tramos: 3, marcarPartida: false, casaDescrita: false, partidasVariadas: true, mostrarFlecha: false, leerEnVoz: true }, crearAzar(1));
  assert.ok(!ej.sena.includes("Casa "));
});

test("pulpería, vuelto: el vuelto está en rango, es múltiplo, se puede armar y cuenta + vuelto = billete", () => {
  const azar = crearAzar(21);
  for (const [vueltoMax, vueltoMultiplo] of [[450, 50], [5000, 50], [10000, 5]] as const)
    for (let r = 0; r < 60; r++) {
      const ej = generarVuelto({ vueltoMax, vueltoMultiplo }, azar);
      assert.equal(ej.modo, "vuelto");
      assert.ok(ej.monto >= vueltoMultiplo && ej.monto <= vueltoMax, `${ej.monto}`);
      assert.equal(ej.monto % vueltoMultiplo, 0);
      assert.equal(ej.cuenta! + ej.monto, ej.pagaCon);
      assert.ok(ej.cuenta! > 0);
      assert.ok(alcanzable(ej.monto, ej.denominaciones));
      assert.ok(ej.denominaciones.every((d) => d < ej.pagaCon!));
    }
});

test("pulpería: por defecto sigue pagando (los recursos actuales no cambian); mixto alterna", () => {
  for (const nivel of ["suave", "medio", "retador"] as const) {
    const s = prepararSesion(ex("pago-exacto", { nivel }), 3);
    assert.ok(s.ok);
    if (s.ok) assert.ok((s.ejercicios as { modo?: string }[]).every((e) => e.modo === "pagar"));
  }
  const m = prepararSesion(ex("pago-exacto", { nivel: "medio", ejercicios: 6, config: { modo: "mixto" } }), 3);
  assert.ok(m.ok);
  if (m.ok) {
    const modos = (m.ejercicios as { modo?: string }[]).map((e) => e.modo);
    for (let i = 1; i < modos.length; i++) assert.notEqual(modos[i], modos[i - 1]);
  }
  const v = prepararSesion(ex("pago-exacto", { nivel: "suave", config: { modo: "vuelto" } }), 3);
  assert.ok(v.ok);
  if (v.ok) assert.ok((v.ejercicios as { modo?: string; monto: number }[]).every((e) => e.modo === "vuelto" && e.monto < 500));
});

test("dichos: una sola opción correcta, sin finales aceptados como distractores, sin repetir", () => {
  const azar = crearAzar(7);
  for (const nivel of NIVELES) {
    const c = dichos.porNivel[nivel];
    assert.deepEqual(dichos.validar(c), []);
    const ejs = dichos.generar(c, 8, { azar, ahora: new Date() });
    assert.equal(new Set(ejs.map((e) => e.dicho)).size, ejs.length, `${nivel}: no repite dichos`);
    for (const e of ejs) {
      const x = DICHOS.find((d) => d.id === e.dicho)!;
      assert.equal(e.opciones.length, c.opciones);
      assert.equal(new Set(e.opciones).size, e.opciones.length, "opciones distintas");
      assert.equal(e.opciones[e.correcta], e.tipo === "completar" ? x.final : x.significado);
      if (e.tipo === "completar") for (const a of x.aceptados ?? []) assert.ok(!e.opciones.includes(a), `${x.id}: «${a}» también vale`);
      if (c.soloMuyConocidos) assert.ok(x.muyConocido);
    }
  }
  // El mixto alterna.
  const mix = dichos.generar(dichos.porNivel.retador, 6, { azar: crearAzar(3), ahora: new Date() });
  for (let i = 1; i < mix.length; i++) assert.notEqual(mix[i].tipo, mix[i - 1].tipo);
});

test("dichos: el banco es coherente", () => {
  assert.ok(DICHOS.filter((d) => d.muyConocido).length >= 8, "suficientes dichos para el nivel suave");
  assert.equal(new Set(DICHOS.map((d) => d.id)).size, DICHOS.length);
  assert.equal(new Set(DICHOS.map((d) => d.final)).size, DICHOS.length, "finales distintos");
  for (const d of DICHOS) {
    assert.ok(d.inicio.endsWith("…"), d.id);
    assert.ok(d.parecidos.length >= 2, d.id);
    for (const p of d.parecidos) assert.ok(!DICHOS.some((o) => o.final === p), `${d.id}: «${p}» es el final de otro dicho`);
  }
  assert.ok(generarDicho(dichos.porNivel.suave, crearAzar(1), "significado").opciones.length === 3);
});

test("mandado: la lista y las otras cosas están en los puestos, sin repetir", () => {
  const azar = crearAzar(11);
  for (const nivel of NIVELES) {
    const c = mandado.porNivel[nivel];
    assert.deepEqual(mandado.validar(c), []);
    for (const e of mandado.generar(c, 6, { azar, ahora: new Date() })) {
      const enPuestos = e.puestos.flatMap((p) => p.items);
      assert.equal(e.lista.length, c.productos);
      assert.equal(enPuestos.length, c.productos + c.distractores, `${nivel}: cantidad en los puestos`);
      assert.equal(new Set(enPuestos).size, enPuestos.length, "sin repetidos");
      for (const id of e.lista) assert.ok(enPuestos.includes(id), `${id} está en un puesto`);
      for (const p of e.puestos) for (const id of p.items) assert.equal(PRODUCTOS.find((x) => x.id === id)!.tramo, p.tramo);
      if (c.agruparPorTramo) {
        const orden = ["verduras", "lacteos", "abarrotes", "flores"];
        const t = e.lista.map((id) => orden.indexOf(PRODUCTOS.find((x) => x.id === id)!.tramo));
        assert.deepEqual(t, [...t].sort((a, b) => a - b), "lista agrupada por tramo");
      }
    }
  }
});

test("mandado: revisar la bolsa", () => {
  const ej = { lista: ["papa", "cafe"] };
  assert.deepEqual(revisarBolsa(ej, ["cafe", "papa"]), { sobran: [], faltan: [], completa: true });
  assert.deepEqual(revisarBolsa(ej, ["cafe", "pan"]), { sobran: ["pan"], faltan: ["papa"], completa: false });
  assert.equal(mandado.validar({ ...mandado.porNivel.retador, distractores: 30 }).length, 1);
});

test("comprensión: preguntas con una correcta, la inferencia al final, alterna radio y correo", () => {
  const azar = crearAzar(5);
  for (const nivel of NIVELES) {
    const c = comprension.porNivel[nivel];
    assert.deepEqual(comprension.validar(c), []);
    const ejs = comprension.generar(c, 6, { azar, ahora: new Date() });
    for (let i = 1; i < ejs.length; i++) assert.notEqual(ejs[i].escena, ejs[i - 1].escena, "alterna");
    for (const e of ejs) {
      const x = TEXTOS.find((t) => t.id === e.id)!;
      assert.equal(x.longitud, c.longitud);
      assert.equal(e.preguntas.length, c.preguntas);
      e.preguntas.forEach((p, k) => {
        assert.equal(p.opciones.length, 3);
        const original = x.preguntas.find((o) => o.texto === p.texto)!;
        assert.equal(p.opciones[p.correcta], original.opciones[0]);
        if (p.inferencia) assert.equal(k, e.preguntas.length - 1, "la inferencia va al final");
      });
      if (!c.inferencia) assert.ok(e.preguntas.every((p) => !p.inferencia));
    }
  }
});

test("comprensión: el banco alcanza y las pistas están en el texto", () => {
  for (const x of TEXTOS) {
    assert.ok(x.preguntas.filter((p) => !p.inferencia).length >= 3, `${x.id}: tres preguntas literales`);
    for (const p of x.preguntas) {
      if (p.frase) assert.ok(x.texto.includes(p.frase), `${x.id}: «${p.frase}» no está en el texto`);
      if (!p.inferencia) assert.ok(p.frase, `${x.id}: la pregunta literal necesita su frase`);
      assert.equal(new Set(p.opciones).size, 3, `${x.id}: opciones distintas`);
    }
  }
  for (const escena of ["radio", "correo"] as const) for (const l of ["corta", "media"] as const) assert.ok(TEXTOS.filter((x) => x.escena === escena && x.longitud === l).length >= 2, `${escena} ${l}`);
});

test("pizarra: sin repetidas (ni por mayúsculas ni tildes), nada se valida", () => {
  assert.deepEqual(agregarPalabras(["Mango"], "mango, Papaya, papayá,  piña "), ["Mango", "Papaya", "piña"]);
  assert.deepEqual(agregarPalabras([], "perro gato   perro", true), ["perro", "gato"]);
  assert.equal(normalizar("  Guaria  Morada "), "guaria morada");
  assert.deepEqual(agregarPalabras(["sol"], " , ; "), ["sol"]);
});

test("pizarra: niveles válidos, una consigna por ejercicio, el dictado necesita permiso", () => {
  for (const nivel of NIVELES) {
    const c = pizarra.porNivel[nivel];
    assert.deepEqual(pizarra.validar(c), []);
    assert.equal(c.permitirDictado, false, "el dictado arranca apagado (decisión 6.2)");
    const ejs = pizarra.generar(c, c.consignas.length, { azar: crearAzar(2), ahora: new Date() });
    assert.equal(new Set(ejs.map((e) => e.consigna.id)).size, c.consignas.length, "no repite hasta agotar");
  }
  assert.ok(pizarra.validar({ ...pizarra.porNivel.suave, modoEntrada: "dictado" }).length > 0);
  for (const k of CONSIGNAS) assert.ok(k.pistas.length >= 2 && k.ejemplo, k.id);
});

test("corral: los cambios de regla son reales y cada tramo usa los dos portones", () => {
  const azar = crearAzar(9);
  for (const nivel of NIVELES) {
    const c = corral.porNivel[nivel];
    assert.deepEqual(corral.validar(c), []);
    for (const e of corral.generar(c, 8, { azar, ahora: new Date() })) {
      assert.equal(e.tramos.length, c.cambios + 1);
      e.tramos.forEach((t, k) => {
        assert.ok(c.criterios.includes(t.criterio));
        assert.equal(t.animales.length, c.animalesPorRegla);
        const destinos = t.animales.map((a) => porton(a, t.criterio, e.especies));
        assert.ok(destinos.includes(0) && destinos.includes(1), "usa los dos portones");
        for (const a of t.animales) assert.ok(e.especies.includes(a.especie));
        if (k > 0) {
          const antes = e.tramos[k - 1].criterio;
          assert.notEqual(t.criterio, antes, "nunca la misma regla dos veces seguidas");
          assert.ok(t.animales.some((a) => porton(a, antes, e.especies) !== porton(a, t.criterio, e.especies)), "el cambio importa");
        }
      });
    }
  }
  assert.ok(corral.validar({ ...corral.porNivel.suave, criterios: ["color"] }).length > 0);
});

test("agenda: cada día armado tiene solución y cumple lo pedido", () => {
  const azar = crearAzar(13);
  for (const nivel of NIVELES) {
    const c = agenda.porNivel[nivel];
    assert.deepEqual(agenda.validar(c), []);
    for (const e of agenda.generar(c, 10, { azar, ahora: new Date() })) {
      assert.equal(e.tareas.length, c.tareas);
      assert.equal(e.tareas.filter((t) => t.hora !== null).length, c.conHoraFija);
      assert.equal(e.reglas.length, c.restricciones);
      for (const r of e.reglas) assert.ok(e.tareas.some((t) => t.id === r.antes) && e.tareas.some((t) => t.id === r.despues));
      const sol = resolverAgenda(e);
      assert.ok(sol, `${nivel}: ${e.dia} tiene solución`);
      assert.deepEqual(revisarAgenda(e, sol!), []);
    }
  }
});

test("agenda: las reglas se revisan y vale cualquier orden que las cumpla", () => {
  const e: EjercicioAgenda = {
    dia: "x",
    titulo: "x",
    franjas: "horas",
    tareas: [
      { id: "cafe", texto: "Chorrear el café", hora: null },
      { id: "desayunar", texto: "Desayunar", hora: null },
      { id: "bus", texto: "Bus", hora: 9 },
    ],
    reglas: [{ antes: "cafe", despues: "desayunar", texto: "El café antes." }],
  };
  const h = (x: number) => HORAS.indexOf(x);
  assert.deepEqual(revisarAgenda(e, { cafe: h(7), desayunar: h(8), bus: h(9) }), []);
  assert.deepEqual(revisarAgenda(e, { cafe: h(7), desayunar: h(14), bus: h(9) }), [], "otra organización también vale");
  assert.equal(revisarAgenda(e, { cafe: h(8), desayunar: h(7), bus: h(9) })[0].tipo, "orden");
  assert.equal(revisarAgenda(e, { cafe: h(7), desayunar: h(8), bus: h(10) })[0].tipo, "hora");
  assert.equal(revisarAgenda(e, { cafe: h(7), desayunar: h(7), bus: h(9) }).some((p) => p.tipo === "cruce"), true);
  assert.equal(revisarAgenda(e, { cafe: h(7) })[0].tipo, "falta");
  // Por momentos, dos cosas en la misma franja pueden cumplir el orden.
  assert.deepEqual(revisarAgenda({ ...e, franjas: "momentos" }, { cafe: 0, desayunar: 0, bus: franjaFija(9, "momentos") }), []);
});

test("agenda: el banco no tiene datos de salud y las horas existen en la pizarra", () => {
  for (const d of DIAS) {
    for (const t of d.tareas) {
      assert.doesNotMatch(t.texto, /pastilla|medicina|medicamento|ebais|doctor|cita/i, `${d.id}: ${t.texto}`);
      if (t.hora !== undefined) assert.ok(HORAS.includes(t.hora), `${d.id}: ${t.texto}`);
    }
    for (const r of d.reglas) assert.ok(d.tareas.some((t) => t.id === r.antes) && d.tareas.some((t) => t.id === r.despues), `${d.id}: ${r.texto}`);
  }
});

// ─── Nutrición (2026-12-23) ───
import { ARTICULOS_FERIA, articulo, generarPresupuesto, presupuesto, revisarCompra } from "./presupuesto.ts";
import { crearAzar as azarNut } from "./azar.ts";

test("feria del sábado: la compra más barata siempre alcanza, en todos los niveles", () => {
  for (const nivel of ["suave", "medio", "retador"] as const) {
    for (let s = 1; s <= 40; s++) {
      const ej = generarPresupuesto(presupuesto.porNivel[nivel], azarNut(s));
      const barata = Object.fromEntries(ej.grupos.map((g) => [g.grupo, [...g.opciones].sort((a, b) => articulo(a).precio - articulo(b).precio)[0]]));
      const r = revisarCompra(ej, barata);
      assert.equal(r.faltan.length, 0);
      assert.equal(r.sePasa, 0, `${nivel} semilla ${s}`);
      assert.equal(ej.plata % 500, 0);
    }
  }
});

test("feria del sábado: falta un puesto y pasarse se detectan", () => {
  const ej = { plata: 1000, grupos: [{ grupo: "frutas" as const, opciones: ["papaya", "banano"] }, { grupo: "verduras" as const, opciones: ["chayote", "ayote"] }] };
  assert.deepEqual(revisarCompra(ej, { frutas: "papaya" }).faltan, ["verduras"]);
  assert.equal(revisarCompra(ej, { frutas: "papaya", verduras: "ayote" }).sePasa, 800);
  assert.ok(ARTICULOS_FERIA.every((x) => x.precio % 50 === 0));
  assert.ok(prepararSesion(ex("feria-presupuesto", { nivel: "medio" }), 3).ok);
});

test("ordenar pasos: las recetas no entran solas en «El café de la tarde»", () => {
  const s = prepararSesion(ex("ordenar-pasos", { nivel: "suave", ejercicios: 10 }), 5);
  assert.ok(s.ok);
  if (s.ok) for (const e of s.ejercicios as { titulo?: string }[]) assert.ok(!["Ensalada de frutas", "Sopa de verduras", "Batido de papaya"].includes(e.titulo ?? ""));
  const r = prepararSesion(ex("ordenar-pasos", { nivel: "suave", config: { rutinas: ["receta-sopa-verduras"] } }), 5);
  assert.ok(r.ok);
});

test("armá el plato y sabores: se pueden jugar en los tres niveles", () => {
  for (const paquete of ["plato", "sabores"])
    for (const nivel of ["suave", "medio", "retador"] as const) assert.ok(prepararSesion(ex("clasificar-objetos", { nivel, config: { paquete } }), 2).ok, `${paquete} ${nivel}`);
});
