import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cuidadosQueAplican, nombrePila, opcionDe, plantilla, puedeSeguir, valorLista, valorUno, type Escena, type PasoGuia } from "../../lib/sesiones";
import { escenaDeTurno, etiquetaSiguiente, turnosDe, type PreguntaTurno, type Turno } from "../../lib/sesiones/tresPantallas";
import { tipoNutricion } from "../../lib/sesiones/aCasa";
import { Icono } from "./Icono";
import { NivelTitulo, Nota, Pie, Titulo } from "./comun";
import { EnGrupo, useSesion, useTam } from "./contexto";
import { DibujoMomento } from "./Momentos";
import { MaterialDeApoyo } from "../ui/ResourceDetailView";
import { Cierre, Mision, Repaso, VistaEscena } from "./Escenas";
import { Recuerdo } from "./EscenasCasa";

// Las tres pantallas de una actividad (lib/sesiones/tresPantallas.ts):
// alistarse, manos a la obra y cómo nos fue. Sin tarjetas de más: títulos,
// aire y una sola cosa grande a la vez.

type De<T extends Escena["tipo"]> = Extract<Escena, { tipo: T }>;
type Grupo = De<"grupo">;

const enlace = "self-start border-0 bg-transparent p-0 min-h-11 inline-flex items-center font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
const pastilla = "inline-flex items-center gap-2 min-h-12 px-4 rounded-full border-[1.5px] border-borde bg-white font-semibold text-tinta cursor-pointer hover:border-verde-serenidad";

// ─── Elegir, y que quede chico al elegir ───
// Las opciones ocupan lugar solo mientras hacen falta; después, una línea
// con lo elegido y «Cambiar».
function useEleccion(elegir: De<"elegir">[]) {
  const { respuestas } = useSesion();
  const [listas, setListas] = useState<string[]>(() => elegir.filter((e) => puedeSeguir(e, respuestas)).map((e) => e.clave));
  const abierta = elegir.find((e) => !listas.includes(e.clave)) ?? null;
  const valor = abierta ? valorUno(respuestas, abierta.clave) : null;
  const previo = useRef<{ clave: string | null; valor: string | null }>({ clave: null, valor: null });
  useEffect(() => {
    const clave = abierta?.clave ?? null;
    const cambio = previo.current.clave === clave && previo.current.valor !== valor;
    previo.current = { clave, valor };
    // «Otra» se escribe: se cierra con el botón, no a la primera letra.
    if (clave && cambio && valor && valor !== "otra") setListas((xs) => [...xs, clave]);
  }, [abierta?.clave, valor]);
  return {
    abierta,
    falta: elegir.some((e) => !puedeSeguir(e, respuestas)),
    cerrar: () => abierta && setListas((xs) => [...xs, abierta.clave]),
    cambiar: (clave: string) => setListas((xs) => xs.filter((x) => x !== clave)),
  };
}

function Elegida({ e, onCambiar }: { e: De<"elegir">; onCambiar: () => void }) {
  const { guion, respuestas, tema } = useSesion();
  const t = useTam();
  const o = opcionDe(guion, e.clave, valorUno(respuestas, e.clave) ?? "", respuestas);
  return (
    <p className={`m-0 flex items-center gap-3 text-tinta ${t.cuerpo}`}>
      {o && <Icono nombre={o.icono} className="w-9 h-9 shrink-0 text-tinta" relleno={tema.relleno} />}
      <span className="flex-1 min-w-0 font-semibold leading-snug">{o?.texto}</span>
      <button type="button" onClick={onCambiar} aria-label={`Cambiar: ${e.titulo}`} className={`shrink-0 ${enlace} ${t.chico}`}>
        Cambiar
      </button>
    </p>
  );
}

