import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { CajaRacha } from "../../components/nutricion/Brote";
import { Cuerpo } from "../../components/nutricion/Cuerpo";
import { Flecha, Gota, trazoMeta } from "../../components/nutricion/Fila";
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

// «Mediciones»: cómo va la persona, en cuatro cajas. La racha con Brote; lo
// que comió en la semana y el agua de hoy; lo que dice la nutricionista en una
// frase y sus objetivos; y el cuerpo, con el informe a un toque. La persona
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
      {semana && <SemanaYAgua s={semana} patientId={paciente.id} vos={vos} participante={participante} hoy={hoy} />}

      {(frase || metas.length > 0) && (
        <section aria-labelledby="nutri" className={`${caja} grid gap-3 px-4.5 pb-2.5 pt-4.5`}>
          <div>
            <h2 id="nutri" className="m-0 font-sans text-base font-semibold text-verde-profundo">Tu nutricionista</h2>
            {frase && <p className="m-0 mt-1 font-serif text-seccion leading-snug text-tinta">{frase}</p>}
          </div>
          {metas.length > 0 && (
            <ul aria-label="Objetivos" className="m-0 grid list-none gap-2 p-0">
              {metas.map((m) => (
                <li key={m} className="flex items-center gap-2.5 text-[17px] font-medium leading-snug text-tinta">
                  <Gota lado={36}>{trazoMeta(m)}</Gota>
                  {m}
                </li>
              ))}
            </ul>
          )}
          <Link to={rutaNutricion("indicaciones", participante)} className="inline-flex min-h-11 items-center justify-self-start text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4">
            Leer más<span className="sr-only"> de tu nutricionista</span>
          </Link>
        </section>
      )}

      {isError && <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer las mediciones. Revisá tu conexión.</p>}
      {comps.length > 0 ? <Cuerpo comps={comps} participante={participante} meta={area?.meta_peso ?? null} /> : pesos.length > 0 && <PesoEnCasa pesos={pesos} />}
    </div>
  );
}

// Lo que comió en la semana (abre los días para registrar) y el agua de hoy.
function SemanaYAgua({ s, patientId, vos, participante, hoy }: { s: SemanaTablero; patientId: string; vos: boolean; participante: boolean; hoy: string }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const sumar = useSumarVasos();
  const vasos = s.dias.find((d) => d.fecha === hoy)?.vasos ?? 0;
  const p = s.porcion;
  const poner = (delta: number) => sumar.mutate({ patientId, fecha: hoy, delta });
  const boton = "inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-solid border-verde-profundo disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <section aria-label="Comida y agua" className={`${caja} divide-y divide-borde px-4.5`}>
      <Link to={rutaNutricion(p == null ? "menu" : "semana", participante)} className="flex min-h-21 items-center gap-3.5 py-3 text-tinta no-underline focus-visible:outline-2 focus-visible:outline-verde-profundo">
        <PlatoPorcion valor={p} tam={48} />
        <span className="min-w-0 flex-1">
          <span className="block text-base leading-snug text-tinta-suave">Esta semana {vos ? "comiste" : "comió"}</span>
          <span className="block font-serif text-seccion leading-tight first-letter:uppercase">{p == null ? "Sin anotar todavía" : porcionEnPalabras(p)}</span>
          {p != null && p < 50 && <span className="mt-0.5 block text-base leading-snug text-tinta">Es poco: contale a la nutricionista.</span>}
        </span>
        <Flecha />
      </Link>
      <div id="agua" className="scroll-mt-24 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 font-sans text-lectura font-medium text-tinta">Agua hoy</h2>
          <div className="flex items-center gap-4 max-[374px]:gap-2">
            <button type="button" aria-label="Quitar un vaso" disabled={sumar.isPending || vasos === 0} onClick={() => poner(-1)} className={`${boton} bg-white text-verde-profundo`}>
              <Signo d="M5 12h14" />
            </button>
            <p aria-live="polite" className="m-0 min-w-13 text-center text-tinta">
              <span className="block font-serif text-titulo leading-none">{vasos}</span>
              <span className="block text-base leading-tight text-tinta-suave">{vasos === 1 ? "vaso" : "vasos"}</span>
            </p>
            <button type="button" aria-label="Sumar un vaso" disabled={sumar.isPending || vasos >= 30} onClick={() => poner(1)} className={`${boton} bg-verde-profundo text-white`}>
              <Signo d="M5 12h14M12 5v14" />
            </button>
          </div>
        </div>
        {/* Con los líquidos indicados por su médico no hay una meta de vasos. */}
        {perfil && !metaVasos(perfil.nutricion) && <p className="m-0 mt-2 text-base leading-snug text-tinta-suave">Según lo que dijo {vos ? "tu" : "su"} médico.</p>}
        {sumar.isError && <p role="alert" className="m-0 mt-2 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
      </div>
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
