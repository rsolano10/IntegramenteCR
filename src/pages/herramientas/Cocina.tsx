import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { ClaraDice } from "../../components/clara/ClaraDice";
import { EscenaHerramienta } from "../../components/herramientas/Escena";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { EnlaceComida } from "./Herramientas";
import { useMyPatient } from "../../lib/useMyPatient";
import { useParaMi } from "../../lib/useParaMi";
import { nombrePila } from "../../lib/sesiones";
import { listaCompras } from "../../lib/nutricion";
import { rutaHerramientas } from "../../lib/herramientas";
import { FRECUENTES, esHoyDelMenu, sumarIngredientes } from "../../lib/cocina";
import { fotoChica } from "../../lib/fotoChica";
import { pedirNutricionIA, useMenusSemana, useRecetasIA, type RecetaIA } from "../../lib/useNutricion";

// La cocina de Clara (Herramientas): Clara propone 2 o 3 comidas con lo que
// hay en casa, por foto o lista, cuidando las indicaciones de la persona. El
// servidor (nutricion-ia) pone las barreras: alergias, texturas y los casos
// en que solo puede la nutricionista. Más abajo, el menú que ella aprobó y
// la lista de compras. Nunca se muestran calorías.

const h2 = "m-0 font-serif font-normal text-[25px] leading-tight text-tinta";
const enlace = "min-h-11 border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
const fecha = (iso: string) => new Date(iso.length > 10 ? iso : `${iso}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "long" });

type ParaLista = { titulo: string; ingredientes: string[] };
interface ListaLocal {
  recetas: ParaLista[];
  hechos: string[];
}
const VACIA: ListaLocal = { recetas: [], hechos: [] };

// La lista de compras vive en este teléfono (no es un dato de salud).
function useListaLocal(pid: string | undefined) {
  const [l, setL] = useState<ListaLocal>(VACIA);
  useEffect(() => {
    if (!pid) return;
    try {
      setL((JSON.parse(localStorage.getItem(`lista-compras:${pid}`) ?? "null") as ListaLocal | null) ?? VACIA);
    } catch {
      setL(VACIA);
    }
  }, [pid]);
  const guardar = (n: ListaLocal) => {
    setL(n);
    if (pid) localStorage.setItem(`lista-compras:${pid}`, JSON.stringify(n));
  };
  return [l, guardar] as const;
}

export function Cocina({ participante = false }: { participante?: boolean }) {
  const { data: paciente, isPending } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const nombre = nombrePila(paciente?.nombre);
  const [lista, setLista] = useListaLocal(paciente?.id);

  if (isPending) return <p className="m-0 text-base text-tinta-tenue">Cargando…</p>;
  if (!paciente) return null;

  const enLista = (titulo: string) => lista.recetas.some((r) => r.titulo === titulo);
  const alternar = (r: ParaLista) =>
    setLista({ ...lista, recetas: enLista(r.titulo) ? lista.recetas.filter((x) => x.titulo !== r.titulo) : [...lista.recetas, { titulo: r.titulo, ingredientes: r.ingredientes }] });

  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <BotonVolver respaldo={rutaHerramientas(participante)} />
        <header className="overflow-hidden rounded-[28px] border border-[#ecd9ae] bg-white shadow-elevada">
          <div className="h-[170px] overflow-hidden sm:h-[230px]">
            <EscenaHerramienta id="cocina" />
          </div>
          <div className="px-5 pb-5 pt-4 sm:px-7">
            <h1 className="m-0 font-serif text-[31px] font-normal leading-tight text-tinta sm:text-[38px]">La cocina de Clara</h1>
            <p className="m-0 mt-1 text-[17px] leading-relaxed text-tinta-suave">Ideas ricas y sencillas con lo que ya tienen en casa.</p>
          </div>
        </header>
      </div>

      <PermisoCocina>
        <PedirIdeas patientId={paciente.id} para={vos ? "vos" : (nombre ?? "la persona que acompañás")} enLista={enLista} onLista={alternar} />
      </PermisoCocina>

      <Menu patientId={paciente.id} enLista={enLista} onLista={alternar} />
      <Compras lista={lista} onCambiar={setLista} />
      <EnlaceComida participante={participante} />
    </div>
  );
}

const PENSANDO = ["Estoy viendo qué tienen…", "Revisando las indicaciones de alimentación…", "Eligiendo ideas sencillas…", "Ya casi, escribiendo los pasos…"];

function PedirIdeas({ patientId, para, enLista, onLista }: { patientId: string; para: string; enLista: (t: string) => boolean; onLista: (r: ParaLista) => void }) {
  const qc = useQueryClient();
  const { data: pedidos } = useRecetasIA(patientId);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [llegaron, setLlegaron] = useState(false);
  const camara = useRef<HTMLInputElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const mostrados = (pedidos ?? []).filter((p) => p.estado === "mostrada" && p.recetas.length > 0);
  const [ultimo, ...anteriores] = mostrados;

  // Cuando llegan las ideas, se va a ellas (también el lector de pantalla).
  useEffect(() => {
    if (!llegaron || !titulo.current) return;
    titulo.current.focus({ preventScroll: true });
    titulo.current.scrollIntoView({ block: "start" });
    setLlegaron(false);
  }, [llegaron]);

  const alternar = (x: string) => setElegidos((e) => (e.includes(x) ? e.filter((y) => y !== x) : [...e, x]));
  const sumarTexto = () => {
    setElegidos((e) => sumarIngredientes(e, texto));
    setTexto("");
  };

  async function pedir(foto?: File) {
    // Lo que quedó escrito sin sumar también cuenta.
    const ingredientes = sumarIngredientes(elegidos, texto);
    if (!foto && !ingredientes.length) return;
    setElegidos(ingredientes);
    setTexto("");
    setAviso("");
    setCargando(true);
    try {
      const r = await pedirNutricionIA({ accion: "refri", patientId, ingredientes, foto: foto ? await fotoChica(foto) : undefined });
      if (r.estado === "ok") {
        await qc.invalidateQueries({ queryKey: ["recetas-ia", patientId] });
        setElegidos([]);
        setLlegaron(true);
      } else setAviso(r.aviso ?? "No pude preparar las ideas. Probá de nuevo en un rato.");
    } catch {
      setAviso("No pude abrir esa foto. Probá con otra o elegí de la lista.");
    } finally {
      setCargando(false);
    }
  }

  const propios = elegidos.filter((x) => !FRECUENTES.includes(x));
  const cuantos = elegidos.length;

  return (
    <>
      <section aria-labelledby="que-hay" className="grid gap-4">
        <ClaraDice pensando={cargando}>
          {cargando ? (
            <Pensando />
          ) : aviso ? (
            <span role="alert">{aviso}</span>
          ) : (
            <h2 id="que-hay" className="m-0 font-sans text-[17px] font-normal leading-relaxed text-tinta">
              ¿Qué tienen hoy en la cocina? Mostrame la refri o elegí de la lista, y te propongo dos o tres comidas para {para}.
            </h2>
          )}
        </ClaraDice>
        {!cargando && aviso && <h2 id="que-hay" className="sr-only">Qué hay en la cocina</h2>}
        {cargando && <h2 id="que-hay" className="sr-only">Clara está preparando ideas</h2>}

        {!cargando && (
          <div className="grid gap-5 rounded-[28px] border border-borde bg-white p-5 sm:p-7">
            <input
              ref={camara}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              aria-label="Foto de la refri"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void pedir(f);
              }}
            />
            <button
              type="button"
              onClick={() => camara.current?.click()}
              className="flex w-full items-center gap-4 rounded-3xl border-[1.5px] border-[#ecd9ae] bg-aviso px-4.5 py-4 text-left font-sans text-tinta cursor-pointer hover:border-mostaza-vital"
            >
              <span aria-hidden="true" className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] bg-mostaza-vital text-tinta">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
                  <circle cx="12" cy="13.3" r="3.5" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-[18px] font-bold">Sacarle una foto a la refri</span>
                <span className="block text-base text-tinta-suave">Clara reconoce lo que hay. La foto no se guarda.</span>
              </span>
            </button>

            <fieldset className="m-0 grid min-w-0 gap-3 border-0 p-0">
              <legend className="mb-3 p-0 text-[17px] font-semibold text-tinta">O tocá lo que tienen</legend>
              <div className="flex flex-wrap gap-2">
                {[...FRECUENTES, ...propios].map((x) => {
                  const si = elegidos.includes(x);
                  return (
                    <button
                      key={x}
                      type="button"
                      aria-pressed={si}
                      onClick={() => alternar(x)}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] px-4 font-sans text-base font-semibold cursor-pointer ${si ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde bg-campo text-tinta hover:border-verde-serenidad"}`}
                    >
                      {si && (
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                          <path d="m2.5 7.5 3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                      {x}
                    </button>
                  );
                })}
              </div>
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  sumarTexto();
                }}
              >
                <label className="grid min-w-0 flex-1 gap-1.5 text-base font-semibold text-tinta">
                  ¿Algo más?
                  <input
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    placeholder="Ej.: yuca, culantro"
                    enterKeyHint="done"
                    className="min-h-12 w-full min-w-0 rounded-2xl border-[1.5px] border-borde-control bg-white px-4 font-sans text-[17px] font-normal text-tinta"
                  />
                </label>
                <button type="submit" disabled={!texto.trim()} className="min-h-12 shrink-0 rounded-full border-[1.5px] border-verde-serenidad bg-white px-5 font-sans text-base font-semibold text-verde-profundo cursor-pointer disabled:cursor-not-allowed disabled:opacity-50">
                  Sumar
                </button>
              </form>
            </fieldset>

            <Button fullWidth onClick={() => void pedir()} disabled={!cuantos && !texto.trim()}>
              Pedirle ideas a Clara{cuantos ? ` (${cuantos})` : ""}
            </Button>
          </div>
        )}
        <p className="m-0 text-base leading-relaxed text-tinta-suave">Clara es una IA y puede equivocarse. Lo que diga su profesional va primero, y la nutricionista del programa puede revisar estas ideas.</p>
      </section>

      {ultimo && !cargando && (
        <section aria-labelledby="ideas" className="grid gap-4">
          <div>
            <h2 ref={titulo} id="ideas" tabIndex={-1} className={`${h2} scroll-mt-24 focus:outline-none`}>
              Ideas de Clara
            </h2>
            <p className="m-0 mt-0.5 text-base text-tinta-suave">
              Del {fecha(ultimo.created_at)}
              {ultimo.revision === "bien" ? ", revisadas por la nutricionista" : ""}
            </p>
          </div>
          <Correccion revision={ultimo.revision} comentario={ultimo.comentario} />
          {ultimo.recetas.map((r, i) => (
            <Receta key={`${ultimo.id}-${i}`} r={r} n={i} enLista={enLista(r.titulo)} onLista={() => onLista(r)} />
          ))}
        </section>
      )}

      {anteriores.length > 0 && !cargando && (
        <details className="group rounded-3xl border border-borde bg-white px-5 py-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-semibold text-tinta [&::-webkit-details-marker]:hidden">
            Ideas de otros días
            <Flecha />
          </summary>
          <div className="mt-3 grid gap-6">
            {anteriores.slice(0, 5).map((p) => (
              <div key={p.id} className="grid gap-3">
                <p className="m-0 text-base font-semibold text-tinta-suave">{fecha(p.created_at)}</p>
                <Correccion revision={p.revision} comentario={p.comentario} />
                {p.recetas.map((r, i) => (
                  <Receta key={i} r={r} n={i} enLista={enLista(r.titulo)} onLista={() => onLista(r)} />
                ))}
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
}

function Pensando() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => Math.min(x + 1, PENSANDO.length - 1)), 3500);
    return () => clearInterval(t);
  }, []);
  return <span role="status">{PENSANDO[i]}</span>;
}

