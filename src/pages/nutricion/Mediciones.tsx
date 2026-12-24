import { useEffect, useMemo, useState } from "react";
import { GuiaVacia, VerInforme } from "../../components/nutricion/VerInforme";
import { LineaMetrica, type Punto } from "../../components/nutricion/LineaMetrica";
import { cambio, conUnidad, fraseCambio, metrica, type MetaPeso } from "../../lib/composicion";
import { aFecha, aIso, sumarDias } from "../../lib/menuNutricion";
import { nombrePila } from "../../lib/sesiones";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useNutricionPersona } from "../../lib/useNutricion";
import { useAreaNutricion, useComposicion, useElecciones, useResumenesNutricion, type Composicion, type ResumenNutricion } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";
import { Medidas } from "../familiar/Comida";

// «Mediciones»: para motivar sin mentir. El resumen que aprobó la
// nutricionista, qué cambió en el cuerpo (dicho en simple y sin exagerar:
// menos del margen de la máquina es «se mantiene»), la constancia y los
// informes originales. La persona participante ve la versión corta.

const seccion = "grid gap-3 rounded-3xl border border-borde bg-white p-5";
const h2 = "m-0 font-serif font-normal text-[25px] leading-tight text-tinta";
const fecha = (iso: string) => (iso.length > 10 ? new Date(iso) : aFecha(iso)).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" });

