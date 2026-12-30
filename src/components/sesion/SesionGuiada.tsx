import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { NivelCognitivo } from "../../lib/mediaResources";
import { nivelCognitivoLabel } from "../../lib/mediaResources";
import { moduloTheme } from "../../lib/modulos";
import { aTenerAMano, agruparEscenas, conNombre, avanceDeParte, enTresPantallas, ayudaDeEtapa, conUmbral, escenasVisibles, mapaDe, prepararEnUna, sinRegistro, opcionDe, plantilla, textoDeVoz, valorUno, type Guion, type Progreso, type Respuestas, type UsoSesion } from "../../lib/sesiones";
import { BarraPartes, COLOR_PARTE, FilaParte } from "./Partes";
import { marcasAlTerminar } from "../../lib/sesiones/tresPantallas";
import type { Escena } from "../../lib/sesiones";
import { detenerVoz, leerEnVoz } from "../../lib/voz";
import { guionEnSingular } from "../../lib/sesiones/singular";
import { BotonVoz, Hoja } from "./comun";
import { LEER_CADA_PANTALLA, SesionContexto, type CtxSesion, type DatosSesion, type RecuerdoSesion, type RegistroSesion } from "./contexto";
import { Portada, VistaEscena } from "./Escenas";
import { ClaraActividad } from "../clara/ClaraActividad";

export type { DatosSesion } from "./contexto";

// La sesión guiada: portada y una escena por pantalla, a pantalla completa.
// Arriba: salir, el avance, escuchar y (en ejercicios) «Parar». Abajo, en
// cada escena: atrás, ayuda y la acción principal.
export function SesionGuiada({
  guion: guionOriginal,
  participante = false,
  singular = false,
  ...props
}: Parameters<typeof SesionGuiadaInterna>[0] & { singular?: boolean }) {
  // La persona participante la hace desde su cuenta: se le habla en singular.
  // `singular`: la propia persona usa una cuenta de familia («para mí»): se
  // le habla igual que a la participante, pero el registro sigue siendo de
  // su cuenta.
  const deVos = participante || singular;
  const guion = useMemo(() => (deVos ? guionEnSingular(guionOriginal) : guionOriginal), [guionOriginal, deVos]);
  return <SesionGuiadaInterna guion={guion} participante={participante} deVos={deVos} {...props} />;
}