function Correccion({ revision, comentario }: { revision: "bien" | "corregir" | null; comentario: string | null }) {
  if (revision !== "corregir") return null;
  return (
    <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-base leading-relaxed text-aviso-texto">
      <strong>La nutricionista dice:</strong> {comentario || "mejor no usen estas ideas por ahora."}
    </p>
  );
}

function Flecha() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-verde-profundo transition-transform group-open:rotate-180">
      <path d="M5 7.5 10 12.5l5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Los tres tonos del isotipo, uno por receta.
const TONOS = ["bg-seccion-fria text-verde-profundo", "bg-mostaza-vital text-tinta", "bg-beige-serenidad text-tinta"];

function Receta({ r, n, enLista, onLista }: { r: RecetaIA; n: number; enLista: boolean; onLista: () => void }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <article className="overflow-hidden rounded-[28px] border border-borde bg-white">
      <div className="flex gap-4 p-5 sm:p-6">
        <span aria-hidden="true" className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] font-serif text-[22px] ${TONOS[n % 3]}`}>
          {n + 1}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 font-serif text-[23px] font-normal leading-tight text-tinta">{r.titulo}</h3>
          <p className="m-0 mt-1.5 text-[17px] leading-relaxed text-tinta-suave">{r.porque}</p>
        </div>
      </div>
      {abierta && (
        <div className="grid gap-5 border-t border-borde bg-campo px-5 py-5 text-[17px] leading-relaxed text-tinta sm:px-6">
          {r.ingredientes.length > 0 && (
            <Parte titulo="Lo que lleva">
              <p className="m-0">{r.ingredientes.join(", ")}.</p>
            </Parte>
          )}
          <Parte titulo="Alistarse">
            <ul className="m-0 grid gap-1 pl-5">{r.alistarse.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </Parte>
          <Parte titulo="Manos a la obra">
            <ol className="m-0 grid list-none gap-3 p-0">
              {r.pasos.map((x, i) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden="true" className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-verde-profundo text-[15px] font-bold text-white">{i + 1}</span>
                  <span className="min-w-0">{x}</span>
                </li>
              ))}
            </ol>
          </Parte>
          {r.textura && (
            <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-aviso-texto">
              <strong>Para su textura:</strong> {r.textura}
            </p>
          )}
          <Parte titulo="Cómo nos fue">
            <p className="m-0">{r.como_nos_fue}</p>
          </Parte>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2.5 border-t border-borde px-5 py-4 sm:px-6">
        <Button dense variant={abierta ? "secondary" : "primary"} aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
          {abierta ? "Cerrar" : "Ver cómo se hace"}
          <span className="sr-only">: {r.titulo}</span>
        </Button>
        <Button dense variant="secondary" aria-pressed={enLista} onClick={onLista}>
          {enLista ? "✓ En las compras" : "Sumar a las compras"}
          <span className="sr-only">: {r.titulo}</span>
        </Button>
      </div>
    </article>
  );
}

function Parte({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <h4 className="m-0 font-sans text-base font-bold text-verde-profundo">{titulo}</h4>
      {children}
    </div>
  );
}

// El menú que aprobó la nutricionista (si hay uno).
function Menu({ patientId, enLista, onLista }: { patientId: string; enLista: (t: string) => boolean; onLista: (r: ParaLista) => void }) {
  const { data } = useMenusSemana(patientId);
  const m = (data ?? []).find((x) => x.estado === "aprobado");
  if (!m) return null;
  const compras = (m.contenido as { compras?: string[] }).compras ?? [];
  const titulo = `Menú del ${fecha(m.semana)}`;
  const hoy = new Date();
  return (
    <section aria-labelledby="menu" className="grid gap-4">
      <div>
        <h2 id="menu" className={h2}>Menú de la semana</h2>
        <p className="m-0 mt-0.5 text-base text-tinta-suave">Lo preparó la nutricionista para la semana del {fecha(m.semana)}. Es una guía: cambiá lo que necesiten.</p>
      </div>
      {m.nota && <p className="m-0 rounded-2xl bg-fila-fria px-4 py-3 text-[17px] text-tinta">«{m.nota}»</p>}
      <div className="overflow-hidden rounded-[28px] border border-borde bg-white">
        {m.contenido.dias.map((d, i) => {
          const esHoy = esHoyDelMenu(m.semana, d.dia, hoy);
          return (
            <details key={i} open={esHoy} className={`group border-b border-borde last:border-b-0 ${esHoy ? "bg-aviso" : ""}`}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 text-[17px] font-semibold text-tinta [&::-webkit-details-marker]:hidden">
                <span>
                  {d.dia}
                  {esHoy && <span className="ml-2 rounded-full bg-mostaza-vital px-2.5 py-0.5 text-[14px] font-bold">Hoy</span>}
                </span>
                <Flecha />
              </summary>
              <dl className="m-0 grid gap-2 px-5 pb-4 text-[17px] leading-snug text-tinta">
                {([["Desayuno", d.desayuno], ["Almuerzo", d.almuerzo], ["Cena", d.cena]] as const).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[15px] font-semibold text-tinta-suave">{k}</dt>
                    <dd className="m-0">{v}</dd>
                  </div>
                ))}
              </dl>
            </details>
          );
        })}
      </div>
      {compras.length > 0 && (
        <Button dense variant="secondary" className="justify-self-start" aria-pressed={enLista(titulo)} onClick={() => onLista({ titulo, ingredientes: compras })}>
          {enLista(titulo) ? "✓ En las compras" : "Sumar el menú a las compras"}
        </Button>
      )}
    </section>
  );
}

function Compras({ lista, onCambiar }: { lista: ListaLocal; onCambiar: (l: ListaLocal) => void }) {
  const items = useMemo(() => listaCompras(lista.recetas), [lista.recetas]);
  if (!items.length) return null;
  const marcar = (item: string) => onCambiar({ ...lista, hechos: lista.hechos.includes(item) ? lista.hechos.filter((x) => x !== item) : [...lista.hechos, item] });
  const faltan = items.filter((it) => !lista.hechos.includes(it.item)).length;
  return (
    <section aria-labelledby="compras" className="grid gap-4">
      <div>
        <h2 id="compras" className={h2}>Lista de compras</h2>
        <p className="m-0 mt-0.5 text-base text-tinta-suave">{faltan === 0 ? "Todo listo." : faltan === 1 ? "Falta 1 cosa." : `Faltan ${faltan} cosas.`} Queda guardada en este teléfono.</p>
      </div>
      <div className="rounded-[28px] border border-borde bg-white px-5 py-3">
        <ul className="m-0 grid list-none p-0">
          {items.map((it) => {
            const hecho = lista.hechos.includes(it.item);
            return (
              <li key={it.item} className="border-b border-borde-suave last:border-b-0">
                <label className="flex min-h-13 cursor-pointer items-center gap-3.5 py-2 text-[17px] text-tinta">
                  <input type="checkbox" checked={hecho} onChange={() => marcar(it.item)} className="h-6 w-6 shrink-0 accent-verde-profundo" />
                  <span className="min-w-0">
                    <span className={`block ${hecho ? "text-tinta-tenue line-through" : ""}`}>{it.item}</span>
                    <span className="block text-[15px] leading-snug text-tinta-tenue">{it.para.join(", ")}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
      <button type="button" onClick={() => onCambiar(VACIA)} className={`${enlace} justify-self-start`}>
        Vaciar la lista
      </button>
    </section>
  );
}
