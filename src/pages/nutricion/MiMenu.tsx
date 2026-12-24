import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { CuantoComio, Vasos } from "../../components/familiar/ComidaHoy";
import { Compras, useListaLocal } from "../../components/nutricion/Compras";
import { rutaNutricion } from "../../lib/areas";
import { MOMENTOS, aFecha, diaDelMenu, menuPara, momentoDeLaHora, normalizarMenu, semanaDe, sumarDias, tieneComidas, type Momento, type OpcionMenu } from "../../lib/menuNutricion";
import { adaptarTextura } from "../../lib/nutricion";
import { nombrePila } from "../../lib/sesiones";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana, useNutricionPersona } from "../../lib/useNutricion";
import { useAreaNutricion, useElecciones, useElegirComida, type AreaNutricion } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";

// «Mi menú»: la pantalla principal de Nutrición. Se navega por día y muestra
// lo que aprobó la nutricionista; un toque dice qué se comió. Sin menú, igual
// se anotan las comidas y el agua. Nunca se muestran calorías.

const seccion = "grid gap-3 rounded-3xl border border-borde bg-white p-5";
const h2 = "m-0 font-serif font-normal text-[25px] leading-tight text-tinta";
const enlace = "min-h-11 border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
const largo = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" });
const corto = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
const LETRAS = ["L", "K", "M", "J", "V", "S", "D"];
const ALERGIAS: Record<string, string> = { pescado: "pescado", frutos_secos: "frutos secos", huevo: "huevo", leche: "leche" };

