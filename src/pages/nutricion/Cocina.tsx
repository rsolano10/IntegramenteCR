import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { ClaraDice } from "../../components/clara/ClaraDice";
import { EscenaHerramienta } from "../../components/herramientas/Escena";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { Compras, useListaLocal, type ParaLista } from "../../components/nutricion/Compras";
import { useMyPatient } from "../../lib/useMyPatient";
import { useParaMi } from "../../lib/useParaMi";
import { nombrePila } from "../../lib/sesiones";
import { rutaNutricion } from "../../lib/areas";
import { FRECUENTES, sumarIngredientes } from "../../lib/cocina";
import { fotoChica } from "../../lib/fotoChica";
import { pedirNutricionIA, useRecetasIA, type RecetaIA } from "../../lib/useNutricion";

// «¿Qué cocino?» (Nutrición → Ayuda): Clara propone 2 o 3 comidas con lo que
// hay en casa, por foto o lista, cuidando las indicaciones de la persona. El
// servidor (nutricion-ia) pone las barreras: alergias, texturas y los casos
// en que solo puede la nutricionista. Primero ofrece platos del menú que ella
// aprobó, si alcanzan los ingredientes. Nunca se muestran calorías.

const h2 = "m-0 font-serif font-normal text-[25px] leading-tight text-tinta";
const fecha = (iso: string) => new Date(iso.length > 10 ? iso : `${iso}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "long" });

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
        <BotonVolver respaldo={rutaNutricion("ayuda", participante)} />
        <header className="overflow-hidden rounded-[28px] border border-[#ecd9ae] bg-white shadow-elevada">
          <div className="h-[170px] overflow-hidden sm:h-[230px]">
            <EscenaHerramienta id="cocina" />
          </div>
          <div className="px-5 pb-5 pt-4 sm:px-7">
            <h1 className="m-0 font-serif text-[31px] font-normal leading-tight text-tinta sm:text-[38px]">¿Qué cocino hoy?</h1>
            <p className="m-0 mt-1 text-[17px] leading-relaxed text-tinta-suave">Ideas ricas y sencillas con lo que ya tienen en casa.</p>
          </div>
        </header>
      </div>

      <PermisoCocina>
        <PedirIdeas patientId={paciente.id} para={vos ? "vos" : (nombre ?? "la persona que acompañás")} enLista={enLista} onLista={alternar} />
      </PermisoCocina>

      <Compras lista={lista} onCambiar={setLista} />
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
          {r.del_menu && <p className="m-0 mb-1.5 inline-block rounded-full bg-mostaza-vital px-3 py-0.5 text-[15px] font-bold text-tinta">De tu menú</p>}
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
