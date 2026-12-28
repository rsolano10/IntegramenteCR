import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { CajaRacha } from "../../components/nutricion/Brote";
import { Cuerpo } from "../../components/nutricion/Cuerpo";
import { VerInforme } from "../../components/nutricion/VerInforme";
import { LineaMetrica, type Punto } from "../../components/nutricion/LineaMetrica";
import { PlatoPorcion } from "../../components/nutricion/Plato";
import { Button } from "../../components/ui/Button";
import { rutaNutricion } from "../../lib/areas";
import { cambio, fraseCambio } from "../../lib/composicion";
import { aFecha } from "../../lib/menuNutricion";
import { metaVasos } from "../../lib/nutricion";
import { nombrePila } from "../../lib/sesiones";
import { fraseSemana, porcionEnPalabras, semanaTablero, type SemanaTablero } from "../../lib/tableroNutricion";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useNutricionPersona, useSumarVasos } from "../../lib/useNutricion";
import { useAreaNutricion, useComposicion, useResumenesNutricion, type ResumenNutricion } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";
import { useRacha } from "../../lib/useRacha";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";
import { Medidas } from "../familiar/Comida";

// «Mediciones»: el tablero de la persona, para motivar sin mentir. Arriba, la
// semana en una frase; después Brote y la racha, cuánto comió, el agua y el
// menú (desde cada caja se puede anotar); el cuerpo en una figura con sus
// zonas, como en el informe; lo que dice la nutricionista y los informes
// originales. La persona participante ve la versión corta.

const h2 = "m-0 font-serif font-normal text-seccion leading-tight text-tinta";
const ficha = "min-w-0 rounded-caja bg-white p-4.5 ring-1 ring-borde sm:p-5";
const rotulo = "m-0 font-sans text-base font-semibold text-verde-profundo";
const fecha = (iso: string) => (iso.length > 10 ? new Date(iso) : aFecha(iso)).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" });
const letra = (iso: string) => "DLKMJVS"[aFecha(iso).getDay()];
const diaLargo = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { weekday: "long", day: "numeric" });