function Fila({ icono, children }: { icono: Parameters<typeof Icono>[0]["nombre"]; children: ReactNode }) {
  const { tema } = useSesion();
  const t = useTam();
  return (
    <li className={`flex items-center gap-3.5 leading-snug text-tinta ${t.cuerpo}`}>
      <Icono nombre={icono} className="w-10 h-10 shrink-0 text-tinta" relleno={tema.relleno} />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

// ─── 1. Alistarse ───
export function Alistarse({ e }: { e: Grupo }) {
  const { guion, datos, respuestas, participante, mapa } = useSesion();
  const t = useTam();
  const elegir = e.partes.filter((p): p is De<"elegir"> => p.tipo === "elegir");
  const { abierta, falta, cerrar, cambiar } = useEleccion(elegir);
  const cuidados = e.partes.filter((p): p is De<"cuidados"> => p.tipo === "cuidados");
  const antes = e.partes.find((p): p is De<"antes"> => p.tipo === "antes");
  // Cómo hacerlo hoy, según lo que se eligió: justo debajo.
  const segun = e.partes.filter((p): p is De<"consigna"> => p.tipo === "consigna" && !!p.si && elegir.some((x) => x.clave === p.si!.clave));
  const pasos = e.partes.filter((p): p is De<"pasos"> => p.tipo === "pasos");
  const otras = e.partes.filter((p) => !["elegir", "cuidados", "antes", "pasos"].includes(p.tipo) && !segun.includes(p as De<"consigna">));
  const quien = nombrePila(datos.nombre);
  const nutricion = tipoNutricion(guion.codigo);
  // Si después sigue la familia sola (cocinar), no hay a quién llamar.
  const llamar = !participante && mapa[1].momento !== "vos";
  // Un solo renglón sin nada que alcanzar es un consejo; varios, una lista.
  const enLista = !!antes && (!!antes.aMano || antes.items.length > 1);
  const consejo = enLista ? antes!.consejo : antes?.items[0];
  const bloque = "mt-7 flex flex-col";
  const sub = `m-0 mb-3 font-semibold text-tinta ${t.cuerpo}`;
  const escribiendo = !!abierta && valorUno(respuestas, abierta.clave) === "otra";
  const boton = abierta && falta && !escribiendo ? "Elegí para empezar" : escribiendo ? "Listo" : llamar ? (quien && quien.length <= 9 ? `Llamá a ${quien} y empiecen` : "Empezar") : nutricion === "cocinar" ? "Empezar a cocinar" : "Empezar";
  return (
    <>
      <Titulo>{datos.titulo}</Titulo>
      <p className={`m-0 mt-2 leading-snug text-tinta-suave ${t.cuerpo}`}>{guion.frase}</p>
      {datos.indicacionIndividual && (
        <p className={`m-0 mt-5 rounded-2xl bg-verde-tenue px-4 py-3 text-tinta ${t.chico}`}>
          <strong>Indicación de {participante ? "tu" : "su"} equipo:</strong> {datos.indicacionIndividual}
        </p>
      )}
      <NivelTitulo.Provider value="h2">
        {cuidados.map((c) => {
          const conPerfil = datos.modulo === "nutricion" && !!datos.nutricion;
          const items = conPerfil ? cuidadosQueAplican(c.items, datos.nutricion) : c.items;
          return (
            <section key={c.titulo} className={bloque}>
              <h2 className={sub}>{c.titulo}</h2>
              {c.nota && !conPerfil && <Nota className="-mt-2 mb-3">{c.nota}</Nota>}
              <ul className="m-0 p-0 list-none grid gap-3">
                {items.map((it) => (
                  <Fila key={it.texto} icono={it.icono}>
                    {it.texto}
                  </Fila>
                ))}
              </ul>
            </section>
          );
        })}
        {elegir.length > 0 && (
          <div className={`${bloque} gap-3`}>
            {elegir.map((x) => {
              if (x === abierta)
                return (
                  <EnGrupo.Provider key={x.clave} value={true}>
                    <div className="flex flex-col">
                      <VistaEscena e={x} />
                    </div>
                  </EnGrupo.Provider>
                );
              // Las que siguen aparecen al resolver la de antes.
              if (!puedeSeguir(x, respuestas)) return null;
              return (
                <div key={x.clave}>
                  <h2 className={`m-0 mb-1 font-semibold text-tinta-tenue ${t.ceja}`}>{x.titulo}</h2>
                  <Elegida e={x} onCambiar={() => cambiar(x.clave)} />
                  {segun
                    .filter((s) => s.si!.clave === x.clave)
                    .map((s) => (
                      <p key={s.texto} className={`ses-sube m-0 mt-2 rounded-2xl bg-verde-tenue px-4 py-3 leading-snug text-tinta ${t.cuerpo}`}>
                        {plantilla(s.texto, guion, respuestas)}
                      </p>
                    ))}
                </div>
              );
            })}
          </div>
        )}
        {enLista && antes!.items.length > 0 && (
          <section className={bloque}>
            <h2 className={sub}>Tené a mano</h2>
            <ul className="m-0 p-0 list-none grid gap-3">
              {antes!.items.map((it) => (
                <Fila key={it.texto} icono={it.icono}>
                  {it.texto}
                </Fila>
              ))}
            </ul>
          </section>
        )}
        {pasos.map((p) => (
          <section key={p.titulo} className={bloque}>
            <h2 className={sub}>{p.titulo}</h2>
            {p.nota && <Nota className="-mt-2 mb-3">{p.nota}</Nota>}
            <ListaPasos pasos={p.pasos} />
          </section>
        ))}
        <EnGrupo.Provider value={true}>
          {otras.map((x, i) => (
            <div key={i} className={bloque}>
              <VistaEscena e={x} />
            </div>
          ))}
        </EnGrupo.Provider>
      </NivelTitulo.Provider>
      {antes && (
        <div className="mt-7 pt-5 border-t border-borde-suave grid gap-3">
          <p className={`m-0 flex items-center gap-3.5 leading-snug text-tinta-suave ${t.cuerpo}`}>
            <span className="shrink-0 w-10 flex justify-center text-verde-profundo">
              <DibujoMomento m="mesa" className="w-7 h-7" />
            </span>
            <span className="sr-only">El teléfono: </span>
            {antes.telefono}
          </p>
          {consejo && (
            <p className={`m-0 flex items-center gap-3.5 leading-snug text-tinta-suave ${t.cuerpo}`}>
              <Icono nombre={consejo.icono} className="w-8 h-8 mx-1 shrink-0 text-tinta-suave" relleno="#fff" />
              {consejo.texto}
            </p>
          )}
        </div>
      )}
      {llamar && guion.invitacion && (
        <p className={`m-0 mt-6 leading-snug text-tinta-suave ${t.cuerpo}`}>
          Para invitar: <span className="font-serif italic text-tinta">«{guion.invitacion}»</span>
        </p>
      )}
      <Pie etiqueta={boton} habilitado={!abierta || puedeSeguir(abierta, respuestas)} onClick={abierta ? cerrar : undefined} />
    </>
  );
}

const pasosVisibles = (pasos: PasoGuia[], r: Parameters<typeof valorUno>[0]) => pasos.filter((p) => !p.si || p.si.es.includes(valorUno(r, p.si.clave) ?? ""));

// Los pasos, todos a la vista y en letra grande (con las manos ocupadas).
function ListaPasos({ pasos }: { pasos: PasoGuia[] }) {
  const { guion, respuestas, tema } = useSesion();
  const t = useTam();
  return (
    <ol className="m-0 p-0 list-none grid gap-5">
      {pasosVisibles(pasos, respuestas).map((p, i) => (
        <li key={i} className="flex items-start gap-4">
          <span className="relative shrink-0 w-14 h-14 rounded-full flex items-center justify-center" style={{ background: tema.claro }}>
            <Icono nombre={p.icono} className="w-9 h-9 text-tinta" relleno="#fff" />
            <span className="absolute -top-1 -left-1 w-6 h-6 rounded-full bg-verde-profundo text-white text-[15px] font-semibold flex items-center justify-center" aria-hidden="true">
              {i + 1}
            </span>
          </span>
          <span className="min-w-0">
            <span className={`block font-semibold text-tinta-tenue ${t.ceja}`}>{p.titulo}</span>
            <span className={`block leading-snug text-tinta ${t.cuerpo}`}>{plantilla(p.texto, guion, respuestas)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

// ─── 2. Manos a la obra ───

// Lo que hay que hacer antes de preguntar, en una línea.
function Intro({ partes }: { partes: (De<"consigna"> | De<"cuidados">)[] }) {
  const { guion, respuestas, tema } = useSesion();
  const t = useTam();
  return (
    <>
      {partes.map((c) =>
        c.tipo === "consigna" ? (
          <p key={c.texto} className={`m-0 mb-5 flex items-center gap-3.5 leading-snug text-tinta ${t.cuerpo}`}>
            <Icono nombre={c.icono ?? "estrella"} className="w-11 h-11 shrink-0 text-tinta" relleno={tema.relleno} />
            <span className="min-w-0">
              {plantilla(c.texto, guion, respuestas)}
              {c.nota && <span className={`block text-tinta-suave ${t.chico}`}>{plantilla(c.nota, guion, respuestas)}</span>}
            </span>
          </p>
        ) : (
          <div key={c.titulo} className="mb-6">
            <p className={`m-0 mb-2 font-semibold text-tinta ${t.cuerpo}`}>{c.titulo}</p>
            <ul className="m-0 p-0 list-none grid gap-3">
              {c.items.map((it) => (
                <Fila key={it.texto} icono={it.icono}>
                  {it.texto}
                </Fila>
              ))}
            </ul>
          </div>
        ),
      )}
    </>
  );
}

// La pregunta, lo más grande de la pantalla. La ayuda, a un toque.
function PreguntaGrande({ q }: { q: PreguntaTurno }) {
  const { guion, respuestas, participante, tema } = useSesion();
  const t = useTam();
  const [i, setI] = useState(0);
  const [ayuda, setAyuda] = useState(false);
  const [cuenta, setCuenta] = useState(0);
  const tx = (x: string) => plantilla(x, guion, respuestas);
  const frases = [q.frase, ...q.otras];
  const frase = tx(frases[i]);
  return (
    <div className="flex flex-col">
      {!participante && (
        <p className={`m-0 mb-2 font-semibold ${t.ceja}`} style={{ color: tema.tinta }}>
          {/rato/i.test(q.titulo) ? `${q.titulo}, decile` : frase.trim().endsWith("?") ? "Preguntale" : "Decile"}
        </p>
      )}
      <div aria-live="polite">
        <Titulo key={i} className="ses-sube !leading-snug [text-wrap:balance]">
          {participante ? frase : `«${frase}»`}
        </Titulo>
      </div>
      {!participante && q.nota && <Nota className="mt-3">{tx(q.nota)}</Nota>}
      {(frases.length > 1 || (q.siNo && !participante)) && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          {q.siNo && !participante && !ayuda && (
            <button type="button" onClick={() => setAyuda(true)} className={`${pastilla} ${t.chico}`}>
              Si no responde
            </button>
          )}
          {frases.length > 1 && (
            <button type="button" onClick={() => setI((k) => (k + 1) % frases.length)} className={`${pastilla} ${t.chico}`}>
              {participante ? "Otra forma" : frase.trim().endsWith("?") ? "Preguntar de otra forma" : "Decirlo de otra forma"}
            </button>
          )}
        </div>
      )}
      {ayuda && q.siNo && (
        <p role="status" className={`ses-sube m-0 mt-4 rounded-2xl bg-beige-serenidad px-4 py-3 leading-snug text-tinta first-letter:uppercase ${t.cuerpo}`}>
          {tx(q.siNo)}
        </p>
      )}
      {q.contar && (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setCuenta((n) => n + 1)}
            className={`min-h-14 px-5 inline-flex items-center gap-2 rounded-2xl border-0 bg-verde-profundo text-white font-semibold cursor-pointer hover:bg-tinta ${t.chico}`}
          >
            <Icono nombre="estrella" className="w-6 h-6" relleno="#f4c372" />
            {q.contar}
          </button>
          <span className={`text-tinta ${t.chico}`} aria-live="polite">
            {cuenta === 0 ? "Opcional: para festejar cada vez." : `Van ${cuenta}`}
          </span>
        </div>
      )}
    </div>
  );
}

function MaterialPlegado({ e }: { e: De<"material"> }) {
  const { datos, large } = useSesion();
  const t = useTam();
  const [abierto, setAbierto] = useState(false);
  if (!datos.extras) return null;
  return (
    <div className="mt-5">
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)} className={`${pastilla} ${t.chico}`}>
        {abierto ? "Ocultar" : e.titulo}
      </button>
      {abierto && (
        <div className="ses-sube mt-3">
          {e.nota && <Nota className="mb-3">{e.nota}</Nota>}
          <MaterialDeApoyo extras={datos.extras} large={large} />
        </div>
      )}
    </div>
  );
}

// Un paso solo, en grande: cuando hay que ir recordándoselos de a uno.
function PasoSolo({ paso, n, de }: { paso: PasoGuia; n: number; de: number }) {
  const { guion, respuestas, tema } = useSesion();
  const t = useTam();
  return (
    <div className="flex flex-col items-center text-center pt-2">
      <span className="ses-sube w-36 h-36 rounded-full flex items-center justify-center" style={{ background: `radial-gradient(circle at 35% 30%, #fff 0%, ${tema.claro} 75%)` }}>
        <Icono nombre={paso.icono} className="w-[62%] h-[62%] text-tinta" relleno="#fff" />
      </span>
      <p className={`m-0 mt-5 font-semibold text-tinta-tenue ${t.ceja}`}>
        Paso {n} de {de}
      </p>
      <Titulo className="mt-1">{paso.titulo}</Titulo>
      <p className={`m-0 mt-3 max-w-md leading-snug text-tinta ${t.grande}`}>{plantilla(paso.texto, guion, respuestas)}</p>
    </div>
  );
}

type Vista = { turno: Turno; paso?: number; pasos?: PasoGuia[] };

export function Juntos({ e }: { e: Grupo }) {
  const { guion, datos, respuestas, responder, siguiente, enfocar, puntos, participante, ultimaDeHacer } = useSesion();
  const t = useTam();
  const conMaterial = !!datos.extras;
  const { tema, turnos } = useMemo(() => {
    const x = turnosDe(e.partes);
    const quedan = x.turnos
      // A la propia persona no se le dice una frase de ejemplo («Esta es Ana…»).
      .map((u) => (participante && u.pregunta && !u.pregunta.frase.trim().endsWith("?") && /ejemplo/i.test(u.pregunta.nota ?? "") ? { ...u, pregunta: undefined } : u))
      .filter((u) => (u.foco?.tipo !== "material" || conMaterial) && (u.intro.length > 0 || u.pregunta || u.foco));
    return { tema: x.tema, turnos: quedan.length ? quedan : x.turnos };
  }, [e.partes, participante, conMaterial]);
  const { abierta, cerrar, cambiar } = useEleccion(tema);
  // Vida diaria: de a un paso si hay que recordárselos; si no, todos juntos.
  const nivel = valorUno(respuestas, "nivel_ayuda");
  const puedeDeAUno = datos.modulo === "vida_diaria" || guion.codigo.startsWith("VID-");
  const [deAUno, setDeAUno] = useState(puedeDeAUno && nivel !== null && nivel !== "sin_ayuda");
  const vistas: Vista[] = turnos.flatMap((turno): Vista[] => {
    if (!deAUno || turno.foco?.tipo !== "pasos") return [{ turno }];
    const pasos = pasosVisibles(turno.foco.pasos, respuestas);
    return pasos.map((_, i) => ({ turno, paso: i, pasos }));
  });
  // Al volver desde el cierre, siguen donde estaban.
  const memoria = `${e.partes[0].tipo}:${e.partes.length}:${e.partes[0].tipo === "elegir" ? e.partes[0].clave : ""}:${nivel ?? ""}`;
  const [k, setK] = useState(() => Math.min(puntos.current[memoria] ?? 0, Math.max(0, vistas.length - 1)));
  const vista = vistas[Math.min(k, vistas.length - 1)];
  const { turno } = vista;
  const raiz = useRef<HTMLDivElement>(null);
  const montada = useRef(false);

  // Cada turno: arriba de todo y con el foco en su título.
  useEffect(() => {
    puntos.current[memoria] = k;
    if (!montada.current) {
      montada.current = true;
      return;
    }
    window.scrollTo(0, 0);
    document.querySelector("[data-sesion-scroll]")?.scrollTo(0, 0);
    const titulo = raiz.current?.querySelector<HTMLElement>("[data-turno] h1, [data-turno] h2");
    titulo?.setAttribute("tabindex", "-1");
    if (titulo) titulo.style.outline = "none";
    titulo?.focus({ preventScroll: true });
  }, [k, abierta?.clave, deAUno, memoria, puntos]);

  // Lo que tienen delante: para «Escuchar», la pista de «Ayuda» y Clara.
  useEffect(() => {
    if (abierta) enfocar(abierta);
    else if (vista.pasos) enfocar({ tipo: "pasos", titulo: `Paso ${vista.paso! + 1}`, pasos: [vista.pasos[vista.paso!]] });
    else enfocar(escenaDeTurno(turno));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta?.clave, k, deAUno, e]);

  // Las preguntas que salieron quedan anotadas, para el álbum.
  const carta = abierta ? undefined : turno.pregunta?.carta;
  useEffect(() => {
    if (!carta) return;
    const ya = valorLista(respuestas, carta.clave);
    if (!ya.includes(carta.id)) responder(carta.clave, [...ya, carta.id]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carta?.clave, carta?.id]);

  const ultimo = k >= vistas.length - 1;
  const atras = k > 0 ? () => setK(k - 1) : undefined;
  // Lo que sigue usa lo que se elige o se ordena acá; y ordenar una lista
  // pide haberla armado. «Terminamos» está siempre, sin completar nada.
  const proximo = vistas[k + 1]?.turno;
  const foco = turno.foco;
  const falta =
    !ultimo &&
    !!foco &&
    (((foco.tipo === "elegir" || foco.tipo === "ordenar") && !puedeSeguir(foco, respuestas)) ||
      (foco.tipo === "lista" && proximo?.foco?.tipo === "ordenar" && !!proximo.foco.desde && valorLista(respuestas, foco.clave).length < Math.max(1, proximo.foco.minimo)));
  const etiqueta = vista.pasos && !ultimo ? "El que sigue" : ultimo && !ultimaDeHacer ? "Lo que sigue" : etiquetaSiguiente(turno, ultimo ? undefined : proximo);
  const soloIntro = !turno.pregunta && !turno.foco;
  const [principal, ...resto] = turno.intro;

  return (
    <div ref={raiz} className="flex-1 flex flex-col sm:justify-center">
      {tema.some((x) => x !== abierta && puedeSeguir(x, respuestas)) && (
        <div className="mb-6 pb-3 border-b border-borde-suave grid gap-1">
          {tema.map((x) => (x === abierta || !puedeSeguir(x, respuestas) ? null : <Elegida key={x.clave} e={x} onCambiar={() => { cambiar(x.clave); setK(0); }} />))}
        </div>
      )}
      {abierta ? (
        <EnGrupo.Provider value={true}>
          <div data-turno="" className="flex flex-col">
            <VistaEscena e={abierta} />
          </div>
        </EnGrupo.Provider>
      ) : (
        <div data-turno="" key={k} className="flex flex-col">
          {soloIntro && principal?.tipo === "consigna" ? (
            // Un turno que es solo hacer algo: la consigna, en grande.
            <>
              <VistaConsigna c={principal} />
              {resto.length > 0 && (
                <div className="mt-6">
                  <Intro partes={resto} />
                </div>
              )}
            </>
          ) : (
            <Intro partes={turno.intro} />
          )}
          {turno.pregunta && <PreguntaGrande q={turno.pregunta} />}
          {vista.pasos ? (
            <PasoSolo paso={vista.pasos[vista.paso!]} n={vista.paso! + 1} de={vista.pasos.length} />
          ) : turno.foco?.tipo === "pasos" ? (
            <>
              <Titulo className="mb-5">{turno.foco.titulo}</Titulo>
              {turno.foco.nota && <Nota className="-mt-3 mb-5">{turno.foco.nota}</Nota>}
              <ListaPasos pasos={turno.foco.pasos} />
            </>
          ) : turno.foco ? (
            <EnGrupo.Provider value={true}>
              <NivelTitulo.Provider value={turno.pregunta ? "h2" : "h1"}>
                <div className={`flex flex-col ${turno.pregunta ? "mt-7" : ""}`}>
                  <VistaEscena e={turno.foco} />
                </div>
              </NivelTitulo.Provider>
            </EnGrupo.Provider>
          ) : null}
          {turno.material && <MaterialPlegado e={turno.material} />}
          {puedeDeAUno && turno.foco?.tipo === "pasos" && (
            <button
              type="button"
              onClick={() => {
                setDeAUno((v) => !v);
                setK(0);
              }}
              className={`mt-6 !self-center ${enlace} ${t.chico}`}
            >
              {deAUno ? "Ver todos los pasos" : "Ver los pasos de a uno"}
            </button>
          )}
        </div>
      )}
      {abierta ? (
        <Pie etiqueta={valorUno(respuestas, abierta.clave) === "otra" || puedeSeguir(abierta, respuestas) ? "Seguir" : "Elegí para seguir"} habilitado={puedeSeguir(abierta, respuestas)} onClick={cerrar} />
      ) : (
        <Pie
          etiqueta={etiqueta === "Terminamos" && participante ? "Terminé" : etiqueta}
          habilitado={!falta}
          onClick={ultimo ? siguiente : () => setK(k + 1)}
          onAtras={atras}
          secundaria={ultimo || !ultimaDeHacer ? undefined : { etiqueta: participante ? "Terminé" : "Terminamos", onClick: siguiente }}
        />
      )}
    </div>
  );
}

// Una indicación sola, en grande.
function VistaConsigna({ c }: { c: De<"consigna"> }) {
  return (
    <EnGrupo.Provider value={true}>
      <VistaEscena e={c} />
    </EnGrupo.Provider>
  );
}

// Lo que guía la app (un ritmo, un tiempo, la música), con su consigna.
export function ConConsigna({ e }: { e: Grupo }) {
  const elegir = useMemo(() => e.partes.filter((p): p is De<"elegir"> => p.tipo === "elegir"), [e.partes]);
  const { abierta, cerrar, cambiar } = useEleccion(elegir);
  const { respuestas } = useSesion();
  const k = e.partes.findIndex((p) => !["consigna", "elegir", "cuidados"].includes(p.tipo));
  const intro = e.partes.slice(0, k).filter((p): p is De<"consigna"> | De<"cuidados"> => p.tipo === "consigna" || p.tipo === "cuidados");
  const cola = e.partes.slice(k + 1).filter((p): p is De<"consigna"> => p.tipo === "consigna");
  if (abierta)
    return (
      <>
        <EnGrupo.Provider value={true}>
          <VistaEscena e={abierta} />
        </EnGrupo.Provider>
        <Pie etiqueta={puedeSeguir(abierta, respuestas) ? "Seguir" : "Elegí para seguir"} habilitado={puedeSeguir(abierta, respuestas)} onClick={cerrar} />
      </>
    );
  return (
    <>
      {elegir.length > 0 && (
        <div className="mb-5 pb-3 border-b border-borde-suave grid gap-1">
          {elegir.map((x) => (
            <Elegida key={x.clave} e={x} onCambiar={() => cambiar(x.clave)} />
          ))}
        </div>
      )}
      <Intro partes={intro} />
      {cola.length > 0 && <Intro partes={cola} />}
      <VistaEscena e={e.partes[k]} />
    </>
  );
}

// ─── 3. Cómo nos fue ───
// Una pantalla y un toque: lo que armaron, el álbum si quieren, y si la
// pudieron hacer. «Sí» marca también la vez de la semana.
export function ComoNosFue({ e }: { e: Grupo }) {
  const { paradaAntes, respuestas, guion, guardarRecuerdo } = useSesion();
  const cierre = e.partes.find((p): p is De<"cierre"> => p.tipo === "cierre");
  if (!cierre) return null;
  const repaso = e.partes.find((p): p is De<"repaso"> => p.tipo === "repaso");
  const recuerdo = e.partes.find((p): p is De<"recuerdo"> => p.tipo === "recuerdo");
  const mision = e.partes.find((p): p is De<"mision"> => p.tipo === "mision");
  // Cómo se siente ya lo pregunta el cierre de los ejercicios.
  const sentir = guion.ejercicio ? undefined : e.partes.find((p) => p.tipo === "sentir");
  const algo = repaso?.partes.some((p) => valorUno(respuestas, p.clave) || valorLista(respuestas, p.clave).length);
  const extras = paradaAntes ? null : (
    <EnGrupo.Provider value={true}>
      <NivelTitulo.Provider value="h2">
        {repaso && algo && (
          <div>
            <Repaso e={repaso} />
          </div>
        )}
        {recuerdo && guardarRecuerdo && <Recuerdo e={recuerdo} plegado />}
        {mision && mision.veces > 1 && <Mision e={mision} chica />}
        {sentir && <VistaEscena e={sentir} />}
      </NivelTitulo.Provider>
    </EnGrupo.Provider>
  );
  return <Cierre e={cierre} extras={extras} compacto />;
}
