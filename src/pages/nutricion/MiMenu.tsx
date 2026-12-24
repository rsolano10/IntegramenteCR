import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Compras, useListaLocal } from "../../components/nutricion/Compras";
import { PlatoPorcion, PlatoServido } from "../../components/nutricion/Plato";
import { rutaNutricion } from "../../lib/areas";
import { MOMENTOS, NO_COMIO, aFecha, menuPara, momentoDeLaHora, normalizarMenu, semanaDe, sumarDias, type DiaMenu, type Momento, type OpcionMenu } from "../../lib/menuNutricion";
import { adaptarTextura } from "../../lib/nutricion";
import { nombrePila } from "../../lib/sesiones";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana } from "../../lib/useNutricion";
import { useAreaNutricion, useElecciones, useElegirComida, type AreaNutricion, type Eleccion } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";

// «Mi menú»: la pantalla principal de Nutrición. El día se lee como una línea
// de tiempo: solo la comida que toca está abierta, las demás son un renglón.
// Un toque dice qué se comió. Al completar el día aparece «Evaluar el día»
// (cuánto comió y el agua, en EvaluarDia). Nunca se muestran calorías.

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
  const { data: menus, isError } = useMenusSemana(paciente?.id);
  const { data: area } = useAreaNutricion(paciente?.id);
  const diaMenu = useDiaMenu(paciente?.id);
  const [lista, setLista] = useListaLocal(paciente?.id);
  const aprobados = useMemo(() => (menus ?? []).filter((m) => m.estado === "aprobado"), [menus]);
  if (!paciente) return null;

  const vale = menuPara(aprobados, dia);
  const contenido = vale ? normalizarMenu(vale.menu.contenido) : null;
  const d = diaMenu?.(dia) ?? null;
  const puedeAnotar = dia <= hoy && dia >= sumarDias(hoy, -7);
  const tituloLista = vale ? `Menú de la semana del ${corto(vale.menu.semana)}` : "";
  const enLista = lista.recetas.some((r) => r.titulo === tituloLista);
  const nota = vale?.menu.nota;
  const notas = contenido?.notas ?? [];

  return (
    <div className="grid gap-7">
      <div className="grid gap-4">
        <h1 className="m-0 font-serif text-[34px] font-normal leading-none text-tinta sm:text-[40px]">Mi menú</h1>
        <Semana dia={dia} hoy={hoy} onDia={setDia} completo={(x) => ["completo", "evaluado"].includes(diaMenu?.(x).estado ?? "")} />
      </div>

      <section aria-labelledby="dia-t" className="grid gap-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="dia-t" aria-live="polite" className="m-0 font-serif text-[27px] font-normal leading-tight text-tinta">
            {dia === hoy ? "Hoy" : dia === sumarDias(hoy, -1) ? "Ayer" : dia === sumarDias(hoy, 1) ? "Mañana" : <span className="inline-block first-letter:uppercase">{aFecha(dia).toLocaleDateString("es-CR", { weekday: "long" })}</span>}
            <span className="block font-sans text-base text-tinta-suave">{corto(dia)}</span>
          </h2>
          {d && d.asignadas.length > 0 && puedeAnotar && <Avance d={d} />}
        </div>

        {isError ? (
          <p role="alert" className="m-0 text-[17px] text-alerta-texto">No pudimos traer el menú. Revisá tu conexión.</p>
        ) : !d ? (
          <p className="m-0 text-base text-tinta-suave">Cargando…</p>
        ) : d.estado === "sin_menu" ? (
          <SinMenu participante={participante} hayMenu={!!vale} />
        ) : (
          <>
            {vale!.sigue && <p className="m-0 text-base leading-relaxed text-tinta-suave">Sigue el menú de la semana del {corto(vale!.menu.semana)}, hasta que la nutricionista apruebe otro.</p>}
            <LineaDelDia key={dia} patientId={paciente.id} dia={dia} hoy={hoy} d={d} puedeAnotar={puedeAnotar} vos={vos} />
            {puedeAnotar && (d.estado === "completo" || d.estado === "evaluado") && <CierreDelDia estado={d.estado} to={`${rutaNutricion("dia", participante)}?fecha=${dia}`} nombre={vos ? null : nombre} hoy={dia === hoy} />}
          </>
        )}
      </section>

      <Cuidados patientId={paciente.id} area={area ?? null} nombre={vos ? null : nombre} nota={d?.estado === "sin_menu" ? null : nota} notas={d?.estado === "sin_menu" ? [] : notas} />

      {!participante && (lista.recetas.length > 0 || (!!contenido?.compras.length && !enLista)) && (
        <div className="grid gap-4 border-t border-borde pt-6">
          {!!contenido?.compras.length && !enLista && (
            <section aria-labelledby="compras-menu" className="grid gap-2">
              <h2 id="compras-menu" className={h2}>Para comprar</h2>
              <p className="m-0 text-[17px] leading-relaxed text-tinta">{contenido.compras.join(", ")}.</p>
              <Button dense variant="secondary" className="mt-1 justify-self-start" onClick={() => setLista({ ...lista, recetas: [...lista.recetas, { titulo: tituloLista, ingredientes: contenido.compras }] })}>
                Pasar a mi lista
              </Button>
            </section>
          )}
          <Compras lista={lista} onCambiar={setLista} />
        </div>
      )}
    </div>
  );
}

