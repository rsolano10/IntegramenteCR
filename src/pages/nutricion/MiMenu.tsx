import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { CajaMarca } from "../../components/hoy/CajaProximaSemana";
import { Linea, type Parada } from "../../components/hoy/Linea";
import { FichaRacha } from "../../components/nutricion/Brote";
import { useListaLocal } from "../../components/nutricion/Compras";
import { IconoMomento } from "../../components/nutricion/IconoMomento";
import { PlatoServido } from "../../components/nutricion/Plato";
import { AguaDelDia, ElegirPorcion } from "../../components/nutricion/Registro";
import { CajaAvance } from "../../components/ui/CajaAvance";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { avisoBreve } from "../../lib/avisoBreve";
import { MOMENTOS, NO_COMIO, aFecha, menuPara, momentoDeLaHora, normalizarMenu, sumarDias, type DiaMenu, type Momento, type OpcionMenu } from "../../lib/menuNutricion";
import { PORCIONES, listaCompras, type Comida } from "../../lib/nutricion";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana, useNutricionPersona, useRegistrarIngesta } from "../../lib/useNutricion";
import { useElecciones, useElegirComida, type Eleccion } from "../../lib/useNutricionArea";
import { useFaltaTema } from "../../lib/usePreguntasCortas";
import { useParaMi } from "../../lib/useParaMi";
import { useCuidados } from "../../lib/useCuidados";
import { useRacha } from "../../lib/useRacha";

// «Mi menú»: se usa igual que Hoy y Mi semana. La caja de avance, el día en
// una línea (lo anotado con visto, la comida de ahora destacada y lo que
// sigue) y los otros días en filas que se abren. Tocar una comida la anota
// ahí mismo: qué se comió y cuánto. El agua va siempre a mano. Las
// indicaciones y las compras tienen su página. Nunca se muestran calorías.

const enlace = "inline-flex min-h-11 items-center border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
const corto = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
const diaConNumero = (iso: string) => {
  const d = aFecha(iso).toLocaleDateString("es-CR", { weekday: "long" });
  return `${d.charAt(0).toUpperCase()}${d.slice(1)} ${aFecha(iso).getDate()}`;
};
const PRINCIPALES: Momento[] = ["desayuno", "almuerzo", "cena"];
const esPrincipal = (m: Momento): m is Comida => PRINCIPALES.includes(m);

