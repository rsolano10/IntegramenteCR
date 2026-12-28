import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { useListaLocal } from "../../components/nutricion/Compras";
import { PlatoPorcion, PlatoServido } from "../../components/nutricion/Plato";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { MOMENTOS, NO_COMIO, aFecha, menuPara, momentoDeLaHora, normalizarMenu, semanaDe, sumarDias, type DiaMenu, type Momento, type OpcionMenu } from "../../lib/menuNutricion";
import { listaCompras } from "../../lib/nutricion";
import { nombrePila } from "../../lib/sesiones";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana } from "../../lib/useNutricion";
import { useElecciones, useElegirComida, type Eleccion } from "../../lib/useNutricionArea";
import { useFaltaTema } from "../../lib/usePreguntasCortas";
import { useParaMi } from "../../lib/useParaMi";
import { useCuidados } from "../../lib/useCuidados";

// «Mi menú»: la pantalla principal de Nutrición, y el menú es lo único
// grande. El día se lee como una línea de tiempo con todos los platos a la
// vista: tocar uno abre su página (RecetaMenu) y el círculo dice que se comió.
// Las indicaciones y las compras tienen su página, con un acceso al final.
// Al completar el día aparece «Evaluar el día»
// (cuánto comió y el agua, en EvaluarDia). Nunca se muestran calorías.

const enlace = "min-h-11 border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
const largo = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" });
const corto = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
const LETRAS = ["L", "K", "M", "J", "V", "S", "D"];

