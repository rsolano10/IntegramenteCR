import { useEffect, useMemo, useState, type ReactNode } from "react";
import { VerInforme } from "../../components/nutricion/VerInforme";
import { LineaMetrica, type Punto } from "../../components/nutricion/LineaMetrica";
import { PlatoPorcion } from "../../components/nutricion/Plato";
import { Button } from "../../components/ui/Button";
import { rutaNutricion } from "../../lib/areas";
import { cambio, conUnidad, fraseCambio, metrica, type Cambio, type MetaPeso } from "../../lib/composicion";
import { aFecha, sumarDias } from "../../lib/menuNutricion";
import { metaVasos } from "../../lib/nutricion";
import { nombrePila } from "../../lib/sesiones";
import { fraseSemana, porcionEnPalabras, semanaTablero, type SemanaTablero } from "../../lib/tableroNutricion";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useNutricionPersona } from "../../lib/useNutricion";
import { useAreaNutricion, useComposicion, useElecciones, useResumenesNutricion, type Composicion, type ResumenNutricion } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";
import { Medidas } from "../familiar/Comida";

// «Mediciones»: el tablero de la persona, para motivar sin mentir. Arriba, la
// semana en una frase; después cuánto comió, el agua y el menú; el cuerpo en
// un solo panel (una métrica a la vez); la constancia, lo que dice la
// nutricionista y los informes originales. Menos del margen de la máquina es
// «se mantiene». La persona participante ve la versión corta. Cada caja
// aparece cuando tiene datos: antes de eso, un solo mensaje con el primer paso.

const h2 = "m-0 font-serif font-normal text-seccion leading-tight text-tinta";
const ficha = "min-w-0 rounded-caja bg-white p-4.5 ring-1 ring-borde sm:p-5";
const rotulo = "m-0 font-sans text-base font-semibold text-verde-profundo";
const fecha = (iso: string) => (iso.length > 10 ? new Date(iso) : aFecha(iso)).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" });
const letra = (iso: string) => "DLKMJVS"[aFecha(iso).getDay()];
const diaLargo = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { weekday: "long", day: "numeric" });