export function MiMenu({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const hoy = hoyLocal();
  // El día abierto va en la dirección, para volver al mismo desde un plato.
  const [params] = useSearchParams();
  const pedido = params.get("dia");
  const { hash } = useLocation();
  const { data: menus, isError } = useMenusSemana(paciente?.id);
  const { data: persona } = useNutricionPersona(paciente?.id);
  const diaMenu = useDiaMenu(paciente?.id);
  const { data: elecciones } = useElecciones(paciente?.id);
  const racha = useRacha(paciente?.id);
  const faltanGustos = useFaltaTema(paciente, "comida");
  const aprobados = useMemo(() => (menus ?? []).filter((m) => m.estado === "aprobado"), [menus]);

  // Lo primero que se anota en el día: Brote salta.
  const antes = useRef<boolean | null>(null);
  const [salta, setSalta] = useState(false);
  useEffect(() => {
    if (!racha) return;
    if (antes.current === false && racha.hoy) {
      setSalta(true);
      avisoBreve(racha.dias === 1 ? "¡Brote despertó! Empieza la racha." : `¡${racha.dias} días seguidos! Brote está feliz.`);
    }
    if (!racha.hoy) setSalta(false);
    antes.current = racha.hoy;
  }, [racha]);

  const cargado = !!diaMenu && !!persona;
  useEffect(() => {
    if (!cargado) return;
    const id = hash ? hash.slice(1) : pedido && pedido !== hoy ? `dia-${pedido}` : null;
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [cargado, hash, pedido, hoy]);

  if (!paciente) return null;
  const vale = menuPara(aprobados, hoy);
  const d = diaMenu?.(hoy) ?? null;
  const ayerAtras = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, -(i + 1)));
  const adelante = Array.from({ length: 6 }, (_, i) => sumarDias(hoy, i + 1)).filter((x) => diaMenu && diaMenu(x).asignadas.length > 0);
  const comun = { patientId: paciente.id, hoy, vos, large: participante };
  const vasosDe = (f: string) => persona?.agua.find((a) => a.fecha === f)?.vasos ?? 0;
  const t = participante ? "text-lectura" : "text-base";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="flex min-h-14 items-center justify-between gap-3">
        <h1 className="m-0 font-serif text-portada font-normal leading-none text-tinta">Mi menú</h1>
        {racha && <FichaRacha r={racha} salta={salta} to={`${rutaNutricion("mediciones", participante)}#racha`} />}
      </div>

      {isError ? (
        <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer el menú. Revisá tu conexión.</p>
      ) : !d || !persona ? (
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      ) : (
        <>
          {d.asignadas.length > 0 ? (
            <Avance d={d} vos={vos} large={participante} />
          ) : (
            <CajaMarca
              etiqueta="Hoy"
              titulo={vale ? "Hoy no hay comidas en el menú" : "Todavía no hay menú"}
              detalle={vale ? "La nutricionista lo dejó libre." : "Aparece acá cuando tu nutricionista lo apruebe."}
              large={participante}
              ilustracion={(lado) => <span className="block" style={{ width: lado * 0.86 }}><PlatoServido /></span>}
            >
              <Link to={rutaNutricion("cocina", participante)} className={`mt-1 inline-flex min-h-11 items-center gap-1.5 font-semibold text-white underline decoration-white/50 underline-offset-4 ${t}`}>
                Ver qué cocinar <span aria-hidden="true">→</span>
              </Link>
            </CajaMarca>
          )}

          <section aria-labelledby="hoy-t">
            <h2 id="hoy-t" className="m-0 mb-3 flex items-center gap-2 text-lectura font-bold text-verde-profundo">
              {diaConNumero(hoy)}
              <span className="rounded-full bg-verde-profundo px-3 py-0.5 text-base text-white">Hoy</span>
            </h2>
            {vale?.sigue && d.asignadas.length > 0 && <p className="m-0 mb-3 text-base leading-relaxed text-tinta-suave">Sigue el menú de la semana del {corto(vale.menu.semana)}, hasta que la nutricionista apruebe otro.</p>}
            <ComidasDelDia {...comun} dia={hoy} d={d} />
            {d.estado === "completo" && d.aEvaluar.length > 0 && (
              <p className={`m-0 mt-3 ${participante ? "pl-10" : "pl-9"}`}>
                <Link to={`${rutaNutricion("dia", participante)}?fecha=${hoy}`} className={enlace}>
                  Falta contar cuánto {vos ? "comiste" : "comió"} en alguna
                </Link>
              </p>
            )}
            <div id="agua" className="mt-5 scroll-mt-24">
              <AguaDelDia patientId={paciente.id} fecha={hoy} vasos={vasosDe(hoy)} vos={vos} large={participante} />
            </div>
          </section>

          {adelante.length > 0 && (
            <Dias titulo="Los días que siguen">
              {adelante.map((f) => {
                const x = diaMenu!(f);
                return (
                  <Dia key={f} fecha={f} abierto={pedido === f} cuenta={`${x.asignadas.length} ${x.asignadas.length === 1 ? "comida" : "comidas"}`} large={participante}>
                    <ComidasQueVienen d={x} dia={f} participante={participante} />
                  </Dia>
                );
              })}
            </Dias>
          )}

          <Dias titulo="Lo que ya pasó">
            {ayerAtras.map((f) => {
              const x = diaMenu!(f);
              const total = x.asignadas.length;
              const vasos = vasosDe(f);
              const libres = elecciones?.filter((e) => e.fecha === f).length ?? 0;
              return (
                <Dia
                  key={f}
                  fecha={f}
                  abierto={pedido === f}
                  completo={total > 0 && x.marcadas.length === total}
                  cuenta={total ? `${x.marcadas.length} de ${total} anotadas` : libres ? `${libres} ${libres === 1 ? "anotada" : "anotadas"}` : vasos ? `${vasos} ${vasos === 1 ? "vaso" : "vasos"} de agua` : "Sin menú"}
                  large={participante}
                >
                  <div className="grid gap-3 px-3 pb-2 pt-1">
                    <ComidasDelDia {...comun} dia={f} d={x} />
                    <AguaDelDia patientId={paciente.id} fecha={f} vasos={vasos} vos={vos} large={participante} />
                  </div>
                </Dia>
              );
            })}
          </Dias>
        </>
      )}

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

function Avance({ d, vos, large }: { d: DiaMenu; vos: boolean; large: boolean }) {
  const [n, total] = [d.marcadas.length, d.asignadas.length];
  const faltan = total - n;
  const titulo = faltan === 0 ? "¡Menú completo!" : n === 0 ? "El menú de hoy" : vos ? "Vas muy bien" : "Van muy bien";
  const detalle = faltan === 0 ? "Gracias por contarnos. La nutricionista lo ve para ajustar el menú." : n === 0 ? "Tocá una comida para anotarla." : faltan === 1 ? "Falta anotar 1 comida." : `Faltan anotar ${faltan} comidas.`;
  return <CajaAvance hechas={n} total={total} titulo={titulo} detalle={detalle} large={large} resumen={`${n} de ${total} comidas anotadas`} />;
}

// ─── Los otros días, como en Mi semana ───
function Dias({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo}>
      <h2 className="m-0 mb-2.5 text-base font-semibold text-tinta-suave">{titulo}</h2>
      <ul className="m-0 list-none divide-y divide-borde-suave overflow-hidden rounded-[22px] border border-borde bg-white p-0">{children}</ul>
    </section>
  );
}
function Dia({ fecha, cuenta, completo = false, abierto, large, children }: { fecha: string; cuenta: string; completo?: boolean; abierto: boolean; large: boolean; children: ReactNode }) {
  // Lo de adentro se dibuja al abrirlo.
  const [visto, setVisto] = useState(abierto);
  return (
    <li id={`dia-${fecha}`} className="scroll-mt-24">
      <details className="group/dia" open={abierto || undefined} onToggle={(e) => e.currentTarget.open && setVisto(true)}>
        <summary className={`flex cursor-pointer list-none items-center gap-2.5 px-4 py-2 hover:bg-campo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo [&::-webkit-details-marker]:hidden ${large ? "min-h-16" : "min-h-14.5"}`}>
          <span className={`flex-1 font-semibold text-tinta ${large ? "text-tarjeta" : "text-lectura"}`}>{diaConNumero(fecha)}</span>
          <span className={`text-base ${completo ? "font-semibold text-semaforo-verde-texto" : "text-tinta-suave"}`}>{cuenta}</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-tinta-suave transition-transform group-open/dia:rotate-180 motion-reduce:transition-none">
            <path d="M5 9l7 7 7-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <div className="pb-2.5">{visto && children}</div>
      </details>
    </li>
  );
}

