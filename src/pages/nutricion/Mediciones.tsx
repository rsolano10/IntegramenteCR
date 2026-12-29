import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { CajaRacha } from "../../components/nutricion/Brote";
import { Cuerpo } from "../../components/nutricion/Cuerpo";
import { Gota, deMeta } from "../../components/nutricion/Fila";
import { PlatoPorcion } from "../../components/nutricion/Plato";
import { rutaNutricion } from "../../lib/areas";
import { cambio, numero } from "../../lib/composicion";
import { metaVasos } from "../../lib/nutricion";
import { nombrePila } from "../../lib/sesiones";
import { fraseResumen, porcionEnPalabras, semanaTablero, type SemanaTablero } from "../../lib/tableroNutricion";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useNutricionPersona, useSumarVasos } from "../../lib/useNutricion";
import { useAreaNutricion, useComposicion, useResumenesNutricion } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";
import { useRacha } from "../../lib/useRacha";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";

// «Mediciones»: cómo va la persona. La racha con Brote; lado a lado, lo que
// comió en la semana con el agua de hoy y lo que dice la nutricionista; y el
// cuerpo, con el informe a un toque. La persona
// participante ve la versión corta. La cita y el peso del mes van en la
// campana; el resto de la consulta, en «De tu nutricionista».

const caja = "rounded-caja bg-white ring-1 ring-borde";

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
  const comps = useMemo(() => (todas ?? []).filter((c) => c.estado === "confirmada"), [todas]);
  const hoy = hoyLocal();
  const semana = useMemo(() => (persona ? semanaTablero(hoy, persona, null) : null), [persona, hoy]);
  const racha = useRacha(pid);
  useEffect(() => {
    if (!isPending && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [isPending]);
  if (!paciente) return null;

  const pesos = (persona?.medidas ?? []).filter((m) => m.peso_kg != null).map((m) => Number(m.peso_kg));
  const frase = fraseResumen(resumenes?.find((r) => r.estado === "aprobado")?.contenido) ?? comps[0]?.nota_familia?.trim() ?? null;
  const metas = (area?.metas ?? []).slice(0, 3);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5.5">
      <h1 className="m-0 font-serif text-titulo font-normal leading-tight text-tinta">{vos || !nombre ? "Cómo vas" : `Cómo va ${nombre}`}</h1>
      {racha && <CajaRacha r={racha} />}
      <div className={`grid gap-3 sm:gap-4 ${semana && (frase || metas.length > 0) ? "grid-cols-2 max-[339px]:grid-cols-1" : ""}`}>
        {semana && <SemanaYAgua s={semana} patientId={paciente.id} vos={vos} participante={participante} hoy={hoy} />}
        {(frase || metas.length > 0) && <TuNutricionista frase={frase} metas={metas} to={rutaNutricion("indicaciones", participante)} />}
      </div>

      {isError && <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer las mediciones. Revisá tu conexión.</p>}
      {comps.length > 0 ? <Cuerpo comps={comps} participante={participante} meta={area?.meta_peso ?? null} /> : pesos.length > 0 && <PesoEnCasa pesos={pesos} />}
    </div>
  );
}

