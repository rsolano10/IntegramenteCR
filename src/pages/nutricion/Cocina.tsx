import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { ClaraAvatar } from "../../components/clara/ClaraAvatar";
import { ClaraDice } from "../../components/clara/ClaraDice";
import { EscenaHerramienta } from "../../components/herramientas/Escena";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { Compras, useListaLocal, type ParaLista } from "../../components/nutricion/Compras";
import { useMyPatient } from "../../lib/useMyPatient";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";
import { useParaMi } from "../../lib/useParaMi";
import { nombrePila } from "../../lib/sesiones";
import { rutaNutricion } from "../../lib/areas";
import { fotoChica } from "../../lib/fotoChica";
import { pedirNutricionIA, useRecetasIA, type RecetaIA } from "../../lib/useNutricion";

// «¿Qué cocino hoy?» (Nutrición → Ayuda): Clara propone 2 o 3 comidas con
// una foto de la refri o con lo que le cuenten (un antojo, lo que tienen). El
// servidor (nutricion-ia) le pasa siempre el perfil completo y pone las
// barreras: alergias, dieta, texturas y los casos en que solo puede la
// nutricionista. Nunca se muestran calorías.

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
      <div className="grid gap-2">
        <BotonVolver respaldo={rutaNutricion("ayuda", participante)} />
        <header>
          <div className="h-[150px] overflow-hidden rounded-[30px] sm:h-[210px]">
            <EscenaHerramienta id="cocina" />
          </div>
          <h1 className="m-0 mt-5 font-serif text-[34px] font-normal leading-none text-tinta sm:text-[40px]">¿Qué cocino hoy?</h1>
        </header>
      </div>

      <PermisoCocina>
        <PedirIdeas patientId={paciente.id} nombre={vos ? null : nombre} enLista={enLista} onLista={alternar} />
      </PermisoCocina>

      <Compras lista={lista} onCambiar={setLista} />
    </div>
  );
}

const PENSANDO = ["Leyendo lo que me contaste…", "Revisando sus indicaciones y sus gustos…", "Eligiendo ideas sencillas…", "Ya casi, escribiendo los pasos…"];