// La semana, como en el calendario del teléfono: sin cajas, el día elegido
// relleno y un visto debajo de los días completos.
function Semana({ dia, hoy, onDia, completo }: { dia: string; hoy: string; onDia: (d: string) => void; completo: (d: string) => boolean }) {
  const dias = semanaDe(dia);
  const mes = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { month: "long" });
  const titulo = mes(dias[0]) === mes(dias[6]) ? `${mes(dias[0])} ${dias[0].slice(0, 4)}` : `${mes(dias[0])} y ${mes(dias[6])}`;
  const flecha = "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-verde-profundo cursor-pointer hover:bg-seccion-fria disabled:opacity-40 disabled:cursor-not-allowed";
  return (
    <nav aria-label="Elegir el día" className="grid gap-1">
      <div className="flex items-center gap-1">
        <p className="m-0 flex-1 text-[17px] font-semibold text-tinta first-letter:uppercase">{titulo}</p>
        {dia !== hoy && (
          <button type="button" onClick={() => onDia(hoy)} className="min-h-11 rounded-full border-0 bg-seccion-fria px-4 font-sans text-base font-semibold text-verde-profundo cursor-pointer">
            Ir a hoy
          </button>
        )}
        <button type="button" className={flecha} aria-label="Semana anterior" onClick={() => onDia(sumarDias(dia, -7))}>
          <Flecha izquierda />
        </button>
        <button type="button" className={`${flecha} -mr-2`} aria-label="Semana siguiente" disabled={dias[0] > sumarDias(hoy, 14)} onClick={() => onDia(sumarDias(dia, 7))}>
          <Flecha />
        </button>
      </div>
      <ul className="m-0 grid list-none grid-cols-7 p-0">
        {dias.map((d, i) => {
          const sel = d === dia;
          const listo = completo(d);
          return (
            <li key={d} className="flex justify-center">
              <button
                type="button"
                aria-label={`${largo(d)}${d === hoy ? ", hoy" : ""}${listo ? ", día completo" : ""}`}
                aria-pressed={sel}
                onClick={() => onDia(d)}
                className="group flex w-full flex-col items-center gap-1 rounded-2xl border-0 bg-transparent px-0 py-1 font-sans cursor-pointer"
              >
                <span className="text-[15px] font-semibold text-tinta-suave">{LETRAS[i]}</span>
                <span
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full text-[19px] font-bold leading-none ${sel ? "bg-verde-profundo text-white" : d === hoy ? "text-verde-profundo ring-2 ring-inset ring-verde-profundo" : "text-tinta group-hover:bg-seccion-fria"}`}
                >
                  {aFecha(d).getDate()}
                </span>
                <span className="flex h-4 items-center text-verde-profundo">{listo && <Visto tam={14} />}</span>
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
function Visto({ tam = 18 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="m3.5 9.5 3.7 3.7 7.3-8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Avance({ d }: { d: DiaMenu }) {
  return (
    <div className="grid shrink-0 justify-items-end gap-1.5 pb-1">
      <p className="m-0 text-base font-semibold text-tinta">
        {d.marcadas.length} de {d.asignadas.length}
        <span className="sr-only"> comidas marcadas</span>
      </p>
      <span aria-hidden="true" className="flex gap-1">
        {d.asignadas.map((m) => (
          <span key={m} className={`h-2 w-6 rounded-full ${d.marcadas.includes(m) ? "bg-verde-profundo" : "bg-borde"}`} />
        ))}
      </span>
    </div>
  );
}

function LineaDelDia({ patientId, dia, hoy, d, puedeAnotar, vos }: { patientId: string; dia: string; hoy: string; d: DiaMenu; puedeAnotar: boolean; vos: boolean }) {
  const { data: elecciones } = useElecciones(patientId);
  const ahora = dia === hoy ? momentoDeLaHora(new Date()) : null;
  const falta = (m: Momento) => !d.marcadas.includes(m);
  // Se abre sola la comida que toca ahora, si falta marcarla.
  const [abierta, setAbierta] = useState<Momento | null>(() => (ahora && d.asignadas.includes(ahora) && falta(ahora) ? ahora : puedeAnotar && dia !== hoy ? (d.asignadas.find(falta) ?? null) : null));
  return (
    <ol className="m-0 grid list-none gap-1 p-0">
      {d.asignadas.map((m, i) => (
        <Comida
          key={m}
          patientId={patientId}
          dia={dia}
          momento={m}
          opciones={d.comidas[m]!}
          elegida={elecciones?.find((e) => e.fecha === dia && e.momento === m)}
          ahora={ahora === m}
          ultima={i === d.asignadas.length - 1}
          abierta={abierta === m}
          onAbrir={(si) => setAbierta(si ? m : null)}
          puedeAnotar={puedeAnotar}
          vos={vos}
        />
      ))}
    </ol>
  );
}

function Comida({ patientId, dia, momento, opciones, elegida, ahora, ultima, abierta, onAbrir, puedeAnotar, vos }: { patientId: string; dia: string; momento: Momento; opciones: OpcionMenu[]; elegida?: Eleccion; ahora: boolean; ultima: boolean; abierta: boolean; onAbrir: (si: boolean) => void; puedeAnotar: boolean; vos: boolean }) {
  const m = MOMENTOS.find((x) => x.id === momento)!;
  const elegir = useElegirComida();
  const [otra, setOtra] = useState(false);
  const [texto, setTexto] = useState("");
  const cabeza = useRef<HTMLButtonElement>(null);
  const comio = vos ? "Comí" : "Comió";
  const noComio = elegida?.opcion === NO_COMIO && !elegida.del_menu;
  // Al marcar, la comida se cierra y el renglón muestra lo elegido.
  const poner = (opcion: string | null, delMenu = true) => {
    elegir.mutate({ patientId, fecha: dia, momento, opcion, delMenu });
    setOtra(false);
    setTexto("");
    if (opcion !== null) {
      onAbrir(false);
      cabeza.current?.focus({ preventScroll: true });
    }
  };
  return (
    <li className={`relative rounded-[26px] pr-4 pl-[62px] ${abierta ? "bg-white shadow-elevada ring-1 ring-borde" : ""}`}>
      {/* La línea de tiempo y su marca, en forma de gota. */}
      {!ultima && <span aria-hidden="true" className="absolute bottom-[-18px] left-[31px] top-[54px] w-[2px] bg-borde" />}
      <span
        aria-hidden="true"
        className={`absolute left-[14px] top-[17px] inline-flex h-9 w-9 items-center justify-center rounded-[22%_50%_50%_50%] ${elegida ? "bg-verde-profundo text-white" : ahora ? "bg-mostaza-vital text-tinta" : "border-2 border-borde bg-fondo-papel"}`}
      >
        {elegida ? <Visto /> : ahora ? <span className="h-2.5 w-2.5 rounded-full bg-verde-profundo" /> : null}
      </span>
      <h3 className="m-0 font-normal">
        <button ref={cabeza} type="button" aria-expanded={abierta} onClick={() => onAbrir(!abierta)} className="flex min-h-[70px] w-full items-center gap-3 rounded-xl border-0 bg-transparent py-3 pl-0 pr-0 text-left font-sans text-tinta cursor-pointer">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 text-base font-semibold text-verde-profundo">
              {m.label}
              {ahora && !elegida && <span className="rounded-full bg-mostaza-vital px-2.5 text-[15px] font-bold leading-6 text-tinta">Ahora</span>}
            </span>
            {!abierta && (
              <span className={`mt-0.5 block text-[18px] leading-snug ${elegida ? "font-semibold" : ""}`}>{elegida ? (noComio ? `No ${comio.toLowerCase()}` : elegida.opcion) : opciones.map((o) => o.nombre).join(" o ")}</span>
            )}
            {abierta && opciones.length > 1 && <span className="mt-0.5 block text-[17px] text-tinta-suave">{puedeAnotar ? `Tocá lo que ${comio.toLowerCase()}. Todas valen igual.` : "Podés elegir: todas valen igual."}</span>}
          </span>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className={`shrink-0 text-verde-profundo transition-transform ${abierta ? "rotate-180" : ""}`}>
            <path d="M5 7.5 10 12.5l5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h3>
      {abierta && (
        <div className="se-abre grid gap-3 pb-4">
          <ul className="m-0 grid list-none divide-y divide-borde border-y border-borde p-0">
            {opciones.map((o) => {
              const si = !!elegida?.del_menu && elegida.opcion === o.nombre;
              const cuerpo = (
                <span className="min-w-0 flex-1">
                  <span className="block text-[18px] font-semibold leading-snug text-tinta">{o.nombre}</span>
                  {o.porcion && <span className="mt-0.5 block text-[17px] leading-snug text-tinta-suave">{o.porcion}</span>}
                </span>
              );
              return (
                <li key={o.nombre} className="py-1">
                  {puedeAnotar ? (
                    <button type="button" aria-pressed={si} onClick={() => poner(si ? null : o.nombre)} className="flex min-h-[60px] w-full items-center gap-3.5 rounded-xl border-0 bg-transparent px-0 py-2 text-left font-sans cursor-pointer">
                      <span aria-hidden="true" className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${si ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde-control bg-white"}`}>
                        {si && <Visto />}
                      </span>
                      <span className="sr-only">{comio}: </span>
                      {cuerpo}
                    </button>
                  ) : (
                    <div className="flex py-2">{cuerpo}</div>
                  )}
                  {o.preparacion && (
                    <details className={puedeAnotar ? "pl-[46px]" : ""}>
                      <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-verde-profundo">
                        Cómo se prepara<span className="sr-only"> {o.nombre}</span>
                      </summary>
                      <p className="m-0 mb-2 text-[17px] leading-relaxed text-tinta">{o.preparacion}</p>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
          {puedeAnotar && elegida && !elegida.del_menu && (
            <p className="m-0 flex flex-wrap items-center gap-x-3 text-[17px] text-tinta">
              <span>
                Anotado: <strong>{noComio ? `No ${comio.toLowerCase()}` : elegida.opcion}</strong>
              </span>
              <button type="button" className={enlace} onClick={() => poner(null)}>
                Quitar
              </button>
            </p>
          )}
          {puedeAnotar && !otra && (
            <div className="flex flex-wrap gap-x-6">
              <button type="button" className={enlace} onClick={() => setOtra(true)}>
                {comio} otra cosa
              </button>
              {!noComio && (
                <button type="button" className={enlace} onClick={() => poner(NO_COMIO, false)}>
                  No {comio.toLowerCase()}
                </button>
              )}
            </div>
          )}
          {puedeAnotar && otra && (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (texto.trim()) poner(texto.trim().slice(0, 200), false);
              }}
            >
              <label className="grid min-w-[180px] flex-1 gap-1.5 text-base font-semibold text-tinta">
                ¿Qué {vos ? "comiste" : "comió"}?
                <input autoFocus value={texto} maxLength={200} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: sopa de pollo" enterKeyHint="done" className="min-h-12 w-full rounded-2xl border-[1.5px] border-borde-control bg-white px-4 font-sans text-[17px] font-normal text-tinta" />
              </label>
              <button type="submit" disabled={!texto.trim()} className="min-h-12 rounded-full border-0 bg-verde-profundo px-6 font-sans text-base font-semibold text-white cursor-pointer disabled:opacity-50">
                Anotar
              </button>
            </form>
          )}
        </div>
      )}
      {elegir.isError && <p role="alert" className="m-0 pb-3 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
    </li>
  );
}