const EXPLICA: Record<string, string> = {
  esqueletica_kg: "El músculo da fuerza para caminar, levantarse y no caerse. Es lo que más queremos cuidar.",
  peso: "El peso solo no lo dice todo: por eso lo miramos junto con el músculo.",
  grasa_pct: "La parte del cuerpo que es grasa. Una cantidad es necesaria.",
  agua_kg: "Cambia de un día a otro, según lo que se tomó y se comió.",
};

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
  const [desde, setDesde] = useState<"anterior" | "inicio">("anterior");
  const comps = useMemo(() => (todas ?? []).filter((c) => c.estado === "confirmada"), [todas]);

  useEffect(() => {
    if (!isPending && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [isPending]);
  if (!paciente) return null;

  const [ultima] = comps;
  const base = comps.length > 1 ? (desde === "anterior" ? comps[1] : comps[comps.length - 1]) : null;
  const claves = participante ? ["esqueletica_kg", "peso"] : ["esqueletica_kg", "peso", "grasa_pct", "agua_kg"];
  const pesos: Punto[] = (persona?.medidas ?? []).filter((m) => m.peso_kg != null).map((m) => ({ fecha: m.fecha, valor: Number(m.peso_kg) })).reverse();
  const aprobados = (resumenes ?? []).filter((r) => r.estado === "aprobado");

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="m-0 font-serif text-[32px] font-normal leading-tight text-tinta sm:text-[38px]">Mediciones</h1>
        <p className="m-0 mt-1 text-[17px] leading-relaxed text-tinta-suave">{vos || !nombre ? "Tu camino" : `El camino de ${nombre}`}, paso a paso.</p>
      </div>

      {isError && <p role="alert" className="m-0 text-[17px] text-alerta-texto">No pudimos traer las mediciones. Revisá tu conexión.</p>}
      {aprobados.length > 0 && <Resumen r={aprobados[0]} anteriores={participante ? [] : aprobados.slice(1)} />}

      {ultima ? (
        <section aria-labelledby="cuerpo" className="grid gap-4">
          <div>
            <h2 id="cuerpo" className={h2}>Cómo va el cuerpo</h2>
            <p className="m-0 mt-0.5 text-base text-tinta-suave">
              Última medición: {fecha(ultima.fecha)}
              {base ? `, comparada con la del ${fecha(base.fecha)}` : ". Es la primera: el punto de partida"}.
            </p>
          </div>
          {ultima.nota_familia && <p className="m-0 rounded-2xl bg-fila-fria px-4 py-3 text-[17px] leading-relaxed text-tinta">Tu nutricionista dice: «{ultima.nota_familia}»</p>}
          {comps.length > 2 && (
            <div role="group" aria-label="Comparar" className="flex flex-wrap gap-2">
              {([["anterior", "Desde la anterior"], ["inicio", "Desde el inicio"]] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={desde === k} onClick={() => setDesde(k)} className={`min-h-12 rounded-full border-[1.5px] px-5 font-sans text-base font-semibold cursor-pointer ${desde === k ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde bg-white text-tinta"}`}>
                  {l}
                </button>
              ))}
            </div>
          )}
          <div className={`grid gap-4 ${participante ? "" : "lg:grid-cols-2"}`}>
            {claves.map((c) => (
              <TarjetaMetrica key={c} clave={c} comps={comps} base={base} meta={area?.meta_peso ?? null} />
            ))}
          </div>
          {base && <p className="m-0 text-base leading-relaxed text-tinta-suave">Un cambio chico entre dos mediciones es normal: depende del agua, la comida y la hora. Lo que cuenta es el camino de varios meses.</p>}
        </section>
      ) : pesos.length > 1 ? (
        <section className={seccion} aria-labelledby="peso-casa">
          <h2 id="peso-casa" className={h2}>El peso en casa</h2>
          <p className="m-0 text-[17px] text-tinta">{fraseCambio(cambio("peso", pesos[pesos.length - 2].valor, pesos[pesos.length - 1].valor, area?.meta_peso ?? null))}</p>
          <LineaMetrica clave="peso" label="Peso" puntos={pesos} />
        </section>
      ) : (
        !isPending && !isError && <GuiaVacia />
      )}

      <Constancia patientId={paciente.id} vos={vos} />

      {!!area?.metas?.length && (
        <section className={seccion} aria-labelledby="metas">
          <h2 id="metas" className={h2}>Lo que estamos buscando</h2>
          <ul className="m-0 list-disc grid gap-1.5 pl-5 text-[17px] leading-relaxed text-tinta">{area.metas.map((m) => <li key={m}>{m}</li>)}</ul>
        </section>
      )}

      {!participante && comps.length > 0 && (
        <section className={seccion} aria-labelledby="informes">
          <h2 id="informes" className={h2}>Informes de la clínica</h2>
          <ul className="m-0 grid list-none p-0">
            {comps.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-borde py-3 last:border-b-0">
                <span className="text-[17px] font-semibold text-tinta">{fecha(c.fecha)}</span>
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

function Resumen({ r, anteriores }: { r: ResumenNutricion; anteriores: ResumenNutricion[] }) {
  return (
    <section aria-labelledby="resumen" className="grid gap-4 rounded-[28px] border border-[#e3b96c] bg-white p-5 shadow-elevada sm:p-7">
      <div>
        <h2 id="resumen" className={h2}>Cómo va todo</h2>
        <p className="m-0 mt-0.5 text-base text-tinta-suave">
          {r.con_ia ? "Preparado con IA, revisado y aprobado por la nutricionista" : "Escrito por la nutricionista"}, {fecha(r.aprobado_en ?? r.created_at)}.
        </p>
      </div>
      <TextoResumen r={r} />
      {anteriores.length > 0 && (
        <details className="border-t border-borde pt-2">
          <summary className="flex min-h-11 cursor-pointer items-center text-[17px] font-semibold text-verde-profundo">Resúmenes anteriores</summary>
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
          <dd className="m-0 mt-0.5 whitespace-pre-line text-[17px] leading-relaxed text-tinta">{t}</dd>
        </div>
      ))}
    </dl>
  );
}

const ICONO = { subio: "↑", bajo: "↓", igual: "=" };
function TarjetaMetrica({ clave, comps, base, meta }: { clave: string; comps: Composicion[]; base: Composicion | null; meta: MetaPeso | null }) {
  const m = metrica(clave)!;
  const label = clave === "esqueletica_kg" ? "Músculo" : clave === "grasa_pct" ? "Grasa" : clave === "agua_kg" ? "Agua del cuerpo" : m.label;
  const puntos: Punto[] = comps.filter((c) => c.valores[clave] != null).map((c) => ({ fecha: c.fecha, valor: c.valores[clave] })).reverse();
  const ahora = comps[0].valores[clave];
  if (ahora == null) return null;
  const antes = base?.valores[clave];
  const c = antes != null ? cambio(clave, antes, ahora, meta) : null;
  return (
    <article className="grid content-start gap-2 rounded-3xl border border-borde bg-white p-5">
      <h3 className="m-0 text-[17px] font-semibold text-tinta-suave">{label}</h3>
      <p className="m-0 font-serif text-[34px] leading-none text-tinta">{conUnidad(clave, ahora)}</p>
      {c && (
        <p className={`m-0 flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-[17px] font-semibold leading-snug ${c.lectura === "atencion" ? "bg-aviso text-aviso-texto" : c.lectura === "bien" ? "bg-[#e6efe0] text-[#33502a]" : "bg-campo text-tinta"}`}>
          <span aria-hidden="true">{ICONO[c.direccion]}</span>
          <span>{fraseCambio(c)}</span>
        </p>
      )}
      <p className="m-0 text-base leading-relaxed text-tinta-suave">{EXPLICA[clave]}</p>
      {puntos.length > 1 && (
        <>
          <LineaMetrica clave={clave} label={label} puntos={puntos} />
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-verde-profundo">
              Ver los números<span className="sr-only"> de {label.toLowerCase()}</span>
            </summary>
            <table className="w-full border-collapse text-[17px] text-tinta">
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
    </article>
  );
}

// Los días con algo anotado del último mes. Cuenta lo que pasó, sin rachas
// que se rompen ni reproches.
function Constancia({ patientId, vos }: { patientId: string; vos: boolean }) {
  const { data: persona } = useNutricionPersona(patientId);
  const { data: elecciones } = useElecciones(patientId);
  if (!persona || !elecciones) return null;
  const con = new Set([...persona.ingesta.map((i) => i.fecha), ...persona.agua.filter((a) => a.vasos > 0).map((a) => a.fecha), ...elecciones.map((e) => e.fecha)]);
  const hoy = hoyLocal();
  const dias = Array.from({ length: 30 }, (_, i) => sumarDias(hoy, i - 29));
  const n = dias.filter((d) => con.has(d)).length;
  return (
    <section className={seccion} aria-labelledby="constancia">
      <h2 id="constancia" className={h2}>Constancia</h2>
      <p className="m-0 text-[17px] leading-relaxed text-tinta">
        {n === 0 ? "Todavía no hay días anotados este mes. Con un toque en Mi menú ya empieza a contar." : (
          <>
            {vos ? "Anotaste" : "Anotaron"} comida o agua <strong>{n} de los últimos 30 días</strong>.{n >= 20 ? " Eso ayuda muchísimo a acompañarles bien." : " Cada día anotado ayuda a acompañarles mejor."}
          </>
        )}
      </p>
      <div aria-hidden="true" className="grid max-w-[420px] grid-cols-10 gap-1.5">
        {dias.map((d) => (
          <span key={d} title={aIso(aFecha(d))} className={`aspect-square rounded-[22%_50%_50%_50%] ${con.has(d) ? "bg-mostaza-vital" : "border-[1.5px] border-borde bg-campo"}`} />
        ))}
      </div>
    </section>
  );
}