function PedirIdeas({ patientId, nombre, enLista, onLista }: { patientId: string; nombre: string | null; enLista: (t: string) => boolean; onLista: (r: ParaLista) => void }) {
  const qc = useQueryClient();
  const { data: pedidos } = useRecetasIA(patientId, true);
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

  // Lo escrito acompaña también a la foto.
  async function pedir(foto?: File) {
    if (!foto && !texto.trim()) return;
    setAviso("");
    setCargando(true);
    try {
      const r = await pedirNutricionIA({ accion: "refri", patientId, texto: texto.trim() || undefined, foto: foto ? await fotoChica(foto) : undefined });
      if (r.estado === "ok") {
        await qc.invalidateQueries({ queryKey: ["recetas-ia", patientId] });
        setTexto("");
        setLlegaron(true);
      } else setAviso(r.aviso ?? "No pude preparar las ideas. Probá de nuevo en un rato.");
    } catch {
      setAviso("No pude abrir esa foto. Probá con otra o contame por escrito.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <>
      <section aria-labelledby="pedir" className="grid gap-4">
        <h2 id="pedir" className="sr-only">Pedirle ideas a Clara</h2>
        {cargando ? (
          <div className="grid justify-items-center gap-4 py-8 text-center">
            <ClaraAvatar tam={76} animado />
            <p className="m-0 font-serif text-[24px] leading-snug text-tinta"><Pensando /></p>
          </div>
        ) : (
          <>
            {aviso && (
              <ClaraDice>
                <span role="alert">{aviso}</span>
              </ClaraDice>
            )}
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
            <button type="button" onClick={() => camara.current?.click()} className="flex w-full items-center gap-4 rounded-[28px] border-0 bg-[linear-gradient(135deg,#f9e6bd,#f4d096)] px-5 py-5 text-left font-sans text-tinta cursor-pointer hover:brightness-[0.98]">
              <span aria-hidden="true" className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] bg-white text-verde-profundo">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
                  <circle cx="12" cy="13.3" r="3.5" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-[19px] font-bold leading-snug">Sacarle una foto a la refri</span>
                <span className="mt-0.5 block text-base leading-snug">Clara reconoce lo que hay. La foto no se guarda.</span>
              </span>
            </button>

            <form
              className="grid gap-3 rounded-[28px] bg-white p-5 ring-1 ring-borde focus-within:ring-2 focus-within:ring-verde-profundo"
              onSubmit={(e) => {
                e.preventDefault();
                void pedir();
              }}
            >
              <label htmlFor="antojo" className="flex items-center gap-3">
                <ClaraAvatar tam={38} />
                <span className="font-serif text-[23px] leading-tight text-tinta">{nombre ? "¿Qué se les antoja?" : "¿Qué se te antoja?"}</span>
              </label>
              <textarea
                id="antojo"
                rows={3}
                maxLength={400}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                aria-describedby="cuida"
                placeholder="Ej.: algo calentito con pollo. Tenemos ayote y arroz."
                className="min-h-[92px] w-full resize-none border-0 bg-transparent p-0 font-sans text-[18px] leading-relaxed text-tinta outline-none focus-visible:outline-none"
              />
              <Button type="submit" fullWidth disabled={!texto.trim()}>
                Pedirle ideas a Clara
              </Button>
            </form>
            <Cuida patientId={patientId} nombre={nombre} />
          </>
        )}
      </section>

      {ultimo && !cargando && (
        <section aria-labelledby="ideas" className="grid gap-4">
          <div>
            <h2 ref={titulo} id="ideas" tabIndex={-1} className={`${h2} scroll-mt-24 focus:outline-none`}>
              Ideas de Clara
            </h2>
            <p className="m-0 mt-0.5 text-base leading-relaxed text-tinta-suave">
              Del {fecha(ultimo.created_at)}
              {ultimo.revision === "bien" ? ", revisadas por la nutricionista" : ""}
              {ultimo.pedido ? `. Pidieron: «${ultimo.pedido}»` : ""}
            </p>
          </div>
          <Correccion revision={ultimo.revision} comentario={ultimo.comentario} />
          <Recetas id={ultimo.id} recetas={ultimo.recetas} enLista={enLista} onLista={onLista} />
        </section>
      )}

      {anteriores.length > 0 && !cargando && (
        <details className="group border-t border-borde pt-3">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-semibold text-verde-profundo [&::-webkit-details-marker]:hidden">
            Ideas de otros días
            <Flecha />
          </summary>
          <div className="mt-3 grid gap-6">
            {anteriores.slice(0, 5).map((p) => (
              <div key={p.id} className="grid gap-3">
                <p className="m-0 text-base font-semibold text-tinta-suave">{fecha(p.created_at)}</p>
                <Correccion revision={p.revision} comentario={p.comentario} />
                <Recetas id={p.id} recetas={p.recetas} enLista={enLista} onLista={onLista} />
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
}

// Lo que Clara respeta en cada idea, a la vista (el servidor lo aplica
// siempre: supabase/functions/_shared/perfilAlimentacion.ts).
const ALERGIAS: Record<string, string> = { pescado: "al pescado", frutos_secos: "a los frutos secos", huevo: "al huevo", leche: "a la leche" };
function Cuida({ patientId, nombre }: { patientId: string; nombre: string | null }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const n = perfil?.nutricion;
  const alergias = Object.entries(n?.alergias ?? {}).filter(([, v]) => v).map(([k]) => `alergia ${ALERGIAS[k] ?? `a ${k}`}`);
  const partes = [...alergias, "la dieta", n?.textura_prescrita ? "la textura" : "", "lo que indicó la nutricionista", "los gustos"].filter(Boolean);
  return (
    <p id="cuida" className="m-0 text-base leading-relaxed text-tinta-suave">
      Clara siempre tiene en cuenta {nombre ? `el perfil de ${nombre}` : "tu perfil"}: {partes.slice(0, -1).join(", ")} y {partes[partes.length - 1]}. Es una IA y puede equivocarse; lo que diga {nombre ? "su" : "tu"} profesional va primero.
    </p>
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

function Recetas({ id, recetas, enLista, onLista }: { id: string; recetas: RecetaIA[]; enLista: (t: string) => boolean; onLista: (r: ParaLista) => void }) {
  return (
    <div className="grid divide-y divide-borde overflow-hidden rounded-[28px] bg-white ring-1 ring-borde">
      {recetas.map((r, i) => (
        <Receta key={`${id}-${i}`} r={r} n={i} enLista={enLista(r.titulo)} onLista={() => onLista(r)} />
      ))}
    </div>
  );
}

function Receta({ r, n, enLista, onLista }: { r: RecetaIA; n: number; enLista: boolean; onLista: () => void }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <article>
      <h3 className="m-0 font-normal">
        <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className="group flex w-full items-start gap-4 border-0 bg-transparent p-5 text-left font-sans text-tinta cursor-pointer hover:bg-fila-fria sm:p-6">
          <span aria-hidden="true" className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] font-serif text-[21px] ${TONOS[n % 3]}`}>
            {n + 1}
          </span>
          <span className="min-w-0 flex-1">
            {r.del_menu && <span className="mb-1.5 inline-block rounded-full bg-mostaza-vital px-3 py-0.5 text-[15px] font-bold text-tinta">De tu menú</span>}
            <span className="block font-serif text-[23px] leading-tight">{r.titulo}</span>
            <span className="mt-1 block text-[17px] leading-relaxed text-tinta-suave">{r.porque}</span>
            <span className="mt-2 inline-flex items-center gap-1.5 text-base font-semibold text-verde-profundo">
              {abierta ? "Cerrar" : "Ver cómo se hace"}
              <span className={abierta ? "rotate-180" : ""}><Flecha /></span>
            </span>
          </span>
        </button>
      </h3>
      {abierta && (
        <div className="grid gap-5 border-t border-borde bg-campo px-5 py-5 text-[17px] leading-relaxed text-tinta sm:px-6">
          {r.ingredientes.length > 0 && (
            <Parte titulo="Lo que lleva">
              <p className="m-0">{r.ingredientes.join(", ")}.</p>
            </Parte>
          )}
          <Parte titulo="Alistarse">
            <ul className="m-0 grid list-disc gap-1 pl-5">{r.alistarse.map((x, i) => <li key={i}>{x}</li>)}</ul>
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
          <Button dense variant="secondary" className="justify-self-start" aria-pressed={enLista} onClick={onLista}>
            {enLista ? "✓ En las compras" : "Sumar a las compras"}
            <span className="sr-only">: {r.titulo}</span>
          </Button>
        </div>
      )}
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