// Lo que comió en la semana (abre los días) y el agua de hoy.
function SemanaYAgua({ s, patientId, vos, participante, hoy }: { s: SemanaTablero; patientId: string; vos: boolean; participante: boolean; hoy: string }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const sumar = useSumarVasos();
  const vasos = s.dias.find((d) => d.fecha === hoy)?.vasos ?? 0;
  const p = s.porcion;
  const poner = (delta: number) => sumar.mutate({ patientId, fecha: hoy, delta });
  const boton = "inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-solid border-verde-profundo disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <section aria-label="Comida y agua" className={`${caja} grid grid-rows-[1fr_auto] divide-y divide-borde overflow-hidden`}>
      <Link to={rutaNutricion(p == null ? "menu" : "semana", participante)} className="flex flex-col gap-2 px-3.5 pb-3.5 pt-4 text-tinta no-underline hover:bg-fila-fria focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo sm:px-5">
        <span className="text-base font-semibold leading-snug text-verde-profundo">Esta semana {vos ? "comiste" : "comió"}</span>
        <span className="flex items-center gap-2.5">
          <span className="shrink-0"><PlatoPorcion valor={p} tam={46} /></span>
          <span className="min-w-0 font-serif text-tarjeta leading-tight first-letter:uppercase sm:text-seccion">{p == null ? "Sin anotar" : porcionEnPalabras(p)}</span>
        </span>
        {p != null && p < 50 && <span className="text-base leading-snug">Es poco: contale a la nutricionista.</span>}
      </Link>
      <div id="agua" className="scroll-mt-24 px-3.5 pb-4 pt-3.5 sm:px-5">
        <h2 className="m-0 font-sans text-base font-semibold leading-snug text-verde-profundo">Agua hoy</h2>
        <div className="mt-2 flex items-center justify-between gap-1 sm:max-w-52">
          <button type="button" aria-label="Quitar un vaso" disabled={sumar.isPending || vasos === 0} onClick={() => poner(-1)} className={`${boton} bg-white text-verde-profundo`}>
            <Signo d="M5 12h14" />
          </button>
          <p aria-live="polite" className="m-0 text-center text-tinta">
            <span className="block font-serif text-seccion leading-none">{vasos}</span>
            <span className="block text-base leading-tight text-tinta-suave">{vasos === 1 ? "vaso" : "vasos"}</span>
          </p>
          <button type="button" aria-label="Sumar un vaso" disabled={sumar.isPending || vasos >= 30} onClick={() => poner(1)} className={`${boton} bg-verde-profundo text-white`}>
            <Signo d="M5 12h14M12 5v14" />
          </button>
        </div>
        {/* Con los líquidos indicados por su médico no hay una meta de vasos. */}
        {perfil && !metaVasos(perfil.nutricion) && <p className="m-0 mt-2 text-base leading-snug text-tinta-suave">Según lo que dijo {vos ? "tu" : "su"} médico.</p>}
        {sumar.isError && <p role="alert" className="m-0 mt-2 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
      </div>
    </section>
  );
}

// Lo que dice la nutricionista, en una frase, y sus objetivos en dibujos (con
// el texto al lado si hay lugar). Todo lo demás, en su página.
function TuNutricionista({ frase, metas, to }: { frase: string | null; metas: string[]; to: string }) {
  return (
    <section aria-labelledby="nutri" className="relative grid content-start overflow-hidden rounded-caja text-white" style={{ backgroundImage: "var(--caja-marca)" }}>
      <span aria-hidden="true" className="absolute -bottom-12 -right-10 h-36 w-36 rounded-[50%_14%_50%_50%] bg-white/[0.08]" />
      <Link to={to} className="relative flex h-full flex-col gap-3 px-3.5 pb-3 pt-4 text-white no-underline focus-visible:!outline-white focus-visible:-outline-offset-4 sm:px-5">
        <h2 id="nutri" className="m-0 font-sans text-base font-semibold leading-snug text-[#f9e3b6]">Tu nutricionista</h2>
        {frase && <p className="m-0 font-serif text-tarjeta leading-snug sm:text-seccion">{frase}</p>}
        {metas.length > 0 && (
          <ul aria-label="Objetivos" className={`m-0 list-none gap-2 p-0 ${frase ? "flex flex-wrap sm:grid" : "grid"}`}>
            {metas.map((m) => (
              <li key={m} className="flex items-center gap-2.5 text-base font-medium leading-snug">
                <Gota lado={38} colores={deMeta(m).colores}>{deMeta(m).trazo}</Gota>
                <span className={frase ? "max-sm:sr-only" : ""}>{m}</span>
              </li>
            ))}
          </ul>
        )}
        <span className="mt-auto inline-flex min-h-9 items-center gap-1 text-base font-semibold">
          Ver más
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg>
        </span>
      </Link>
    </section>
  );
}
const Signo = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

// Sin informes de la clínica todavía: el peso que se anotó en casa.
function PesoEnCasa({ pesos }: { pesos: number[] }) {
  const c = pesos.length > 1 ? cambio("peso", pesos[1], pesos[0]) : null;
  return (
    <section aria-labelledby="peso-casa" className={`${caja} flex items-baseline justify-between gap-3 px-4.5 py-4.5`}>
      <h2 id="peso-casa" className="m-0 font-sans text-lectura font-medium text-tinta">Peso en casa</h2>
      <p className="m-0 flex items-baseline gap-2.5">
        {c && (
          <span className="text-base text-tinta-suave">
            <span aria-hidden="true">{c.direccion === "igual" ? "=" : `${c.direccion === "subio" ? "↑" : "↓"}${numero(Math.abs(c.dif), 1)}`}</span>
            <span className="sr-only">{c.direccion === "igual" ? "se mantiene" : `${c.direccion === "subio" ? "subió" : "bajó"} ${numero(Math.abs(c.dif), 1)}`}:</span>
          </span>
        )}
        <span className="font-serif text-seccion leading-none text-tinta">{numero(pesos[0], 1)} kg</span>
      </p>
    </section>
  );
}