// Un día que viene: todavía no se anota; cada plato abre cómo se hace.
function ComidasQueVienen({ d, dia, participante }: { d: DiaMenu; dia: string; participante: boolean }) {
  return (
    <ul className="m-0 list-none p-0">
      {d.asignadas.map((m) => (
        <li key={m} className="flex items-start gap-3 px-4 py-2">
          <span className="mt-1"><IconoMomento momento={m} lado={46} /></span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-base font-semibold leading-snug text-verde-profundo">{MOMENTOS.find((x) => x.id === m)!.label}</p>
            {d.comidas[m]!.map((o, i) => (
              <EnlacePlato key={`${i}-${o.nombre}`} o={o} to={rutaReceta(participante, dia, m, i)} large={participante} />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
function EnlacePlato({ o, to, large }: { o: OpcionMenu; to: string; large: boolean }) {
  return (
    <Link to={to} className={`group flex min-h-12 items-center gap-2 py-1 font-semibold leading-snug text-tinta no-underline ${large ? "text-tarjeta" : "text-lectura"}`}>
      <span className="min-w-0 flex-1 group-hover:underline">
        {o.nombre}
        {o.porcion && <span className="block text-base font-normal text-tinta-suave">{o.porcion}</span>}
        <span className="sr-only">, cómo se hace</span>
      </span>
      <Flecha />
    </Link>
  );
}
function Flecha() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-tinta-suave">
      <path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ─── Las comidas de un día que ya se puede anotar ───
function ComidasDelDia({ patientId, dia, hoy, d, vos, large }: { patientId: string; dia: string; hoy: string; d: DiaMenu; vos: boolean; large: boolean }) {
  const { data: elecciones } = useElecciones(patientId);
  const { data: persona } = useNutricionPersona(patientId);
  const [abierta, setAbierta] = useState<Momento | null>(null);
  // Sin menú igual se puede anotar, si quieren: las tres comidas de siempre.
  const momentos = d.asignadas.length ? d.asignadas : PRINCIPALES;
  const elegida = (m: Momento) => elecciones?.find((e) => e.fecha === dia && e.momento === m);
  const libres = momentos.filter((m) => !elegida(m));
  const orden = (m: Momento) => MOMENTOS.findIndex((x) => x.id === m);
  const deAhora = momentoDeLaHora(new Date());
  // La destacada: la comida de esta hora o la primera que falta después.
  const destacada = dia === hoy ? (libres.find((m) => orden(m) >= orden(deAhora)) ?? libres[libres.length - 1]) : undefined;
  const paradas: Parada[] = momentos.map((m) => {
    const e = elegida(m);
    // Con una comida abierta, solo esa se destaca.
    const ahora = abierta ? m === abierta : m === destacada;
    return {
      clave: m,
      tipo: e ? "hecha" : ahora ? "ahora" : "sigue",
      centro: e ? (large ? 32 : 28) : undefined,
      cuerpo: (
        <Comida
          patientId={patientId}
          dia={dia}
          momento={m}
          opciones={d.comidas[m] ?? []}
          elegida={e}
          porcion={esPrincipal(m) ? (persona?.ingesta.find((i) => i.fecha === dia && i.comida === m)?.porcion ?? null) : null}
          destacada={ahora}
          yaPaso={dia < hoy || orden(m) <= orden(deAhora)}
          abierta={abierta === m}
          onAbrir={(si) => setAbierta(si ? m : null)}
          vos={vos}
          large={large}
        />
      ),
    };
  });
  return <Linea paradas={paradas} label={`Las comidas de ${dia === hoy ? "hoy" : diaConNumero(dia)}, en orden`} large={large} />;
}

function Comida({ patientId, dia, momento, opciones, elegida, porcion, destacada, yaPaso, abierta, onAbrir, vos, large }: { patientId: string; dia: string; momento: Momento; opciones: OpcionMenu[]; elegida?: Eleccion; porcion: number | null; destacada: boolean; yaPaso: boolean; abierta: boolean; onAbrir: (si: boolean) => void; vos: boolean; large: boolean }) {
  const m = MOMENTOS.find((x) => x.id === momento)!;
  const principal = esPrincipal(momento);
  const comio = vos ? "Comí" : "Comió";
  const noComio = !!elegida && !elegida.del_menu && elegida.opcion === NO_COMIO;
  const titulo = elegida ? (noComio ? `No ${comio.toLowerCase()}` : elegida.opcion) : opciones[0]?.nombre ?? `¿Qué ${vos ? "comiste" : "comió"}?`;
  const otras = opciones.length - 1;
  const tT = large ? "text-tarjeta" : "text-lectura";
  const marco = `rounded-[22px] border border-verde-serenidad bg-white ring-[3px] ring-verde-serenidad/15 shadow-media ${large ? "p-4.5" : "p-4"}`;

  if (abierta)
    return (
      <div className={`se-abre ${marco}`}>
        <Registrar patientId={patientId} dia={dia} momento={momento} opciones={opciones} elegida={elegida} porcion={porcion} vos={vos} large={large} onCerrar={() => onAbrir(false)} />
      </div>
    );

  if (elegida) {
    const cuanto = noComio || !principal ? null : porcion == null ? "¿Cuánto?" : PORCIONES.find((p) => p.valor === porcion)?.label;
    return (
      <button type="button" onClick={() => onAbrir(true)} aria-label={`${m.label}: ${titulo}${cuanto && porcion != null ? `, ${cuanto.toLowerCase()}` : ""}. ${cuanto && porcion == null ? `Contar cuánto ${comio.toLowerCase()}` : "Cambiar"}`} className={`flex w-full items-center gap-3 rounded-[14px] border-0 bg-transparent px-3 py-1.5 text-left font-sans cursor-pointer hover:bg-white focus-visible:outline-2 focus-visible:outline-verde-profundo ${large ? "min-h-16" : "min-h-14"}`}>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug text-verde-profundo">{m.label}</span>
          <span className={`block font-medium leading-snug text-tinta-suave ${large ? "text-lectura" : "text-base"}`}>{titulo}</span>
        </span>
        {cuanto && <span className={`shrink-0 text-base font-semibold ${porcion == null ? "rounded-full border-[1.5px] border-verde-profundo bg-white px-3 py-1.5 text-verde-profundo" : "text-semaforo-verde-texto"}`}>{cuanto}</span>}
      </button>
    );
  }

  if (destacada)
    return (
      <div className={`${marco} relative`}>
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => onAbrir(true)} className="absolute inset-0 rounded-[22px] border-0 bg-transparent cursor-pointer" />
        <div className="flex items-center gap-3.5">
          <span className="shrink-0"><IconoMomento momento={momento} lado={large ? 76 : 64} /></span>
          <div className="min-w-0">
            <p className={`m-0 font-bold leading-snug text-verde-profundo ${large ? "text-lectura" : "text-base"}`}>{m.label}</p>
            <h3 className={`m-0 mt-0.5 font-sans font-semibold leading-snug text-tinta ${large ? "text-seccion max-[374px]:text-tarjeta" : "text-tarjeta max-[374px]:text-lectura"}`}>{titulo}</h3>
            {otras > 0 && <p className="m-0 mt-0.5 text-base leading-snug text-tinta-suave">{otras === 1 ? `o ${opciones[1].nombre.charAt(0).toLowerCase()}${opciones[1].nombre.slice(1)}` : `y ${otras} opciones más`}</p>}
          </div>
        </div>
        <button type="button" onClick={() => onAbrir(true)} aria-label={`Registrar ${m.articulo} ${m.label.toLowerCase()}`} className={`relative z-10 mt-3.5 flex w-full items-center justify-center rounded-full border-0 bg-verde-profundo px-7 font-sans font-semibold text-white cursor-pointer hover:bg-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo ${large ? "min-h-15 text-tarjeta" : "min-h-12 text-lectura"}`}>
          Registrar
        </button>
      </div>
    );

  return (
    <button type="button" onClick={() => onAbrir(true)} aria-label={`Registrar ${m.articulo} ${m.label.toLowerCase()}: ${titulo}`} className={`group flex w-full items-center gap-3 rounded-[18px] border-0 bg-transparent px-3 py-2 text-left font-sans text-tinta cursor-pointer hover:bg-white focus-visible:outline-2 focus-visible:outline-verde-profundo ${large ? "min-h-19" : "min-h-17"}`}>
      <span className="shrink-0 max-[374px]:hidden"><IconoMomento momento={momento} lado={large ? 52 : 46} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold leading-snug text-verde-profundo">{m.label}</span>
        <span className={`block font-semibold leading-snug ${tT}`}>{titulo}</span>
        {otras > 0 && <span className="block text-base leading-snug text-tinta-suave">{otras === 1 ? "y otra opción" : `y ${otras} opciones más`}</span>}
      </span>
      {yaPaso ? <span className="shrink-0 rounded-full border-[1.5px] border-verde-profundo bg-white px-3.5 py-2 text-base font-semibold text-verde-profundo">Registrar</span> : <Flecha />}
    </button>
  );
}

// Anotar una comida, ahí mismo: primero qué, después cuánto. Cada toque se
// guarda.
function Registrar({ patientId, dia, momento, opciones, elegida, porcion, vos, large, onCerrar }: { patientId: string; dia: string; momento: Momento; opciones: OpcionMenu[]; elegida?: Eleccion; porcion: number | null; vos: boolean; large: boolean; onCerrar: () => void }) {
  const m = MOMENTOS.find((x) => x.id === momento)!;
  const elegir = useElegirComida();
  const registrar = useRegistrarIngesta();
  const principal = esPrincipal(momento);
  const noComio = !!elegida && !elegida.del_menu && elegida.opcion === NO_COMIO;
  const [paso, setPaso] = useState<"que" | "cuanto">(elegida && principal && !noComio ? "cuanto" : "que");
  const [otra, setOtra] = useState(opciones.length === 0);
  const [texto, setTexto] = useState(elegida && !elegida.del_menu && !noComio ? elegida.opcion : "");
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus({ preventScroll: true }), [paso]);
  const comio = vos ? "comiste" : "comió";
  const pasado = vos ? "comí" : "comió";
  const cerrar = () => {
    avisoBreve(`${m.label}: ${m.articulo === "la" ? "anotada" : "anotado"}.`);
    onCerrar();
  };
  const poner = (opcion: string, delMenu: boolean) => {
    elegir.mutate({ patientId, fecha: dia, momento, opcion, delMenu });
    const nada = !delMenu && opcion === NO_COMIO;
    // Lo que no se comió queda como «casi nada», para la nutricionista.
    if (principal && nada) registrar.mutate({ patientId, fecha: dia, comida: momento, porcion: 0 });
    // Antes decía «No comió»: el cuánto se pregunta de nuevo.
    else if (principal && noComio) registrar.mutate({ patientId, fecha: dia, comida: momento, porcion: null });
    if (principal && !nada) setPaso("cuanto");
    else cerrar();
  };
  const borrar = () => {
    elegir.mutate({ patientId, fecha: dia, momento, opcion: null });
    if (principal && porcion != null) registrar.mutate({ patientId, fecha: dia, comida: momento, porcion: null });
    onCerrar();
  };
  const tT = large ? "text-tarjeta" : "text-lectura";
  return (
    <div className="grid gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-base font-bold leading-snug text-verde-profundo">{m.label}</p>
          <h3 ref={titulo} tabIndex={-1} className="m-0 mt-0.5 font-serif text-seccion font-normal leading-tight text-tinta focus:outline-none">{paso === "que" ? `¿Qué ${comio}?` : `¿Cuánto ${comio}?`}</h3>
        </div>
        <button type="button" onClick={onCerrar} aria-label="Cerrar" className="-mr-1.5 -mt-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-tinta-suave cursor-pointer hover:bg-campo">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg>
        </button>
      </div>

      {paso === "cuanto" ? (
        <>
          <p className={`m-0 leading-snug text-tinta-suave ${tT}`}>{elegida?.opcion}</p>
          <ElegirPorcion
            valor={porcion}
            onElegir={(p) => {
              registrar.mutate({ patientId, fecha: dia, comida: momento as Comida, porcion: p });
              cerrar();
            }}
          />
          <button type="button" className={enlace} onClick={() => setPaso("que")}>
            Cambiar qué {comio}
          </button>
        </>
      ) : (
        <>
          {opciones.length > 0 && (
            <ul className="m-0 grid list-none gap-2.5 p-0">
              {opciones.map((o, i) => {
                const si = !!elegida?.del_menu && elegida.opcion === o.nombre;
                return (
                  <li key={`${i}-${o.nombre}`} className={`rounded-fila border-[1.5px] ${si ? "border-verde-profundo bg-seccion-fria" : "border-borde-control/60 bg-white"}`}>
                    <button type="button" aria-pressed={si} onClick={() => poner(o.nombre, true)} className="flex min-h-14 w-full items-center gap-3 rounded-fila border-0 bg-transparent px-3.5 pb-1 pt-3 text-left font-sans text-tinta cursor-pointer">
                      <span aria-hidden="true" className={`h-6 w-6 shrink-0 rounded-full border-2 ${si ? "border-[7px] border-verde-profundo" : "border-borde-control"} bg-white`} />
                      <span className="min-w-0 flex-1">
                        <span className={`block font-semibold leading-snug ${tT}`}>{o.nombre}</span>
                        {o.porcion && <span className="block text-base leading-snug text-tinta-suave">{o.porcion}</span>}
                      </span>
                    </button>
                    <Link to={rutaReceta(large, dia, momento, i)} className={`${enlace} ml-[50px]`}>
                      Cómo se hace<span className="sr-only">: {o.nombre}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {otra ? (
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (texto.trim()) poner(texto.trim().slice(0, 200), false);
              }}
            >
              <label className="grid gap-1.5 text-base font-semibold text-tinta">
                {opciones.length ? "¿Qué otra cosa?" : "Escribilo en pocas palabras"}
                <input autoFocus={opciones.length > 0} value={texto} maxLength={200} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: sopa de pollo" enterKeyHint="done" className={`min-h-12 w-full rounded-campo border-[1.5px] border-borde-control bg-white px-4 font-sans font-normal text-tinta ${tT}`} />
              </label>
              <button type="submit" disabled={!texto.trim()} className={`rounded-full border-0 bg-verde-profundo px-6 font-sans font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${large ? "min-h-15 text-tarjeta" : "min-h-12 text-lectura"}`}>
                Anotar
              </button>
            </form>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-6">
            {!otra && (
              <button type="button" className={enlace} onClick={() => setOtra(true)}>
                {vos ? "Comí" : "Comió"} otra cosa
              </button>
            )}
            <button type="button" className={enlace} onClick={() => poner(NO_COMIO, false)}>
              No {pasado}
            </button>
            {elegida && (
              <button type="button" className={enlace} onClick={borrar}>
                Borrar lo anotado
              </button>
            )}
          </div>
        </>
      )}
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