const EXPLICA: Record<string, string> = {
  esqueletica_kg: "El músculo da fuerza para caminar, levantarse y no caerse. Es lo que más queremos cuidar.",
  peso: "El peso solo no lo dice todo: por eso lo miramos junto con el músculo.",
  grasa_pct: "La parte del cuerpo que es grasa. Una cantidad es necesaria.",
  agua_kg: "Cambia de un día a otro, según lo que se tomó y se comió.",
};
const NOMBRE: Record<string, string> = { esqueletica_kg: "Músculo", peso: "Peso", grasa_pct: "Grasa", agua_kg: "Agua" };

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
  const { data: elecciones } = useElecciones(pid);
  // Los días con algo anotado del último mes. Cuenta lo que pasó, sin rachas
  // que se rompen ni reproches.
  const constancia = useMemo(() => {
    if (!persona || !elecciones) return null;
    const con = new Set([...persona.ingesta.map((i) => i.fecha), ...persona.agua.filter((a) => a.vasos > 0).map((a) => a.fecha), ...elecciones.map((e) => e.fecha)]);
    return Array.from({ length: 30 }, (_, i) => sumarDias(hoy, i - 29)).map((d) => ({ fecha: d, anotado: con.has(d) }));
  }, [persona, elecciones, hoy]);
  if (!paciente) return null;

  const pesos: Punto[] = (persona?.medidas ?? []).filter((m) => m.peso_kg != null).map((m) => ({ fecha: m.fecha, valor: Number(m.peso_kg) })).reverse();
  const aprobados = (resumenes ?? []).filter((r) => r.estado === "aprobado");
  const consulta = area?.proxima_consulta && area.proxima_consulta >= hoy ? area.proxima_consulta : null;

  const conAgua = semana?.vasos != null;
  const conMenu = !!semana?.marcadas;
  const conConstancia = !!constancia?.some((d) => d.anotado);
  // Las medianas van de a dos; si queda una sola en su fila, ocupa todo el ancho.
  const impar = [conAgua, conMenu, conConstancia].filter(Boolean).length % 2 === 1;

  return (
    <div className="grid gap-9">
      <div className="grid gap-3">
        {semana && <Portada s={semana} vos={vos} nombre={nombre} menu={rutaNutricion("menu", participante)} />}
        {semana && (semana.porcion != null || conAgua || conMenu || conConstancia) && (
          <div className="grid grid-cols-2 gap-3">
            {semana.porcion != null && <CuantoComio s={semana} vos={vos} />}
            {conAgua && <Agua s={semana} patientId={paciente.id} ancha={impar && !conMenu && !conConstancia} />}
            {conMenu && <ConElMenu s={semana} ancha={impar && !conConstancia} />}
            {conConstancia && <Constancia dias={constancia!} ancha={impar} />}
          </div>
        )}
        {consulta && <Consulta iso={consulta} hoy={hoy} explica={comps.length === 0} />}
      </div>

      {isError && <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer las mediciones. Revisá tu conexión.</p>}
      {comps.length > 0 ? (
        <Cuerpo comps={comps} claves={participante ? ["esqueletica_kg", "peso"] : ["esqueletica_kg", "peso", "grasa_pct", "agua_kg"]} meta={area?.meta_peso ?? null} />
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
        {!frase ? `Completá el menú de hoy y contanos cuánto ${vos ? "comiste" : "comió"}. ${s.marcadas ? "Así vemos cómo va." : "Con eso empieza a llenarse."}` : s.porcion != null && s.porcion < 50 ? `En los últimos 7 días. ${vos ? "Estás" : "Está"} comiendo poco: vale la pena contárselo a la nutricionista.` : `En los últimos 7 días, según lo que ${vos ? "anotaste" : "anotaron"}.`}
      </p>
      {!frase && (
        <div className="relative mt-4">
          <Button to={menu}>Ir al menú de hoy</Button>
        </div>
      )}
    </header>
  );
}

function CuantoComio({ s, vos }: { s: SemanaTablero; vos: boolean }) {
  return (
    <section aria-labelledby="t-comio" className={`${ficha} col-span-2 grid gap-3.5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="t-comio" className={rotulo}>{vos ? "Cuánto comiste" : "Cuánto comió"}</h2>
        <p className="m-0 font-serif text-seccion leading-none text-tinta"><span className="inline-block first-letter:uppercase">{porcionEnPalabras(s.porcion ?? 0)}</span></p>
      </div>
      <ul className="m-0 grid list-none grid-cols-7 p-0">
        {s.dias.map((d) => (
          <li key={d.fecha} className="grid justify-items-center gap-1.5">
            <PlatoPorcion valor={d.porcion} tam={38} />
            <span aria-hidden="true" className="text-base font-semibold text-tinta-suave">{letra(d.fecha)}</span>
            <span className="sr-only">{diaLargo(d.fecha)}: {d.porcion == null ? "sin anotar" : porcionEnPalabras(d.porcion)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Agua({ s, patientId, ancha }: { s: SemanaTablero; patientId: string; ancha: boolean }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const meta = metaVasos(perfil?.nutricion);
  const tope = Math.max(meta ?? 0, 4, ...s.dias.map((d) => d.vasos ?? 0));
  return (
    <section aria-labelledby="t-agua" className={`${ficha} ${ancha ? "col-span-2" : ""} grid content-between gap-4`}>
      <div>
        <h2 id="t-agua" className={rotulo}>Agua</h2>
        <p className="m-0 mt-1 font-serif text-titulo leading-none text-tinta">
          {Math.round(s.vasos ?? 0)}
          <span className="font-sans text-base text-tinta-suave"> {Math.round(s.vasos ?? 0) === 1 ? "vaso" : "vasos"} por día</span>
        </p>
      </div>
      <ul className="m-0 grid list-none grid-cols-7 items-end gap-1 p-0">
        {s.dias.map((d) => (
          <li key={d.fecha} className="grid justify-items-center gap-1" title={d.vasos == null ? "Sin anotar" : `${d.vasos} vasos`}>
            <span aria-hidden="true" className="flex h-16 w-full max-w-4 items-end">
              {d.vasos == null ? <span className="h-[3px] w-full rounded-full bg-borde" /> : <span className="w-full rounded-t-[4px] bg-[#6a969c]" style={{ height: `${(d.vasos / tope) * 100}%` }} />}
            </span>
            <span aria-hidden="true" className="text-base font-semibold text-tinta-suave">{letra(d.fecha)}</span>
            <span className="sr-only">{diaLargo(d.fecha)}: {d.vasos == null ? "sin anotar" : `${d.vasos} vasos`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ConElMenu({ s, ancha }: { s: SemanaTablero; ancha: boolean }) {
  const parte = s.asignadas ? s.marcadas / s.asignadas : 0;
  const L = 2 * Math.PI * 40;
  return (
    <section aria-labelledby="t-menu" className={`${ficha} ${ancha ? "col-span-2" : ""} grid content-between justify-items-center gap-3`}>
      <h2 id="t-menu" className={`${rotulo} justify-self-start`}>Comidas marcadas</h2>
      {s.asignadas ? (
        <>
          <svg viewBox="0 0 100 100" className="block w-full max-w-[112px]" aria-hidden="true">
            <circle cx="50" cy="50" r="40" fill="none" stroke="#f6e8c8" strokeWidth="11" />
            {parte > 0 && <circle cx="50" cy="50" r="40" fill="none" stroke="#b98a3a" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${parte * L} ${L}`} transform="rotate(-90 50 50)" />}
            <text x="50" y="59" textAnchor="middle" fontSize="27" className="font-serif" fill="var(--color-tinta)">{s.marcadas}</text>
          </svg>
          <p className="m-0 text-center text-base leading-snug text-tinta-suave">
            <span className="sr-only">{s.marcadas} </span>de {s.asignadas} del menú
          </p>
        </>
      ) : (
        <p className="m-0 self-center text-center text-base leading-snug text-tinta-suave">Sin menú esta semana</p>
      )}
    </section>
  );
}

