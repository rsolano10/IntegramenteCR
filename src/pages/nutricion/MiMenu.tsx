import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Visto } from "../../components/actividad/TarjetaActividad";
import { BroteEnCamino } from "../../components/nutricion/Brote";
import { useListaLocal } from "../../components/nutricion/Compras";
import { IconoMomento } from "../../components/nutricion/IconoMomento";
import { ElegirPorcion } from "../../components/nutricion/Registro";
import { Camino, TarjetaCamino } from "../../components/semana/Camino";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { avisoBreve } from "../../lib/avisoBreve";
import { DIAS_MENU, MOMENTOS, NO_COMIO, aFecha, menuPara, momentoDeLaHora, normalizarMenu, semanaDe, sumarDias, type DiaMenu, type Momento, type OpcionMenu } from "../../lib/menuNutricion";
import { PORCIONES, listaCompras, type Comida } from "../../lib/nutricion";
import { useAltoCamino } from "../../lib/useAltoCamino";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana, useNutricionPersona, useRegistrarIngesta } from "../../lib/useNutricion";
import { useElecciones, useElegirComida, type Eleccion } from "../../lib/useNutricionArea";
import { useFaltaTema } from "../../lib/usePreguntasCortas";
import { useParaMi } from "../../lib/useParaMi";
import { useCuidados } from "../../lib/useCuidados";
import { useRacha } from "../../lib/useRacha";

// «Mi menú»: el mismo camino de Mi semana. Los días en su lugar y, en el
// medio, la tarjeta del día con sus comidas; tocar una la anota ahí mismo:
// qué se comió y cuánto. Brote vive en el paisaje. El agua se anota en
// Mediciones; las indicaciones y las compras tienen su página. Nunca se
// muestran calorías.

const enlace = "inline-flex min-h-11 items-center border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
const corto = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
const nombreDia = (iso: string) => DIAS_MENU[(aFecha(iso).getDay() + 6) % 7];
const PRINCIPALES: Momento[] = ["desayuno", "almuerzo", "cena"];
const esPrincipal = (m: Momento): m is Comida => PRINCIPALES.includes(m);