export function MiMenu({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const nombre = nombrePila(paciente?.nombre);
  const hoy = hoyLocal();
  // El día va en la dirección, para volver al mismo desde un plato.
  const [params, setParams] = useSearchParams();
  const pedido = params.get("dia") ?? "";
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(pedido) ? pedido : hoy;
  const setDia = (d: string) => setParams(d === hoy ? {} : { dia: d }, { replace: true });
  const { data: menus, isError } = useMenusSemana(paciente?.id);
  const diaMenu = useDiaMenu(paciente?.id);
  const faltanGustos = useFaltaTema(paciente, "comida");
  const aprobados = useMemo(() => (menus ?? []).filter((m) => m.estado === "aprobado"), [menus]);
  if (!paciente) return null;

  const vale = menuPara(aprobados, dia);
  const d = diaMenu?.(dia) ?? null;
  const puedeAnotar = dia <= hoy && dia >= sumarDias(hoy, -7);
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
            <LineaDelDia key={dia} patientId={paciente.id} dia={dia} hoy={hoy} d={d} puedeAnotar={puedeAnotar} vos={vos} participante={participante} />
            {puedeAnotar && (d.estado === "completo" || d.estado === "evaluado") && <CierreDelDia estado={d.estado} to={`${rutaNutricion("dia", participante)}?fecha=${dia}`} nombre={vos ? null : nombre} hoy={dia === hoy} />}
          </>
        )}
      </section>

      <Accesos patientId={paciente.id} participante={participante} />
      {/* Sus comidas y quién cocina: se pregunta acá, donde se usa. */}
      {!participante && faltanGustos && (
        <Link to="/app/cuenta/preguntas?tema=comida" className="inline-flex min-h-11 items-center justify-center text-center text-base font-semibold text-verde-profundo underline underline-offset-4 decoration-verde-serenidad/60">
          {vos ? "Contanos tus gustos de comida para armar mejor el menú" : "Contanos sus gustos de comida para armar mejor el menú"}
        </Link>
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

function LineaDelDia({ patientId, dia, hoy, d, puedeAnotar, vos, participante }: { patientId: string; dia: string; hoy: string; d: DiaMenu; puedeAnotar: boolean; vos: boolean; participante: boolean }) {
  const { data: elecciones } = useElecciones(patientId);
  const ahora = dia === hoy ? momentoDeLaHora(new Date()) : null;
  const orden = (m: Momento | null) => MOMENTOS.findIndex((x) => x.id === m);
  return (
    <ol className="m-0 grid list-none gap-3 p-0">
      {d.asignadas.map((m, i) => (
        <Comida
          key={m}
          patientId={patientId}
          dia={dia}
          momento={m}
          opciones={d.comidas[m]!}
          elegida={elecciones?.find((e) => e.fecha === dia && e.momento === m)}
          ahora={ahora === m}
          yaPaso={dia < hoy || orden(m) <= orden(ahora)}
          ultima={i === d.asignadas.length - 1}
          puedeAnotar={puedeAnotar}
          vos={vos}
          participante={participante}
        />
      ))}
    </ol>
  );
}

function Comida({ patientId, dia, momento, opciones, elegida, ahora, yaPaso, ultima, puedeAnotar, vos, participante }: { patientId: string; dia: string; momento: Momento; opciones: OpcionMenu[]; elegida?: Eleccion; ahora: boolean; yaPaso: boolean; ultima: boolean; puedeAnotar: boolean; vos: boolean; participante: boolean }) {
  const m = MOMENTOS.find((x) => x.id === momento)!;
  const elegir = useElegirComida();
  const [otra, setOtra] = useState(false);
  const [texto, setTexto] = useState("");
  const titulo = useRef<HTMLHeadingElement>(null);
  const comio = vos ? "Comí" : "Comió";
  const noComio = elegida?.opcion === NO_COMIO && !elegida.del_menu;
  const delMenu = elegida?.del_menu ? opciones.findIndex((o) => o.nombre === elegida.opcion) : -1;
  const poner = (opcion: string | null, delMenu = true) => {
    elegir.mutate({ patientId, fecha: dia, momento, opcion, delMenu });
    setOtra(false);
    setTexto("");
    titulo.current?.focus({ preventScroll: true });
  };
  const destacada = ahora && !elegida;
  // Ya marcada, queda solo lo que se comió.
  const aLaVista = elegida ? opciones.map((o, i) => ({ o, i })).filter(({ i }) => i === delMenu) : opciones.map((o, i) => ({ o, i }));
  return (
    <li className={`relative rounded-[26px] pb-2 pl-[62px] pr-2 pt-1.5 ${destacada ? "bg-white shadow-elevada ring-1 ring-borde" : ""}`}>
      {/* La línea de tiempo y su marca, en forma de gota. */}
      {!ultima && <span aria-hidden="true" className="absolute bottom-[-24px] left-[31px] top-[52px] w-[2px] bg-borde" />}
      <span
        aria-hidden="true"
        className={`absolute left-[14px] top-[10px] inline-flex h-9 w-9 items-center justify-center rounded-[22%_50%_50%_50%] ${elegida ? "bg-verde-profundo text-white" : ahora ? "bg-mostaza-vital text-tinta" : "border-2 border-borde bg-fondo-papel"}`}
      >
        {elegida ? <Visto /> : ahora ? <span className="h-2.5 w-2.5 rounded-full bg-verde-profundo" /> : null}
      </span>
      <div className="flex min-h-11 items-center gap-2 pr-2">
        <h3 ref={titulo} tabIndex={-1} className="m-0 font-sans text-base font-semibold text-verde-profundo focus:outline-none">{destacada ? m.corto : m.label}</h3>
        {destacada && <span className="rounded-full bg-mostaza-vital px-2.5 text-[15px] font-bold leading-6 text-tinta">Ahora</span>}
        {puedeAnotar && elegida && (
          <button type="button" className={`${enlace} ml-auto`} onClick={() => poner(null)}>
            Cambiar<span className="sr-only"> {m.label.toLowerCase()}</span>
          </button>
        )}
        {puedeAnotar && yaPaso && !elegida && !otra && (
          <button type="button" aria-label={`${m.label}: ${comio.toLowerCase()} otra cosa o no ${comio.toLowerCase()}`} className={`${enlace} ml-auto shrink-0`} onClick={() => setOtra(true)}>
            Otra cosa
          </button>
        )}
      </div>

      {elegida && delMenu < 0 && <p className="m-0 pb-2 text-[19px] font-semibold leading-snug text-tinta">{noComio ? `No ${comio.toLowerCase()}` : elegida.opcion}</p>}
      <ul className="m-0 grid list-none divide-y divide-borde p-0">
        {aLaVista.map(({ o, i }) => (
          <li key={`${i}-${o.nombre}`} className="flex items-center gap-1">
            <Link to={rutaReceta(participante, dia, momento, i)} className="group flex min-h-[60px] min-w-0 flex-1 items-center gap-1.5 rounded-xl py-2 text-tinta no-underline">
              <span className="min-w-0 flex-1">
                <span className="block text-[19px] font-semibold leading-snug group-hover:underline">{o.nombre}</span>
                {o.porcion && <span className="mt-0.5 block text-base leading-snug text-tinta-suave">{o.porcion}</span>}
              </span>
              <span className="shrink-0 text-verde-profundo"><Flecha /></span>
              <span className="sr-only">, ver cómo se hace</span>
            </Link>
            {/* Vacío hasta marcarlo: con un visto gris parecía ya elegido. */}
            {puedeAnotar && !elegida && (
              <button type="button" aria-label={`${comio}: ${o.nombre}`} onClick={() => poner(o.nombre)} className="group/c inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 cursor-pointer">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-borde-control bg-white group-hover/c:border-verde-profundo" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {puedeAnotar && otra && (
        <form
          className="se-abre grid gap-2 pb-2 pr-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (texto.trim()) poner(texto.trim().slice(0, 200), false);
          }}
        >
          <label className="grid gap-1.5 text-base font-semibold text-tinta">
            ¿Qué {vos ? "comiste" : "comió"}?
            <input autoFocus value={texto} maxLength={200} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: sopa de pollo" enterKeyHint="done" className="min-h-12 w-full rounded-2xl border-[1.5px] border-borde-control bg-white px-4 font-sans text-[17px] font-normal text-tinta" />
          </label>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <button type="submit" disabled={!texto.trim()} className="min-h-12 rounded-full border-0 bg-verde-profundo px-6 font-sans text-base font-semibold text-white cursor-pointer disabled:opacity-50">
              Anotar
            </button>
            <button type="button" className={enlace} onClick={() => poner(NO_COMIO, false)}>
              No {comio.toLowerCase()}
            </button>
            <button type="button" className={enlace} onClick={() => setOtra(false)}>
              Cancelar
            </button>
          </div>
        </form>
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

// Las indicaciones y las compras, en dos accesos chicos: el detalle está en
// su página. La alergia se lee siempre acá.
function Accesos({ patientId, participante }: { patientId: string; participante: boolean }) {
  const c = useCuidados(patientId);
  const { data: menus } = useMenusSemana(patientId);
  const [lista] = useListaLocal(patientId);
  const vale = menuPara((menus ?? []).filter((m) => m.estado === "aprobado"), hoyLocal());
  const delMenu = vale ? normalizarMenu(vale.menu.contenido).compras.length : 0;
  const faltan = listaCompras(lista.recetas).filter((x) => !lista.hechos.includes(x.item)).length;
  const conCompras = !participante && (delMenu > 0 || lista.recetas.length > 0);
  if (!c.hay && !conCompras) return null;
  return (
    <nav aria-label="Indicaciones y compras" className={`grid gap-3 ${c.hay && conCompras ? "grid-cols-2" : ""}`}>
      {c.hay && (
        <Acceso to={rutaNutricion("indicaciones", participante)} titulo="Indicaciones" icono={<path d="M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5ZM9 8.5h6M9 12h6M9 15.5h3.5" />}>
          {c.alergias.length ? <strong className="text-alerta-texto">Alergia: {c.alergias.join(", ")}</strong> : "De tu nutricionista"}
        </Acceso>
      )}
      {conCompras && (
        <Acceso to={rutaNutricion("compras", false)} titulo="Compras" icono={<path d="M4 9.5h16l-1.6 9a1.5 1.5 0 0 1-1.5 1.3H7.1a1.5 1.5 0 0 1-1.5-1.3L4 9.5ZM8.5 9.5 11 4M15.5 9.5 13 4M9.5 13v3.5M14.5 13v3.5" />}>
          {!lista.recetas.length ? "Para la semana" : faltan === 0 ? "Todo listo" : faltan === 1 ? "Falta 1 cosa" : `Faltan ${faltan} cosas`}
        </Acceso>
      )}
    </nav>
  );
}
function Acceso({ to, titulo, icono, children }: { to: string; titulo: string; icono: ReactNode; children: ReactNode }) {
  return (
    <Link to={to} className="flex min-h-[72px] items-center gap-3 rounded-[22px] bg-white px-4 py-3 text-tinta no-underline ring-1 ring-borde hover:ring-2 hover:ring-verde-serenidad">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="hidden shrink-0 text-verde-profundo min-[370px]:block">
        {icono}
      </svg>
      <span className="min-w-0">
        <span className="block text-[17px] font-semibold leading-snug">{titulo}</span>
        <span className="block text-[15px] leading-snug text-tinta-suave">{children}</span>
      </span>
    </Link>
  );
}