function Constancia({ dias, ancha }: { dias: { fecha: string; anotado: boolean }[]; ancha: boolean }) {
  const n = dias.filter((d) => d.anotado).length;
  return (
    <section aria-labelledby="constancia" className={`${ficha} ${ancha ? "col-span-2" : ""} grid content-between gap-4`}>
      <div>
        <h2 id="constancia" className={rotulo}>Constancia</h2>
        <p className="m-0 mt-1 font-serif text-titulo leading-none text-tinta">
          {n}
          <span className="font-sans text-base text-tinta-suave"> de 30 días</span>
        </p>
      </div>
      <div aria-hidden="true" className={`grid gap-1 ${ancha ? "max-w-[420px] grid-cols-10" : "grid-cols-6 sm:grid-cols-10"}`}>
        {dias.map((d) => (
          <span key={d.fecha} className={`aspect-square rounded-[22%_50%_50%_50%] ${d.anotado ? "bg-[#e8b857]" : "bg-[#f6eed9]"}`} />
        ))}
      </div>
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

// ─── El cuerpo: una métrica a la vez ───
const ICONO = { subio: "↑", bajo: "↓", igual: "=" };
function Cuerpo({ comps, claves, meta }: { comps: Composicion[]; claves: string[]; meta: MetaPeso | null }) {
  const [desde, setDesde] = useState<"anterior" | "inicio">("anterior");
  const [ultima] = comps;
  const hay = claves.filter((c) => ultima.valores[c] != null);
  const [elegida, setElegida] = useState(hay[0]);
  const clave = hay.includes(elegida) ? elegida : hay[0];
  const base = comps.length > 1 ? (desde === "anterior" ? comps[1] : comps[comps.length - 1]) : null;
  if (!clave) return null;
  const de = (k: string): Cambio | null => (base?.valores[k] != null ? cambio(k, base.valores[k], ultima.valores[k], meta) : null);
  const c = de(clave);
  const label = clave === "agua_kg" ? "Agua del cuerpo" : (NOMBRE[clave] ?? metrica(clave)!.label);
  const puntos: Punto[] = comps.filter((x) => x.valores[clave] != null).map((x) => ({ fecha: x.fecha, valor: x.valores[clave] })).reverse();
  return (
    <section aria-labelledby="cuerpo" className="grid gap-4">
      <div>
        <h2 id="cuerpo" className={h2}>Cómo va el cuerpo</h2>
        <p className="m-0 mt-0.5 text-base leading-relaxed text-tinta-suave">
          Medición del {fecha(ultima.fecha)}
          {base ? `, comparada con la del ${fecha(base.fecha)}` : ". Es la primera: el punto de partida"}.
        </p>
      </div>
      <div className="overflow-hidden rounded-caja bg-white ring-1 ring-borde">
        <div role="group" aria-label="Qué mirar" className={`grid border-b border-borde ${hay.length > 2 ? "grid-cols-4" : "grid-cols-2"}`}>
          {hay.map((k) => {
            const si = k === clave;
            const x = de(k);
            return (
              <button key={k} type="button" aria-pressed={si} onClick={() => setElegida(k)} className={`relative grid min-h-[68px] content-center justify-items-center gap-0.5 border-0 px-1 font-sans cursor-pointer ${si ? "bg-seccion-fria font-bold text-tinta" : "bg-transparent font-semibold text-tinta-suave hover:bg-fila-fria"}`}>
                <span className="text-base leading-tight">{NOMBRE[k]}</span>
                {x && <span aria-hidden="true" className="text-base leading-none">{ICONO[x.direccion]}</span>}
              </button>
            );
          })}
        </div>
        <div className="grid gap-3 p-5 sm:p-7">
          <p className="m-0 font-serif text-numero leading-none text-tinta" aria-live="polite">
            <span className="sr-only">{label}: </span>
            {conUnidad(clave, ultima.valores[clave])}
          </p>
          {c && (
            <p className="m-0 flex items-start gap-2.5 text-lectura font-semibold leading-snug text-tinta">
              <span aria-hidden="true" className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${c.lectura === "atencion" ? "bg-aviso text-aviso-texto" : c.lectura === "bien" ? "bg-[#e6efe0] text-[#33502a]" : "bg-campo"}`}>{ICONO[c.direccion]}</span>
              <span>{fraseCambio(c)}</span>
            </p>
          )}
          <p className="m-0 text-lectura leading-relaxed text-tinta-suave">{EXPLICA[clave]}</p>
          {puntos.length > 1 && (
            <>
              <LineaMetrica key={clave} clave={clave} label={label} puntos={puntos} />
              <details>
                <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-verde-profundo">
                  Ver los números<span className="sr-only"> de {label.toLowerCase()}</span>
                </summary>
                <table className="w-full border-collapse text-lectura text-tinta">
                  <caption className="sr-only">{label} en cada medición</caption>
                  <thead className="sr-only">
                    <tr>
                      <th scope="col">Fecha</th>
                      <th scope="col">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...puntos].reverse().map((p, i) => (
                      <tr key={i} className="border-t border-borde">
                        <th scope="row" className="py-2 text-left font-normal">{fecha(p.fecha)}</th>
                        <td className="py-2 text-right font-semibold">{conUnidad(clave, p.valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
          {comps.length > 2 && (
            <div role="group" aria-label="Comparar" className="grid grid-cols-2 gap-1 rounded-full bg-campo p-1 ring-1 ring-borde">
              {([["anterior", "Con la anterior"], ["inicio", "Con la primera"]] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={desde === k} onClick={() => setDesde(k)} className={`min-h-11 rounded-full border-0 px-2 font-sans text-base font-semibold cursor-pointer ${desde === k ? "bg-verde-profundo text-white" : "bg-transparent text-tinta"}`}>
                  {l}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {ultima.nota_familia && <Cita>{ultima.nota_familia}</Cita>}
      {base && <p className="m-0 text-base leading-relaxed text-tinta-suave">Un cambio chico entre dos mediciones es normal. Lo que cuenta es el camino de varios meses.</p>}
    </section>
  );
}
function Cita({ children }: { children: ReactNode }) {
  return <blockquote className="m-0 border-0 border-l-4 border-solid border-mostaza-vital pl-4 font-serif text-tarjeta leading-snug text-tinta">«{children}»</blockquote>;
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