function SesionGuiadaInterna({
  guion: guionBase,
  datos,
  etapas,
  size = "compact",
  participante = false,
  deVos = participante,
  progreso,
  onProgreso,
  onSalir,
  onTerminar,
  registro = true,
  rutaEmergencia,
  inicio = -1,
  conClara = true,
  guardaProgreso = true,
  onRecuerdo,
}: {
  guion: Guion;
  datos: DatosSesion;
  etapas: NivelCognitivo[];
  size?: "compact" | "large";
  participante?: boolean;
  // Le habla de vos a una sola persona (participante o cuenta «para mí»).
  deVos?: boolean;
  progreso?: Progreso | null;
  // Guarda el avance (la misión de la semana) mientras se hace.
  onProgreso?: (p: Progreso) => void;
  onSalir: () => void;
  // Al terminar: el avance y, si se preguntó, cómo les fue.
  onTerminar: (p: Progreso, reg?: RegistroSesion) => Promise<void> | void;
  registro?: boolean;
  rutaEmergencia?: string;
  // Escena con que abre: -1, la portada; 0, directo a Alistarse (el tablero
  // ya mostró las tres partes y el cuidado). También para revisar una suelta.
  inicio?: number;
  // Sin cuenta (el ejemplo del home) no hay Clara: necesita la sesión.
  conClara?: boolean;
  // Una actividad suelta (extra) no tiene dónde guardar el avance: al salir
  // a mitad de camino se pide confirmación.
  guardaProgreso?: boolean;
  // Guarda lo que contó en el álbum (escena «recuerdo»).
  onRecuerdo?: (r: RecuerdoSesion) => Promise<void>;
}) {
  const large = size === "large";
  // Con el nombre de la persona donde decía «tu familiar» (a la familia;
  // a la persona misma se le habla de vos y no se la nombra).
  const guion = useMemo(() => (deVos ? guionBase : conNombre(guionBase, datos.nombre)), [guionBase, deVos, datos.nombre]);
  const [idx, setIdx] = useState(inicio); // -1: portada
  const [respuestas, setRespuestas] = useState<Respuestas>(() => progreso?.respuestas ?? {});
  const escenaMision = guion.escenas.find((e) => e.tipo === "mision");
  // «¿Qué tan fácil les resultó?»: en una de cada cuatro sesiones.
  const [preguntarFacil] = useState(() => Math.random() < 0.25);
  const veces = escenaMision?.tipo === "mision" ? escenaMision.veces : 0;
  const [marcas, setMarcas] = useState<boolean[]>(() => Array.from({ length: veces }, (_, i) => !!progreso?.mision?.marcas[i]));
  const [panel, setPanelEstado] = useState<null | "ayuda" | "parar" | "salir">(null);
  const [paradaAntes, setParadaAntes] = useState(false);
  // Medición: hasta dónde llegó, cuántas veces pidió ayuda o paró, y el tiempo.
  const medida = useRef({ desde: Date.now(), maxIdx: inicio, ayuda: 0, parar: 0 });
  const setPanel = (p: null | "ayuda" | "parar" | "salir") => {
    if (p === "ayuda" || p === "parar") medida.current[p]++;
    setPanelEstado(p);
  };
  // Leer cada pantalla en voz alta (preferencia de este dispositivo).
  const [leerSiempre, setLeerSiempre] = useState(() => {
    if (!LEER_CADA_PANTALLA) return false;
    try {
      return localStorage.getItem("sesion-leer") === "1";
    } catch {
      return false;
    }
  });

  // Sin video cargado, la escena del video no se muestra.
  // Los desafíos, solo con la doble tarea activada; los cuidados de
  // nutrición, solo los que le aplican a la persona.
  const escenas = useMemo(
    // Tres pantallas: alistarse, hacer y cómo nos fue. Los ejercicios con
    // video tienen su propia forma de alistarse, y la bienvenida (un
    // recorrido para leer) queda pantalla por pantalla.
    () => {
      const visibles = escenasVisibles(guion, respuestas, { dobleTarea: !!datos.dobleTarea, nutricion: datos.nutricion ?? null }).filter((e) => e.tipo !== "video" || !!datos.videoUrl);
      if (guion.ejercicio && datos.videoUrl) return prepararEnUna(visibles);
      return guion.codigo.startsWith("BIE") ? conUmbral(agruparEscenas(visibles)) : enTresPantallas(visibles);
    },
    [guion, respuestas, datos.videoUrl, datos.dobleTarea, datos.nutricion],
  );
  // ¿Ya la hicieron antes en este dispositivo? Entonces se ofrece ir directo
  // al ejercicio, sin preparar, video ni consignas.
  const claveHecha = `sesion-hecha:${guion.codigo}`;
  const [repetida] = useState(() => {
    try {
      return !!localStorage.getItem(claveHecha);
    } catch {
      return false;
    }
  });
  const primerTrabajo = escenas.findIndex((e) => ["repeticiones", "tiempo", "colores", "orientacion", "objetos", "reaccion", "manosLibres", "musica", "cartas"].includes(e.tipo));
  const escena = idx >= 0 ? escenas[Math.min(idx, escenas.length - 1)] : null;
  // Lo que tienen delante: la pantalla o, si tiene turnos, el turno actual.
  const [turno, setTurno] = useState<{ idx: number; e: Escena | null }>({ idx: -1, e: null });
  const enfocar = useCallback((e: Escena | null) => setTurno({ idx, e }), [idx]);
  const enVista = turno.idx === idx && turno.e ? turno.e : escena;
  const puntos = useRef<Record<string, number>>({});
  const antesDeTerminar = useRef<(() => Promise<void>) | null>(null);
  const tocoMarcas = useRef(false);

  // Cada pantalla nueva (también la primera) lleva el foco a su título, así
  // el lector de pantalla la anuncia y el teclado sigue desde ahí (WCAG 2.4.3
  // y 4.1.3). Sin título visible, el foco va a la pantalla, que se nombra con
  // su número.
  const pasoRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cont = pasoRef.current;
    if (!cont) return;
    const destino = cont.querySelector<HTMLElement>("h1, h2") ?? cont;
    destino.setAttribute("tabindex", "-1");
    destino.style.outline = "none";
    destino.focus({ preventScroll: true });
  }, [idx]);
  const numeroPantalla = Math.max(0, Math.min(idx, escenas.length - 1) + 1);
  // Las tres partes: en cuál están y cuánto va de ella.
  const avance = avanceDeParte(escenas, Math.min(idx, escenas.length - 1));
  const mapa = useMemo(() => {
    const m = mapaDe(guion, escenas.filter((e) => e.tipo !== "umbral"));
    return registro ? m : sinRegistro(m);
  }, [guion, escenas, registro]);
  const momentoActual = escena ? (escena.tipo === "grupo" && !escena.momento ? escena.partes.find((p) => p.momento)?.momento : escena.tipo === "umbral" ? mapa[1].momento : escena.momento) : undefined;
  const m = datos.modulo ? moduloTheme[datos.modulo] : moduloTheme.bienvenida;
  const tema = { claro: m.from, fuerte: m.to, tinta: m.ink, relleno: `${m.to}80` };

  useEffect(() => {
    window.scrollTo(0, 0);
    // En el ejemplo del home, la sesión scrollea dentro de su ventana.
    document.querySelector("[data-sesion-scroll]")?.scrollTo(0, 0);
    medida.current.maxIdx = Math.max(medida.current.maxIdx, idx);
  }, [idx]);

  const armarProgreso = useCallback(
    (r: Respuestas, mk: boolean[], extra?: Partial<Progreso>): Progreso => {
      const p: Progreso = { respuestas: r, ...extra };
      if (escenaMision?.tipo === "mision") {
        // Lo elegido antes de la misión, para recordarlo en la semana.
        const elegidas = guion.escenas.flatMap((e) => {
          const v = e.tipo === "elegir" ? valorUno(r, e.clave) : null;
          const o = v && e.tipo === "elegir" ? opcionDe(guion, e.clave, v, r) : null;
          return o ? [o] : [];
        });
        const detalle = elegidas.map((o) => o.texto).join(" · ");
        p.mision = {
          clave: escenaMision.clave,
          veces,
          marcas: mk,
          texto: plantilla(escenaMision.texto, guion, r),
          detalle,
          icono: escenaMision.icono ?? elegidas.find((o) => o.icono !== "otra")?.icono ?? guion.icono,
        };
      }
      return p;
    },
    [escenaMision, guion, veces],
  );

  const usoActual = (terminada: boolean): UsoSesion => {
    const clara = valorUno(respuestas, "_clara");
    return {
      vistas: Math.max(0, medida.current.maxIdx + 1),
      total: escenas.length,
      ayuda: medida.current.ayuda,
      parar: medida.current.parar,
      segundos: Math.round((Date.now() - medida.current.desde) / 1000),
      terminada,
      ...(clara === "si" || clara === "masomenos" || clara === "no" ? { clara } : {}),
    };
  };

  // Al salir a mitad de camino, queda guardado hasta dónde llegaron. Si no
  // se puede guardar (una actividad extra) y ya avanzaron, se confirma antes.
  const salirYa = () => {
    if (idx >= 0) onProgreso?.(armarProgreso(respuestas, marcas, { uso: usoActual(false) }));
    onSalir();
  };
  const salir = () => {
    if (!guardaProgreso && idx >= 1) setPanel("salir");
    else salirYa();
  };

  // «Ayuda»: los consejos cortos del guion y la ayuda validada de la ficha.
  const consejos = [...guion.ayuda, ...(datos.ayuda ? [datos.ayuda] : [])];
  const porEtapa = ayudaDeEtapa(guion.ayudaPorEtapa ?? datos.adaptacionPorEtapa, etapas);

  const ctx: CtxSesion = {
    guion,
    datos,
    etapas,
    large,
    // En el contexto, «participante» decide solo cómo se le habla.
    participante: deVos,
    tema,
    mapa,
    respuestas,
    responder: (clave, valor) => setRespuestas((r) => ({ ...r, [clave]: valor })),
    marcas,
    marcar: (i) => {
      tocoMarcas.current = true;
      const mk = marcas.map((v, k) => (k === i ? !v : v));
      setMarcas(mk);
      onProgreso?.(armarProgreso(respuestas, mk));
    },
    siguiente: () => setIdx((i) => Math.min(i + 1, escenas.length - 1)),
    // Desde el tablero no hay portada a la que volver.
    anterior: idx > Math.min(inicio, 0) ? () => setIdx((i) => i - 1) : null,
    // Siempre hay ayuda: como mínimo, Clara.
    abrirAyuda: () => setPanel("ayuda"),
    abrirParar: () => setPanel("parar"),
    repetida,
    saltarAlTrabajo: repetida && guion.ejercicio && primerTrabajo > idx ? () => setIdx(primerTrabajo) : null,
    enfocar,
    ultimaDeHacer: idx >= escenas.length - 2,
    puntos,
    antesDeTerminar,
    terminar: async (reg) => {
      await antesDeTerminar.current?.();
      try {
        if (!paradaAntes) localStorage.setItem(claveHecha, new Date().toISOString());
      } catch {
        // Sin almacenamiento: la próxima vez se muestra completa.
      }
      return onTerminar(
        armarProgreso(respuestas, marcasAlTerminar(marcas, reg?.v === "done" && !paradaAntes, tocoMarcas.current), {
          terminada: paradaAntes ? `parada:${new Date().toISOString()}` : new Date().toISOString(),
          uso: usoActual(!paradaAntes),
        }),
        reg,
      );
    },
    registro,
    preguntarFacil,
    guardarRecuerdo: onRecuerdo ?? null,
    paradaAntes,
    leerSiempre,
    alternarLeer: () => {
      const v = !leerSiempre;
      setLeerSiempre(v);
      try {
        localStorage.setItem("sesion-leer", v ? "1" : "0");
      } catch {
        // Sin almacenamiento: vale solo para esta vez.
      }
      if (!v) detenerVoz();
    },
  };

  // Lo que se lee con «Escuchar» (y solo, al llegar, si eligieron leer siempre).
  const voz = textoDeVoz(enVista, guion, respuestas, datos.titulo);
  const vozRef = useRef(voz);
  vozRef.current = voz;
  useEffect(() => {
    if (!leerSiempre) return;
    const id = setTimeout(() => leerEnVoz(vozRef.current, () => {}), 450);
    return () => {
      clearTimeout(id);
      detenerVoz();
    };
  }, [idx, leerSiempre]);

  const conPista = (enVista?.tipo === "grupo" ? enVista.partes : [enVista]).find((x) => x && "pista" in x && x.pista);
  const pista = conPista && "pista" in conPista && conPista.pista ? plantilla(conPista.pista, guion, respuestas) : null;

  return (
    <SesionContexto.Provider value={ctx}>
      <div
        className="min-h-dvh flex flex-col overflow-x-clip bg-fondo-papel"
        // El fondo toma un tinte de la parte (antes, durante o después).
        style={{ backgroundImage: `radial-gradient(120% 60% at 50% -10%, ${idx >= 0 ? COLOR_PARTE[avance.parte].suave : `${tema.claro}55`} 0%, transparent 60%)` }}
      >
        <header className="sticky top-0 z-20 px-4 pt-3 pb-2 bg-fondo-papel/85 backdrop-blur-sm">
          <div className="max-w-xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={salir}
              aria-label="Salir de la actividad"
              className="shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-full border-0 bg-transparent text-tinta-suave cursor-pointer hover:bg-campo"
            >
              <svg width="20" height="20" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M3.5 3.5l11 11M14.5 3.5l-11 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <BarraPartes parte={avance.parte} n={avance.n} de={avance.de} />
            <BotonVoz texto={voz} />
            {guion.ejercicio && idx >= 0 && (
              <button
                type="button"
                onClick={() => setPanel("parar")}
                className="shrink-0 min-h-11 px-4 inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-alerta-borde bg-alerta text-alerta-texto font-bold text-base cursor-pointer hover:bg-[#f7e0d8]"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <rect x="2" y="2" width="10" height="10" rx="2" fill="currentColor" />
                </svg>
                Parar
              </button>
            )}
          </div>
        </header>

        <div key={idx} ref={pasoRef} role="group" aria-label={idx >= 0 ? `Pantalla ${numeroPantalla} de ${escenas.length}` : "Portada"} className="im-paso flex-1 w-full max-w-xl mx-auto px-5 pt-3 sm:pt-8 flex flex-col sm:justify-center">
          {escena && escena.tipo !== "umbral" && <FilaParte parte={avance.parte} momento={momentoActual} propia={deVos} large={large} />}
          {escena ? <VistaEscena e={escena} /> : <Portada />}
        </div>
      </div>

      {panel === "ayuda" && (
        <Hoja titulo="Ayuda" onClose={() => setPanel(null)}>
          <div className="grid gap-3 text-[16px] leading-relaxed text-tinta">
            {(pista || consejos.length > 0 || porEtapa.length > 0) && (
              <p className="m-0 text-base font-semibold text-tinta-suave">Consejos de la actividad</p>
            )}
            {pista && (
              <div className="rounded-2xl bg-beige-serenidad px-4 py-3">
                <p className="m-0 mb-1 text-base font-semibold text-tinta-suave">Una pista</p>
                <p className="m-0">{pista}</p>
              </div>
            )}
            <ul className="m-0 p-0 list-none grid gap-2.5">
              {consejos.map((a) => (
                <li key={a} className="flex items-start gap-2.5">
                  <span className="mt-2 w-2 h-2 shrink-0 rounded-full" style={{ background: tema.fuerte }} aria-hidden="true" />
                  {a}
                </li>
              ))}
            </ul>
            {porEtapa.length > 0 && (
              <div className="rounded-2xl bg-fila-fria px-4 py-3 grid gap-1.5">
                <p className="m-0 text-base font-semibold text-tinta-suave">{etapas.length ? "Para su etapa" : "Según la etapa"}</p>
                {porEtapa.map((a) => (
                  <p key={a.etapa} className="m-0">
                    {!etapas.length && <strong className="font-semibold">{nivelCognitivoLabel[a.etapa]}: </strong>}
                    {etapas.length ? a.texto.charAt(0).toUpperCase() + a.texto.slice(1) : a.texto}
                  </p>
                ))}
              </div>
            )}
            {/* Después de los consejos: Clara, con el contexto de este paso. */}
            {conClara && <ClaraActividad
              quien={participante ? "participante" : "familia"}
              large={large}
              contexto={{
                titulo: datos.titulo,
                codigo: guion.codigo,
                modulo: datos.modulo,
                frase: guion.frase,
                guion,
                escena: enVista,
                paso: escena ? { n: Math.min(idx, escenas.length - 1) + 1, de: escenas.length } : null,
                respuestas,
                aMano: aTenerAMano(guion).map((i) => i.texto),
                ayuda: consejos,
                ayudaEtapa: porEtapa.map((a) => a.texto),
                indicacion: datos.indicacionIndividual,
                porQue: datos.sabiasQue,
              }}
            />}
          </div>
        </Hoja>
      )}

      {panel === "parar" && (
        <Hoja titulo="Paremos acá" tono="alerta" onClose={() => setPanel(null)}>
          <p className="m-0 text-[17px] leading-relaxed text-tinta">Si hay dolor, mareo, falta de aire o no se siente bien, paren y descansen. No insistan.</p>
          <div className="mt-4 rounded-2xl bg-alerta border border-alerta-borde px-4 py-3.5 text-alerta-texto text-[16px] leading-snug">
            <strong>Urgente:</strong> dolor en el pecho, desmayo, mucha falta de aire o un síntoma súbito.
            <div className="mt-3 flex flex-wrap gap-2">
              {rutaEmergencia && (
                <Link to={rutaEmergencia} className="inline-flex items-center min-h-11 px-4 rounded-full bg-semaforo-rojo text-white font-bold no-underline hover:bg-alerta-texto">
                  Pedir ayuda ahora
                </Link>
              )}
              <a href="tel:911" className="inline-flex items-center min-h-11 px-4 rounded-full border-[1.5px] border-alerta-texto/40 bg-white text-alerta-texto font-bold no-underline">
                Llamar al 911
              </a>
            </div>
          </div>
          <div className="mt-5 grid gap-2.5">
            <button
              type="button"
              onClick={() => {
                // Paran: van directo al final, a contar cómo les fue.
                setPanel(null);
                setParadaAntes(true);
                setIdx(escenas.length - 1);
              }}
              className="min-h-[54px] rounded-full border-0 bg-verde-profundo text-white font-semibold text-[17px] cursor-pointer hover:bg-tinta"
            >
              Terminar la actividad
            </button>
            <button
              type="button"
              onClick={() => setPanel(null)}
              className="min-h-[54px] rounded-full border-[1.5px] border-borde bg-white text-tinta font-semibold text-[17px] cursor-pointer hover:border-verde-serenidad"
            >
              Ya pasó, seguir
            </button>
          </div>
        </Hoja>
      )}
      {panel === "salir" && (
        <Hoja titulo="¿Salir de la actividad?" onClose={() => setPanel(null)}>
          <p className="m-0 text-[17px] leading-relaxed text-tinta">Esta actividad no guarda el avance: si salís ahora, la próxima vez empieza desde el principio.</p>
          <div className="mt-5 grid gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPanel(null);
                salirYa();
              }}
              className="min-h-[54px] rounded-full border-0 bg-verde-profundo text-white font-semibold text-[17px] cursor-pointer hover:bg-tinta"
            >
              Salir de la actividad
            </button>
            <button
              type="button"
              onClick={() => setPanel(null)}
              className="min-h-[54px] rounded-full border-[1.5px] border-borde bg-white text-tinta font-semibold text-[17px] cursor-pointer hover:border-verde-serenidad"
            >
              Seguir con la actividad
            </button>
          </div>
        </Hoja>
      )}
    </SesionContexto.Provider>
  );
}