// Al completar el día: la invitación a evaluarlo, como la de la semana.
function CierreDelDia({ estado, to, nombre, hoy }: { estado: "completo" | "evaluado"; to: string; nombre: string | null; hoy: boolean }) {
  if (estado === "evaluado")
    return (
      <p role="status" className="m-0 flex flex-wrap items-center gap-x-3 pl-[14px] text-[17px] text-tinta">
        <span className="inline-flex items-center gap-2 font-semibold">
          <PlatoPorcion valor={100} tam={30} /> Día evaluado
        </span>
        <Link to={to} className="inline-flex min-h-11 items-center font-semibold text-verde-profundo underline decoration-dotted underline-offset-4">
          Ver o cambiar
        </Link>
      </p>
    );
  return (
    <section aria-labelledby="cierre-dia" className="se-abre relative overflow-hidden rounded-[30px] bg-[linear-gradient(135deg,#f9e6bd,#f4d096)] p-6 sm:p-7">
      <PlatoServido partes={{ verduras: 50, proteina: 25, harinas: 25 }} className="pointer-events-none absolute -right-[92px] -top-[34px] max-w-[250px] opacity-95 sm:-right-8 sm:max-w-[290px]" />
      <div className="relative max-w-[62%] sm:max-w-[56%]">
        <p role="status" className="m-0 text-[17px] font-bold text-tinta">¡Menú completo!</p>
        <h3 id="cierre-dia" className="m-0 mt-1 font-serif text-[27px] font-normal leading-[1.15] text-tinta">{nombre ? `Evaluar el día de comida de ${nombre}` : "Evaluar tu día de comida"}</h3>
      </div>
      <p className="relative m-0 mt-3 max-w-[440px] text-[17px] leading-relaxed text-tinta">Cuánto {nombre ? "comió" : "comiste"} {hoy ? "hoy" : "ese día"} y los vasos de agua. Es un minuto.</p>
      <Link to={to} className="relative mt-4 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-verde-profundo px-8 text-[18px] font-semibold text-white no-underline hover:bg-tinta sm:w-auto">
        Evaluar el día
      </Link>
    </section>
  );
}