export function MiMenu({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const hoy = hoyLocal();
  // El día que se mira va en la dirección, para volver al mismo desde un plato.
  const [params, setParams] = useSearchParams();
  const pedido = params.get("dia") ?? "";
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(pedido) ? pedido : hoy;
  const setDia = (d: string) => setParams(d === hoy ? {} : { dia: d }, { replace: true, preventScrollReset: true });
  const { data: menus, isError } = useMenusSemana(paciente?.id);
  const { data: persona } = useNutricionPersona(paciente?.id);
  const { data: elecciones } = useElecciones(paciente?.id);
  const diaMenu = useDiaMenu(paciente?.id);
  const racha = useRacha(paciente?.id);
  const faltanGustos = useFaltaTema(paciente, "comida");
  const aprobados = useMemo(() => (menus ?? []).filter((m) => m.estado === "aprobado"), [menus]);

  // Lo primero que se anota en el día: Brote salta.
  const antes = useRef<boolean | null>(null);
  const [festeja, setFesteja] = useState(0);
  useEffect(() => {
    if (!racha) return;
    if (antes.current === false && racha.hoy) {
      setFesteja((n) => n + 1);
      avisoBreve(racha.dias === 1 ? "¡Brote despertó! Empieza la racha." : `¡${racha.dias} días seguidos! Brote está feliz.`);
    }
    antes.current = racha.hoy;
  }, [racha]);

  if (!paciente) return null;
  const vale = menuPara(aprobados, dia);
  const semana = semanaDe(dia);
  const esta = semana.includes(hoy);
  const listo = !!diaMenu && !!persona && !!elecciones;
  const cuentaDe = (f: string) => {
    const x = diaMenu!(f);
    const total = x.asignadas.length;
    const libres = elecciones!.filter((e) => e.fecha === f).length;
    if (!total) return libres ? `${libres} ${libres === 1 ? "anotada" : "anotadas"}` : "Sin menú";
    return f > hoy ? `${total} ${total === 1 ? "comida" : "comidas"}` : `${x.marcadas.length} de ${total} anotadas`;
  };
  const lleno = (f: string) => ["completo", "evaluado"].includes(diaMenu!(f).estado);
  const d = listo ? diaMenu(dia) : null;
  const conMenu = listo ? semana.filter((f) => diaMenu!(f).asignadas.length > 0) : [];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {isError || !d ? (
        <>
          <h1 className="m-0 font-serif text-portada font-normal leading-none text-tinta">Mi menú</h1>
          {isError ? <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer el menú. Revisá tu conexión.</p> : <p className="m-0 text-base text-tinta-suave">Cargando…</p>}
        </>
      ) : (
        <div>
          <Camino
            etiqueta={esta ? "El menú de esta semana" : "El menú de la semana"}
            paradas={semana.map((f) => ({ clave: f, dia: nombreDia(f), numero: aFecha(f).getDate(), tiempo: f < hoy ? "paso" : f > hoy ? "falta" : "hoy", completo: lleno(f), cuenta: cuentaDe(f) }))}
            elegido={semana.indexOf(dia)}
            onElegir={(i) => setDia(semana[i])}
            completa={conMenu.length > 0 && conMenu.every(lleno)}
            encabezado={
              <div className="relative mb-1.5 min-h-[68px] px-4.5 pr-32 max-sm:[@media(max-height:700px)]:mb-0">
                <h1 className="m-0 font-serif text-[25px] font-normal leading-tight text-tinta">Mi menú</h1>
                <p className="m-0 text-base leading-snug text-tinta">{!esta ? `Semana del ${corto(semana[0])}` : lleno(hoy) ? "¡El de hoy está completo!" : diaMenu!(hoy).asignadas.length ? `Hoy: ${cuentaDe(hoy)}` : "Esta semana"}</p>
              </div>
            }
            esquina={racha ? <BroteEnCamino r={racha} festeja={festeja} vos={vos} /> : undefined}
            tarjeta={(onHoy) => (
              <TarjetaCamino dia={nombreDia(dia)} numero={aFecha(dia).getDate()} esHoy={dia === hoy} cuenta={cuentaDe(dia)} onHoy={onHoy ?? (esta ? undefined : () => setDia(hoy))}>
                {dia > hoy || dia < sumarDias(hoy, -7) ? (
                  <ComidasParaVer key={dia} d={d} dia={dia} participante={participante} vino={dia < hoy ? elecciones!.filter((e) => e.fecha === dia) : null} />
                ) : (
                  <ComidasDelDia key={dia} patientId={paciente.id} hoy={hoy} dia={dia} d={d} vos={vos} large={participante} />
                )}
              </TarjetaCamino>
            )}
          />
          {/* Las semanas de al lado: la cena del domingo se puede anotar el lunes. */}
          <nav aria-label="Otras semanas" className="mt-2 flex items-center justify-between gap-3">
            <button type="button" className={enlace} onClick={() => setDia(sumarDias(semana[6], -7))}>
              Semana anterior
            </button>
            {semana[0] <= sumarDias(hoy, 14) && (
              <button type="button" className={enlace} onClick={() => setDia(sumarDias(semana[0], 7))}>
                Semana siguiente
              </button>
            )}
          </nav>
          {d.asignadas.length === 0 && dia >= hoy && (
            <p className="m-0 mt-2 text-base leading-relaxed text-tinta-suave">
              {vale ? "La nutricionista dejó este día libre." : "El menú aparece acá cuando tu nutricionista lo apruebe."}{" "}
              <Link to={rutaNutricion("cocina", participante)} className="font-semibold text-verde-profundo underline decoration-dotted underline-offset-4">
                Ver qué cocinar
              </Link>
            </p>
          )}
          {vale?.sigue && d.asignadas.length > 0 && <p className="m-0 mt-2 text-base leading-relaxed text-tinta-suave">Sigue el menú de la semana del {corto(vale.menu.semana)}, hasta que la nutricionista apruebe otro.</p>}
        </div>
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

// Un día que viene (o uno que ya no se anota): cada plato abre cómo se hace.
function ComidasParaVer({ d, dia, participante, vino }: { d: DiaMenu; dia: string; participante: boolean; vino: Eleccion[] | null }) {
  const [entera, setEntera] = useState(false);
  const tope = TOPE[useAltoCamino()];
  if (!d.asignadas.length) return null;
  const ver = entera ? d.asignadas : d.asignadas.slice(0, tope);
  return (
    <>
      <ul className="m-0 list-none p-0">
        {ver.map((m) => {
          const e = vino?.find((x) => x.momento === m);
          return (
            <li key={m} className="flex items-start gap-3 px-4 py-1.5">
              <span className="mt-1 max-[374px]:hidden"><IconoMomento momento={m} lado={46} /></span>
              <div className="min-w-0 flex-1">
                <p className="m-0 text-base font-semibold leading-snug text-verde-profundo">{MOMENTOS.find((x) => x.id === m)!.label}</p>
                {e && !e.del_menu ? (
                  <p className="m-0 py-1 text-lectura leading-snug text-tinta-suave">{e.opcion}</p>
                ) : (
                  d.comidas[m]!.map((o, i) => (!e || e.opcion === o.nombre) && <EnlacePlato key={`${i}-${o.nombre}`} o={o} to={rutaReceta(participante, dia, m, i)} large={participante} />)
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {d.asignadas.length > tope && <VerTodas entera={entera} n={d.asignadas.length} onClick={() => setEntera((v) => !v)} />}
    </>
  );
}
function VerTodas({ entera, n, onClick }: { entera: boolean; n: number; onClick: () => void }) {
  return (
    <button type="button" aria-expanded={entera} onClick={onClick} className="min-h-12 w-full cursor-pointer border-0 border-t border-solid border-borde-suave bg-transparent font-sans text-base font-semibold text-verde-profundo hover:bg-campo">
      {entera ? "Ver menos" : `Ver las ${n} comidas`}
    </button>
  );
}
function EnlacePlato({ o, to, large }: { o: OpcionMenu; to: string; large: boolean }) {
  return (
    <Link to={to} className={`group flex min-h-11 items-center gap-2 py-0.5 font-semibold leading-snug text-tinta no-underline ${large ? "text-tarjeta" : "text-lectura"}`}>
      <span className="min-w-0 flex-1 group-hover:underline">
        {o.nombre}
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
// Cuántas entran en la tarjeta sin tapar los días de abajo, como en Mi semana.
const TOPE = { bajo: 1, medio: 3, alto: 5 } as const;
function ComidasDelDia({ patientId, dia, hoy, d, vos, large }: { patientId: string; dia: string; hoy: string; d: DiaMenu; vos: boolean; large: boolean }) {
  const { data: elecciones } = useElecciones(patientId);
  const { data: persona } = useNutricionPersona(patientId);
  const [abierta, setAbierta] = useState<Momento | null>(null);
  const [entera, setEntera] = useState(false);
  const tope = TOPE[useAltoCamino()];
  const elegida = (m: Momento) => elecciones?.find((e) => e.fecha === dia && e.momento === m);
  // Sin menú igual se puede anotar, si quieren: las tres comidas de siempre, y
  // las meriendas que ya se hayan anotado.
  const momentos = d.asignadas.length ? d.asignadas : MOMENTOS.map((m) => m.id).filter((m) => esPrincipal(m) || elegida(m));
  const porcionDe = (m: Momento) => (esPrincipal(m) ? (persona?.ingesta.find((i) => i.fecha === dia && i.comida === m)?.porcion ?? null) : null);
  const orden = (m: Momento) => MOMENTOS.findIndex((x) => x.id === m);
  const deAhora = momentoDeLaHora(new Date());
  const libres = momentos.filter((m) => !elegida(m));
  // La que toca: la de esta hora o la primera que falta después.
  const toca = dia === hoy ? (libres.find((m) => orden(m) >= orden(deAhora)) ?? libres[libres.length - 1]) : libres[0];

  if (abierta)
    return (
      <div key={abierta} className="se-abre border-0 border-t border-solid border-borde-suave px-4 pb-3 pt-3">
        <Registrar patientId={patientId} dia={dia} momento={abierta} opciones={d.comidas[abierta] ?? []} elegida={elegida(abierta)} porcion={porcionDe(abierta)} vos={vos} large={large} onCerrar={() => setAbierta(null)} />
      </div>
    );

  // Con más de las que entran se muestran seguidas, desde un poco antes de la
  // que toca.
  const desde = Math.max(0, Math.min((toca ? momentos.indexOf(toca) : 0) - (tope > 1 ? 1 : 0), momentos.length - tope));
  const ver = entera ? momentos : momentos.slice(desde, desde + tope);
  return (
    <>
      <ul className="m-0 list-none p-0">
        {ver.map((m) => (
          <li key={m}>
            <Comida momento={m} opciones={d.comidas[m] ?? []} elegida={elegida(m)} porcion={porcionDe(m)} toca={m === toca} yaPaso={dia < hoy || orden(m) <= orden(deAhora)} onAbrir={() => setAbierta(m)} vos={vos} large={large} />
          </li>
        ))}
      </ul>
      {momentos.length > tope && <VerTodas entera={entera} n={momentos.length} onClick={() => setEntera((v) => !v)} />}
    </>
  );
}

// Una comida en la tarjeta del día: tocarla la anota o la cambia.
function Comida({ momento, opciones, elegida, porcion, toca, yaPaso, onAbrir, vos, large }: { momento: Momento; opciones: OpcionMenu[]; elegida?: Eleccion; porcion: number | null; toca: boolean; yaPaso: boolean; onAbrir: () => void; vos: boolean; large: boolean }) {
  const m = MOMENTOS.find((x) => x.id === momento)!;
  const comio = vos ? "comí" : "comió";
  const noComio = !!elegida && !elegida.del_menu && elegida.opcion === NO_COMIO;
  const titulo = elegida ? (noComio ? `No ${comio}` : elegida.opcion) : (opciones[0]?.nombre ?? `¿Qué ${vos ? "comiste" : "comió"}?`);
  const otras = opciones.length - 1;
  const cuanto = !elegida || noComio || !esPrincipal(momento) ? null : porcion == null ? "¿Cuánto?" : PORCIONES.find((p) => p.valor === porcion)?.label;
  const etiqueta = elegida
    ? `${m.label}: ${titulo}${cuanto && porcion != null ? `, ${cuanto.toLowerCase()}` : ""}. ${cuanto && porcion == null ? `Contar cuánto ${comio}` : "Cambiar"}`
    : `Registrar ${m.articulo} ${m.label.toLowerCase()}: ${titulo}`;
  const boton = "shrink-0 rounded-full border-[1.5px] border-verde-profundo px-3.5 py-2 text-base font-semibold max-[374px]:px-2.5";
  return (
    <button type="button" onClick={onAbrir} aria-label={etiqueta} className={`flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-4 py-2 text-left font-sans text-tinta hover:bg-campo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo ${large ? "min-h-17" : "min-h-15"}`}>
      {elegida ? (
        <span aria-hidden="true" className="mx-[9px] flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-seccion-fria text-semaforo-verde-texto max-[374px]:mx-0"><Visto /></span>
      ) : (
        <span className="shrink-0 max-[374px]:hidden"><IconoMomento momento={momento} lado={46} /></span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold leading-snug text-verde-profundo">{m.label}</span>
        <span className={`block leading-snug ${elegida ? "font-medium text-tinta-suave" : "font-semibold"} ${large ? "text-lectura" : "text-base"}`}>{titulo}</span>
        {!elegida && otras > 0 && <span className="block text-base leading-snug text-tinta-suave">{otras === 1 ? "y otra opción" : `y ${otras} opciones más`}</span>}
      </span>
      {cuanto ? (
        porcion == null ? <span className={`${boton} bg-white text-verde-profundo`}>{cuanto}</span> : <span className="shrink-0 text-base font-semibold text-semaforo-verde-texto">{cuanto}</span>
      ) : elegida ? null : toca ? (
        <span className={`${boton} bg-verde-profundo text-white`}>Registrar</span>
      ) : yaPaso ? (
        <span className={`${boton} bg-white text-verde-profundo`}>Registrar</span>
      ) : (
        <Flecha />
      )}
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