export function Mediciones({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const nombre = nombrePila(paciente?.nombre);
  const pid = paciente?.id;
  const { data: todas, isPending, isError } = useComposicion(pid);
  const { data: persona } = useNutricionPersona(pid);
  const { data: resumenes } = useResumenesNutricion(pid);
  const { data: area } = useAreaNutricion(pid);
  const diaMenu = useDiaMenu(pid);
  const comps = useMemo(() => (todas ?? []).filter((c) => c.estado === "confirmada"), [todas]);
  const hoy = hoyLocal();
  const semana = useMemo(() => (persona ? semanaTablero(hoy, persona, diaMenu) : null), [persona, diaMenu, hoy]);

  useEffect(() => {
    if (!isPending && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [isPending]);
  const racha = useRacha(pid);
  if (!paciente) return null;

  const pesos: Punto[] = (persona?.medidas ?? []).filter((m) => m.peso_kg != null).map((m) => ({ fecha: m.fecha, valor: Number(m.peso_kg) })).reverse();
  const aprobados = (resumenes ?? []).filter((r) => r.estado === "aprobado");
  const consulta = area?.proxima_consulta && area.proxima_consulta >= hoy ? area.proxima_consulta : null;

  const menu = rutaNutricion("menu", participante);

  return (
    <div className="grid gap-9">
      <div className="grid gap-3">
        {semana && <Portada s={semana} vos={vos} nombre={nombre} menu={menu} />}
        {racha && <CajaRacha r={racha} menu={menu} vos={vos} />}
        {semana && (
          <div className="grid grid-cols-2 gap-3">
            <CuantoComio s={semana} vos={vos} menu={menu} hoy={hoy} />
            <Agua s={semana} patientId={paciente.id} ancha={!semana.asignadas} hoy={hoy} />
            {semana.asignadas > 0 && <ConElMenu s={semana} menu={menu} />}
          </div>
        )}
        {consulta && <Consulta iso={consulta} hoy={hoy} explica={comps.length === 0} />}
      </div>

      {isError && <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer las mediciones. Revisá tu conexión.</p>}
      {comps.length > 0 ? (
        <Cuerpo comps={comps} participante={participante} meta={area?.meta_peso ?? null} />
      ) : pesos.length > 1 ? (
        <section className="grid gap-3" aria-labelledby="peso-casa">
          <h2 id="peso-casa" className={h2}>El peso en casa</h2>
          <div className={`${ficha} grid gap-3`}>
            <p className="m-0 text-lectura text-tinta">{fraseCambio(cambio("peso", pesos[pesos.length - 2].valor, pesos[pesos.length - 1].valor, area?.meta_peso ?? null))}</p>
            <LineaMetrica clave="peso" label="Peso" puntos={pesos} />
          </div>
        </section>
      ) : null}

      {aprobados.length > 0 && <Resumen r={aprobados[0]} anteriores={participante ? [] : aprobados.slice(1)} />}

      {!!area?.metas?.length && (
        <section className="grid gap-3" aria-labelledby="metas">
          <h2 id="metas" className={h2}>Lo que estamos buscando</h2>
          <ul className="m-0 grid list-none gap-2.5 p-0 text-lectura leading-relaxed text-tinta">
            {area.metas.map((m) => (
              <li key={m} className="flex gap-3">
                <span aria-hidden="true" className="mt-2 h-3.5 w-3.5 shrink-0 rounded-[22%_50%_50%_50%] bg-[#e8b857]" />
                {m}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!participante && comps.length > 0 && (
        <section aria-labelledby="informes">
          <h2 id="informes" className={`${h2} mb-2`}>Informes de la clínica</h2>
          <ul className="m-0 grid list-none divide-y divide-borde border-y border-borde p-0">
            {comps.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="text-lectura font-semibold text-tinta">{fecha(c.fecha)}</span>
                {c.archivo_path ? <VerInforme path={c.archivo_path} mime={c.archivo_mime} fecha={fecha(c.fecha)} /> : <span className="text-base text-tinta-suave">Sin archivo</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!participante && <Medidas patientId={paciente.id} nombre={vos ? null : nombre} />}
    </div>
  );
}

// ─── La semana ───
function Portada({ s, vos, nombre, menu }: { s: SemanaTablero; vos: boolean; nombre: string | null; menu: string }) {
  const frase = fraseSemana(s, vos);
  const comidas = `${s.marcadas} ${s.marcadas === 1 ? "comida" : "comidas"}`;
  return (
    <header className="relative overflow-hidden rounded-caja bg-[linear-gradient(135deg,#f9e6bd,#f4d096)] px-6 pb-7 pt-6 sm:px-8 sm:pb-9 sm:pt-8">
      {/* Las gotas de la marca, de fondo. */}
      <svg viewBox="0 0 200 200" aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-12 h-[230px] w-[230px]">
        <g fill="#fff">
          <path d="M0 0H50A50 50 0 1 1 0 50Z" transform="translate(110 110) rotate(180)" opacity="0.38" />
          <path d="M0 0H50A50 50 0 1 1 0 50Z" transform="translate(120 104) rotate(-90) scale(0.7)" opacity="0.28" />
          <path d="M0 0H50A50 50 0 1 1 0 50Z" transform="translate(104 120) rotate(90) scale(0.7)" opacity="0.28" />
        </g>
      </svg>
      <h1 className="relative m-0 font-sans text-lectura font-bold leading-snug text-tinta">{vos || !nombre ? "Así vas" : `Así va ${nombre}`}</h1>
      <p className="relative m-0 mt-2 max-w-[520px] font-serif text-titulo leading-[1.18] text-tinta sm:text-portada">{frase ?? (s.marcadas ? `${vos ? "Marcaste" : "Marcaron"} ${comidas} esta semana.` : "Todavía no hay datos de esta semana.")}</p>
      <p className="relative m-0 mt-3 max-w-[460px] text-base leading-relaxed text-tinta">
        {!frase ? `Anotá las comidas de hoy y contanos cuánto ${vos ? "comiste" : "comió"}. ${s.marcadas ? "Así vemos cómo va." : "Con eso empieza a llenarse."}` : s.porcion != null && s.porcion < 50 ? `En los últimos 7 días. ${vos ? "Estás" : "Está"} comiendo poco: vale la pena contárselo a la nutricionista.` : `En los últimos 7 días, según lo que ${vos ? "anotaste" : "anotaron"}.`}
      </p>
      {!frase && (
        <div className="relative mt-4">
          <Button to={menu}>Ir al menú de hoy</Button>
        </div>
      )}
    </header>
  );
}

// Las tres cajas de la semana también sirven para anotar: cada día y cada
// botón llevan a Mi menú, en el lugar justo.
const anotar = "mt-auto inline-flex min-h-12 w-full items-center justify-center rounded-full border-[1.5px] border-verde-profundo bg-white px-2 text-center text-base font-semibold leading-tight text-verde-profundo no-underline hover:bg-fila-fria";

function CuantoComio({ s, vos, menu, hoy }: { s: SemanaTablero; vos: boolean; menu: string; hoy: string }) {
  return (
    <section aria-labelledby="t-comio" className={`${ficha} col-span-2 grid gap-3.5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="t-comio" className={rotulo}>{vos ? "Cuánto comiste" : "Cuánto comió"}</h2>
        {s.porcion != null && <p className="m-0 font-serif text-seccion leading-none text-tinta"><span className="inline-block first-letter:uppercase">{porcionEnPalabras(s.porcion)}</span></p>}
      </div>
      <ul className="m-0 grid list-none grid-cols-7 p-0">
        {s.dias.map((d) => (
          <li key={d.fecha}>
            <Link to={d.fecha === hoy ? menu : `${menu}?dia=${d.fecha}`} aria-label={`${diaLargo(d.fecha)}: ${d.porcion == null ? "sin anotar" : porcionEnPalabras(d.porcion)}. Anotar o cambiar`} className="grid grid-cols-[minmax(0,1fr)] justify-items-center gap-1.5 rounded-campo px-px py-1 text-tinta-suave no-underline hover:bg-fila-fria">
              <PlatoPorcion valor={d.porcion} tam={38} />
              <span aria-hidden="true" className="text-base font-semibold">{letra(d.fecha)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link to={menu} className={anotar}>Registrar una comida</Link>
    </section>
  );
}

// El agua se anota acá: un toque suma un vaso de hoy.
function Agua({ s, patientId, ancha, hoy }: { s: SemanaTablero; patientId: string; ancha: boolean; hoy: string }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const sumar = useSumarVasos();
  const meta = metaVasos(perfil?.nutricion);
  const tope = Math.max(meta ?? 0, 4, ...s.dias.map((d) => d.vasos ?? 0));
  const deHoy = s.dias.find((d) => d.fecha === hoy)?.vasos ?? 0;
  return (
    <section id="agua" aria-labelledby="t-agua" className={`${ficha} ${ancha ? "col-span-2" : ""} flex scroll-mt-24 flex-col gap-4`}>
      <div>
        <h2 id="t-agua" className={rotulo}>Agua de hoy</h2>
        <p aria-live="polite" className="m-0 mt-1 font-serif text-titulo leading-none text-tinta">
          {deHoy}
          <span className="font-sans text-base text-tinta-suave"> {deHoy === 1 ? "vaso" : "vasos"}</span>
        </p>
      </div>
      <ul className="m-0 grid list-none grid-cols-7 items-end gap-1 p-0">
        {s.dias.map((d) => (
          <li key={d.fecha} className="grid justify-items-center gap-1">
            <span aria-hidden="true" className="flex h-16 w-full max-w-4 items-end">
              {d.vasos == null ? <span className="h-[3px] w-full rounded-full bg-borde" /> : <span className="w-full rounded-t-[4px] bg-[#6a969c]" style={{ height: `${(d.vasos / tope) * 100}%` }} />}
            </span>
            <span aria-hidden="true" className="text-base font-semibold text-tinta-suave">{letra(d.fecha)}</span>
            <span className="sr-only">{diaLargo(d.fecha)}: {d.vasos == null ? "sin anotar" : `${d.vasos} vasos`}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto grid gap-1">
        <button type="button" disabled={sumar.isPending || deHoy >= 30} onClick={() => sumar.mutate({ patientId, fecha: hoy, delta: 1 })} className={`${anotar} cursor-pointer font-sans`}>
          Sumar un vaso
        </button>
        <button type="button" disabled={sumar.isPending || deHoy === 0} onClick={() => sumar.mutate({ patientId, fecha: hoy, delta: -1 })} className="min-h-11 cursor-pointer border-0 bg-transparent font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 disabled:invisible">
          Quitar uno
        </button>
        {sumar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
        {!meta && <p className="m-0 text-base leading-snug text-tinta-suave">Seguí la cantidad que dijo su médico.</p>}
      </div>
    </section>
  );
}

function ConElMenu({ s, menu }: { s: SemanaTablero; menu: string }) {
  const parte = s.marcadas / s.asignadas;
  const L = 2 * Math.PI * 40;
  return (
    <section aria-labelledby="t-menu" className={`${ficha} flex flex-col items-center gap-3`}>
      <h2 id="t-menu" className={`${rotulo} self-start`}>Comidas anotadas</h2>
      <svg viewBox="0 0 100 100" className="block w-full max-w-[104px]" aria-hidden="true">
        <circle cx="50" cy="50" r="40" fill="none" stroke="#f6e8c8" strokeWidth="11" />
        {parte > 0 && <circle cx="50" cy="50" r="40" fill="none" stroke="#b98a3a" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${parte * L} ${L}`} transform="rotate(-90 50 50)" />}
        <text x="50" y="59" textAnchor="middle" fontSize="27" className="font-serif" fill="var(--color-tinta)">{s.marcadas}</text>
      </svg>
      <p className="m-0 text-center text-base leading-snug text-tinta-suave">
        <span className="sr-only">{s.marcadas} </span>de {s.asignadas} del menú
      </p>
      <Link to={menu} className={anotar}>Ver el menú</Link>
    </section>
  );
}

function Consulta({ iso, hoy, explica }: { iso: string; hoy: string; explica: boolean }) {
  const n = Math.round((aFecha(iso).getTime() - aFecha(hoy).getTime()) / 86_400_000);
  return (
    <section aria-labelledby="t-consulta" className={`${ficha} flex items-center gap-4`}>
      <p className="m-0 w-[84px] shrink-0 rounded-fila bg-seccion-fria py-2.5 text-center text-tinta">
        <span className="block font-serif text-portada leading-none">{aFecha(iso).getDate()}</span>
        <span className="block text-base font-semibold">{aFecha(iso).toLocaleDateString("es-CR", { month: "long" })}</span>
      </p>
      <div className="min-w-0">
        <h2 id="t-consulta" className="m-0 font-sans text-lectura font-semibold leading-snug text-tinta">Próxima consulta</h2>
        <p className="m-0 mt-1 text-base leading-relaxed text-tinta-suave">
          {n === 0 ? "Es hoy." : n === 1 ? "Es mañana." : `En ${n} días.`}
          {explica && " Ahí se miden el músculo, la grasa y el agua del cuerpo."}
        </p>
      </div>
    </section>
  );
}

function Resumen({ r, anteriores }: { r: ResumenNutricion; anteriores: ResumenNutricion[] }) {
  return (
    <section aria-labelledby="resumen" className="grid gap-4">
      <div>
        <h2 id="resumen" className={h2}>Lo que dice la nutricionista</h2>
        <p className="m-0 mt-0.5 text-base text-tinta-suave">
          {r.con_ia ? "Preparado con IA y aprobado por tu nutricionista" : "Escrito por tu nutricionista"}, {fecha(r.aprobado_en ?? r.created_at)}.
        </p>
      </div>
      <TextoResumen r={r} />
      {anteriores.length > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-lectura font-semibold text-verde-profundo">Resúmenes anteriores</summary>
          <div className="mt-2 grid gap-5">
            {anteriores.map((a) => (
              <div key={a.id} className="grid gap-2">
                <p className="m-0 text-base font-semibold text-tinta-suave">{fecha(a.aprobado_en ?? a.created_at)}</p>
                <TextoResumen r={a} />
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
function TextoResumen({ r }: { r: ResumenNutricion }) {
  const partes = [["Hoy", r.contenido.estado], ["Lo que cambió", r.contenido.cambios], ["Lo que sigue", r.contenido.siguiente]].filter(([, t]) => t?.trim());
  return (
    <dl className="m-0 grid gap-3">
      {partes.map(([k, t]) => (
        <div key={k}>
          <dt className="text-base font-bold text-verde-profundo">{k}</dt>
          <dd className="m-0 mt-0.5 whitespace-pre-line text-lectura leading-relaxed text-tinta">{t}</dd>
        </div>
      ))}
    </dl>
  );
}