function SinMenu({ participante, hayMenu }: { participante: boolean; hayMenu: boolean }) {
  return (
    <div className="grid justify-items-center gap-3 py-4 text-center">
      <PlatoServido className="max-w-[230px]" />
      <p className="m-0 font-serif text-[23px] leading-tight text-tinta">{hayMenu ? "Este día no tiene comidas" : "Todavía no hay menú para este día"}</p>
      <p className="m-0 max-w-[420px] text-[17px] leading-relaxed text-tinta-suave">{hayMenu ? "La nutricionista lo dejó libre." : "Aparece acá cuando tu nutricionista lo apruebe."} Clara puede darte ideas con lo que hay en casa.</p>
      <Button dense variant="secondary" to={rutaNutricion("cocina", participante)}>
        Ver qué cocinar
      </Button>
    </div>
  );
}

// Lo que dijo la nutricionista y lo que hay que cuidar en cada comida, listo
// para pasarlo a quien cocina (otro familiar, una cuidadora).
function Cuidados({ patientId, area, nombre, nota, notas }: { patientId: string; area: AreaNutricion | null; nombre: string | null; nota?: string | null; notas: string[] }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const [copiado, setCopiado] = useState(false);
  const alergias = Object.entries(perfil?.nutricion?.alergias ?? {}).filter(([, v]) => v).map(([k]) => ALERGIAS[k] ?? k);
  const textura = adaptarTextura(perfil?.nutricion);
  const consulta = area?.proxima_consulta && area.proxima_consulta >= hoyLocal() ? area.proxima_consulta : null;
  const paraCocinar = !!area?.indicaciones || alergias.length > 0 || textura.length > 0;
  if (!paraCocinar && !nota && !notas.length && !consulta) return null;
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
    <section className="grid gap-4 border-t border-borde pt-6" aria-labelledby="cuidados">
      <h2 id="cuidados" className={h2}>De tu nutricionista</h2>
      {nota && (
        <blockquote className="m-0 border-0 border-l-4 border-solid border-mostaza-vital pl-4 font-serif text-[21px] leading-snug text-tinta">«{nota}»</blockquote>
      )}
      <ul className="m-0 grid list-none gap-3 p-0 text-[17px] leading-relaxed text-tinta">
        {alergias.length > 0 && (
          <Renglon alerta>
            <strong className="text-alerta-texto">Alergia: {alergias.join(", ")}.</strong>
          </Renglon>
        )}
        {textura.map((t) => <Renglon key={t}>{t}</Renglon>)}
        {area?.indicaciones && (
          <Renglon>
            <span className="whitespace-pre-line">{area.indicaciones}</span>
          </Renglon>
        )}
        {notas.map((n) => <Renglon key={n}>{n}</Renglon>)}
        {consulta && (
          <Renglon>
            Próxima consulta: <strong>{largo(consulta)}</strong>.
          </Renglon>
        )}
      </ul>
      {paraCocinar && (
        <Button dense variant="secondary" className="justify-self-start" onClick={() => void pasar()}>
          {copiado ? "✓ Copiado" : "Pasárselo a quien cocina"}
        </Button>
      )}
      <span role="status" className="sr-only">{copiado ? "Indicaciones copiadas" : ""}</span>
    </section>
  );
}
function Renglon({ alerta = false, children }: { alerta?: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className={`mt-[9px] h-3 w-3 shrink-0 rounded-[22%_50%_50%_50%] ${alerta ? "bg-semaforo-rojo" : "bg-verde-serenidad"}`} />
      <span className="min-w-0">{children}</span>
    </li>
  );
}