export function MiMenu({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const nombre = nombrePila(paciente?.nombre);
  const hoy = hoyLocal();
  const [dia, setDia] = useState(hoy);
  const { data: menus, isPending, isError } = useMenusSemana(paciente?.id);
  const { data: area } = useAreaNutricion(paciente?.id);
  const [lista, setLista] = useListaLocal(paciente?.id);
  const aprobados = useMemo(() => (menus ?? []).filter((m) => m.estado === "aprobado"), [menus]);
  if (!paciente) return null;

  const vale = menuPara(aprobados, dia);
  const contenido = vale ? normalizarMenu(vale.menu.contenido) : null;
  const comidas = contenido && tieneComidas(contenido) ? diaDelMenu(contenido, dia).comidas : null;
  const ahora = dia === hoy ? momentoDeLaHora(new Date()) : null;
  const puedeAnotar = dia <= hoy && dia >= sumarDias(hoy, -7);
  const tituloLista = vale ? `Menú de la semana del ${corto(vale.menu.semana)}` : "";
  const enLista = lista.recetas.some((r) => r.titulo === tituloLista);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="m-0 font-serif text-[32px] font-normal leading-tight text-tinta sm:text-[38px]">Mi menú</h1>
        <p className="m-0 mt-1 text-[17px] leading-relaxed text-tinta-suave">{vos || !nombre ? "Lo que preparó tu nutricionista para cada día." : `Lo que preparó la nutricionista para ${nombre}, día por día.`}</p>
      </div>

      <Semana dia={dia} hoy={hoy} onDia={setDia} />

      <section aria-labelledby="dia-t" className="grid gap-4">
        <h2 id="dia-t" aria-live="polite" className={`${h2} first-letter:uppercase`}>
          {dia === hoy ? `Hoy, ${largo(dia)}` : largo(dia)}
        </h2>
        {isPending ? (
          <p className="m-0 text-base text-tinta-suave">Cargando…</p>
        ) : isError ? (
          <p role="alert" className="m-0 text-[17px] text-alerta-texto">No pudimos traer el menú. Revisá tu conexión.</p>
        ) : comidas ? (
          <>
            {vale!.sigue && <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-base leading-relaxed text-aviso-texto">Es el menú de la semana del {corto(vale!.menu.semana)}. Sigue hasta que la nutricionista apruebe otro.</p>}
            {Object.keys(comidas).length === 0 && <p className="m-0 text-[17px] text-tinta-suave">Este día no tiene comidas asignadas.</p>}
            {/* Hoy, lo que toca ahora va primero; el resto queda en su orden. */}
            {MOMENTOS.filter((m) => comidas[m.id]?.length || (m.principal && puedeAnotar)).sort((a, b) => Number(b.id === ahora) - Number(a.id === ahora)).map((m) => (
              <TarjetaMomento key={`${dia}-${m.id}`} patientId={paciente.id} dia={dia} momento={m.id} opciones={comidas[m.id] ?? []} ahora={ahora === m.id} puedeAnotar={puedeAnotar} vos={vos} large={participante} />
            ))}
          </>
        ) : (
          <SinMenu patientId={paciente.id} dia={dia} puedeAnotar={puedeAnotar} vos={vos} large={participante} participante={participante} />
        )}
      </section>

      {dia === hoy && (
        <section className={seccion} aria-labelledby="agua">
          <h2 id="agua" className={h2}>Agua de hoy</h2>
          <p className="m-0 text-base text-tinta-suave">Un toque por cada vaso. {vos ? "Poquito y seguido, sin esperar a tener sed." : "Ofrecé poquito y seguido, sin esperar a que pida."}</p>
          <Vasos patientId={paciente.id} large={participante} />
        </section>
      )}

      {comidas && (vale!.menu.nota || contenido!.notas.length > 0) && (
        <section className={seccion} aria-labelledby="nota">
          <h2 id="nota" className={h2}>De tu nutricionista</h2>
          {vale!.menu.nota && <p className="m-0 text-[17px] leading-relaxed text-tinta">«{vale!.menu.nota}»</p>}
          {contenido!.notas.length > 0 && <ul className="m-0 list-disc grid gap-1.5 pl-5 text-[17px] leading-relaxed text-tinta">{contenido!.notas.map((n) => <li key={n}>{n}</li>)}</ul>}
        </section>
      )}

      <Indicaciones patientId={paciente.id} area={area ?? null} nombre={vos ? null : nombre} />

      {!participante && comidas && contenido!.compras.length > 0 && !enLista && (
        <section className={seccion} aria-labelledby="compras-menu">
          <h2 id="compras-menu" className={h2}>Compras de este menú</h2>
          <p className="m-0 text-[17px] leading-relaxed text-tinta">{contenido!.compras.join(", ")}.</p>
          <Button dense variant="secondary" className="justify-self-start" onClick={() => setLista({ ...lista, recetas: [...lista.recetas, { titulo: tituloLista, ingredientes: contenido!.compras }] })}>
            Pasar a mi lista de compras
          </Button>
        </section>
      )}
      {!participante && <Compras lista={lista} onCambiar={setLista} />}

      {area?.proxima_consulta && area.proxima_consulta >= hoy && (
        <p className="m-0 rounded-3xl bg-seccion-fria px-5 py-4 text-[17px] text-tinta">
          Próxima consulta de nutrición: <strong>{largo(area.proxima_consulta)}</strong>.
        </p>
      )}
    </div>
  );
}

function Semana({ dia, hoy, onDia }: { dia: string; hoy: string; onDia: (d: string) => void }) {
  const dias = semanaDe(dia);
  const flecha = "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-borde bg-white text-verde-profundo cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
  return (
    <nav aria-label="Elegir el día" className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <button type="button" className={flecha} aria-label="Semana anterior" onClick={() => onDia(sumarDias(dia, -7))}>
          <Flecha izquierda />
        </button>
        <p className="m-0 text-center text-base font-semibold text-tinta">
          {corto(dias[0])} al {corto(dias[6])}
          {dia !== hoy && (
            <button type="button" onClick={() => onDia(hoy)} className={`${enlace} ml-3`}>
              Ir a hoy
            </button>
          )}
        </p>
        <button type="button" className={flecha} aria-label="Semana siguiente" disabled={dias[0] > sumarDias(hoy, 14)} onClick={() => onDia(sumarDias(dia, 7))}>
          <Flecha />
        </button>
      </div>
      <ul className="m-0 grid list-none grid-cols-7 gap-1 p-0 sm:gap-2">
        {dias.map((d, i) => {
          const sel = d === dia;
          return (
            <li key={d}>
              <button
                type="button"
                aria-label={`${largo(d)}${d === hoy ? ", hoy" : ""}`}
                aria-pressed={sel}
                onClick={() => onDia(d)}
                className={`flex min-h-[66px] w-full flex-col items-center justify-center rounded-2xl border-[1.5px] font-sans cursor-pointer ${sel ? "border-verde-profundo bg-verde-profundo text-white" : d === hoy ? "border-verde-profundo bg-white text-tinta" : "border-borde bg-white text-tinta hover:border-verde-serenidad"}`}
              >
                <span className="text-[15px] font-semibold">{LETRAS[i]}</span>
                <span className="text-[19px] font-bold leading-tight">{aFecha(d).getDate()}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
function Flecha({ izquierda = false }: { izquierda?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className={izquierda ? "rotate-180" : ""}>
      <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TarjetaMomento({ patientId, dia, momento, opciones, ahora, puedeAnotar, vos, large }: { patientId: string; dia: string; momento: Momento; opciones: OpcionMenu[]; ahora: boolean; puedeAnotar: boolean; vos: boolean; large: boolean }) {
  const m = MOMENTOS.find((x) => x.id === momento)!;
  const { data: elecciones } = useElecciones(patientId);
  const { data: persona } = useNutricionPersona(patientId);
  const elegir = useElegirComida();
  const elegida = elecciones?.find((e) => e.fecha === dia && e.momento === momento);
  const [otra, setOtra] = useState(false);
  const [texto, setTexto] = useState("");
  const comida = momento as "desayuno" | "almuerzo" | "cena";
  const yaAnoto = m.principal && !!persona?.ingesta.some((i) => i.fecha === dia && i.comida === comida);
  const poner = (opcion: string | null, delMenu = true) => elegir.mutate({ patientId, fecha: dia, momento, opcion, delMenu });
  return (
    <article className={`grid gap-3 rounded-[28px] border bg-white p-5 ${ahora ? "border-[2px] border-verde-profundo" : "border-borde"}`}>
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 className="m-0 font-serif text-[23px] font-normal leading-tight text-tinta">{m.label}</h3>
        {ahora && <span className="rounded-full bg-mostaza-vital px-3 py-0.5 text-[15px] font-bold text-tinta">Ahora</span>}
      </div>
      {opciones.length > 1 && <p className="m-0 text-base text-tinta-suave">Elegí una: todas valen igual.</p>}
      {opciones.length > 0 && (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {opciones.map((o) => {
            const si = !!elegida?.del_menu && elegida.opcion === o.nombre;
            return (
              <li key={o.nombre} className={`grid gap-2 rounded-2xl border-[1.5px] px-4 py-3.5 ${si ? "border-verde-profundo bg-fila-fria" : "border-borde bg-campo"}`}>
                <div>
                  <p className="m-0 text-[18px] font-semibold leading-snug text-tinta">{o.nombre}</p>
                  {o.porcion && <p className="m-0 mt-0.5 text-[17px] text-tinta-suave">{o.porcion}</p>}
                </div>
                {o.preparacion && (
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-verde-profundo">Cómo se prepara</summary>
                    <p className="m-0 mt-1 text-[17px] leading-relaxed text-tinta">{o.preparacion}</p>
                  </details>
                )}
                {puedeAnotar && (
                  <Button dense variant={si ? "primary" : "secondary"} className="justify-self-start" aria-pressed={si} onClick={() => poner(si ? null : o.nombre)}>
                    {si ? "✓ " : ""}
                    {vos ? "Comí esto" : "Comió esto"}
                    <span className="sr-only">: {o.nombre}</span>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {puedeAnotar && elegida && !elegida.del_menu && (
        <p className="m-0 flex flex-wrap items-center gap-x-3 rounded-2xl bg-fila-fria px-4 py-2 text-[17px] text-tinta">
          <span>
            Anotado: <strong>{elegida.opcion}</strong>
          </span>
          <button type="button" className={enlace} onClick={() => poner(null)}>
            Quitar
          </button>
        </p>
      )}
      {puedeAnotar && !elegida && !otra && (
        <button type="button" className={`${enlace} justify-self-start`} onClick={() => setOtra(true)}>
          {opciones.length ? `${vos ? "Comí" : "Comió"} otra cosa` : `Anotar qué ${vos ? "comí" : "comió"}`}
          <span className="sr-only"> en {m.articulo} {m.label.toLowerCase()}</span>
        </button>
      )}
      {puedeAnotar && !elegida && otra && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!texto.trim()) return;
            poner(texto.trim().slice(0, 200), false);
            setOtra(false);
            setTexto("");
          }}
        >
          <label className="grid min-w-[190px] flex-1 gap-1.5 text-base font-semibold text-tinta">
            ¿Qué {vos ? "comiste" : "comió"}?
            <input value={texto} maxLength={200} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: sopa de pollo" enterKeyHint="done" className="min-h-12 w-full rounded-2xl border-[1.5px] border-borde-control bg-white px-4 font-sans text-[17px] font-normal text-tinta" />
          </label>
          <button type="submit" disabled={!texto.trim()} className="min-h-12 rounded-full border-0 bg-verde-profundo px-6 font-sans text-base font-semibold text-white cursor-pointer disabled:opacity-50">
            Anotar
          </button>
        </form>
      )}
      {elegir.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
      {puedeAnotar && m.principal && (elegida || yaAnoto) && (
        <div className="border-t border-borde pt-3">
          <CuantoComio patientId={patientId} comida={comida} fecha={dia} vos={vos} large={large} />
        </div>
      )}
    </article>
  );
}

function SinMenu({ patientId, dia, puedeAnotar, vos, large, participante }: { patientId: string; dia: string; puedeAnotar: boolean; vos: boolean; large: boolean; participante: boolean }) {
  return (
    <>
      <div className="grid gap-2 rounded-[28px] border-[1.5px] border-dashed border-borde-control bg-campo px-5 py-5">
        <p className="m-0 text-[18px] font-semibold text-tinta">Todavía no hay menú para este día</p>
        <p className="m-0 text-[17px] leading-relaxed text-tinta-suave">Aparece acá cuando tu nutricionista lo apruebe. Mientras tanto, Clara da ideas con lo que hay en casa.</p>
        <Link to={rutaNutricion("cocina", participante)} className="inline-flex min-h-11 items-center justify-self-start text-[17px] font-semibold text-verde-profundo">
          Ver qué cocinar
        </Link>
      </div>
      {puedeAnotar && (
        <div className={seccion}>
          {(["desayuno", "almuerzo", "cena"] as const).map((c) => (
            <CuantoComio key={c} patientId={patientId} comida={c} fecha={dia} vos={vos} large={large} />
          ))}
        </div>
      )}
    </>
  );
}

// Lo que hay que tener en cuenta en cada comida, listo para pasarlo a quien
// cocina (otro familiar, una cuidadora).
function Indicaciones({ patientId, area, nombre }: { patientId: string; area: AreaNutricion | null; nombre: string | null }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const [copiado, setCopiado] = useState(false);
  const alergias = Object.entries(perfil?.nutricion?.alergias ?? {}).filter(([, v]) => v).map(([k]) => ALERGIAS[k] ?? k);
  const textura = adaptarTextura(perfil?.nutricion);
  if (!area?.indicaciones && !alergias.length && !textura.length) return null;
  const texto = [`Indicaciones de alimentación${nombre ? ` de ${nombre}` : ""}`, alergias.length ? `No darle (alergia): ${alergias.join(", ")}.` : "", ...textura, area?.indicaciones ?? ""].filter(Boolean).join("\n");
  async function pasar() {
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
      }
    } catch {
      // Se cerró el menú de compartir.
    }
  }
  return (
    <section className={seccion} aria-labelledby="indicaciones">
      <h2 id="indicaciones" className={h2}>Tené en cuenta siempre</h2>
      {alergias.length > 0 && (
        <p className="m-0 rounded-2xl bg-alerta px-4 py-3 text-[17px] text-alerta-texto">
          <strong>Alergia:</strong> {alergias.join(", ")}.
        </p>
      )}
      {textura.map((t) => (
        <p key={t} className="m-0 text-[17px] leading-relaxed text-tinta">{t}</p>
      ))}
      {area?.indicaciones && <p className="m-0 whitespace-pre-line text-[17px] leading-relaxed text-tinta">{area.indicaciones}</p>}
      <Button dense variant="secondary" className="justify-self-start" onClick={() => void pasar()}>
        {copiado ? "✓ Copiado" : "Pasárselo a quien cocina"}
      </Button>
      <span role="status" className="sr-only">{copiado ? "Indicaciones copiadas" : ""}</span>
    </section>
  );
}
