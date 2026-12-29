import type { ReactNode } from "react";
import { Flecha, Gota, TRAZO, TextoFila, cajaLista, renglon } from "../../components/nutricion/Fila";
import { VerInforme } from "../../components/nutricion/VerInforme";
import { CONTORNO } from "../../components/nutricion/trazosCuerpo";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { rutaNutricion } from "../../lib/areas";
import { conUnidad } from "../../lib/composicion";
import { aFecha } from "../../lib/menuNutricion";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal } from "../../lib/useNutricion";
import { useComposicion, type Composicion } from "../../lib/useNutricionArea";

// «Informes»: los originales de la clínica. El último, destacado; los de
// antes, en una lista. Se llega desde «Cómo va el cuerpo».
const fecha = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long", ...(iso.slice(0, 4) === hoyLocal().slice(0, 4) ? {} : { year: "numeric" }) });
const peso = (c: Composicion) => (c.valores.peso != null ? conUnidad("peso", c.valores.peso) : undefined);

export function InformesNutricion() {
  const { data: paciente } = useMyPatient();
  const { data, isPending, isError } = useComposicion(paciente?.id);
  const [ultimo, ...anteriores] = (data ?? []).filter((c) => c.estado === "confirmada");
  return (
    <div className="grid gap-5.5">
      <div>
        <BotonVolver respaldo={rutaNutricion("mediciones", false)} className="mb-1" />
        <h1 className="m-0 font-serif text-titulo font-normal leading-tight text-tinta">Informes</h1>
      </div>
      {isError ? (
        <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer los informes. Revisá tu conexión.</p>
      ) : isPending ? (
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      ) : !ultimo ? (
        <p className="m-0 text-lectura text-tinta-suave">Todavía no hay informes.</p>
      ) : (
        <section aria-labelledby="ultimo" className="grid gap-4 rounded-caja bg-white p-4.5 ring-1 ring-borde">
          <div className="flex items-center gap-5">
            <Miniatura />
            <div className="min-w-0">
              <h2 id="ultimo" className="m-0 font-sans font-normal">
                <span className="block text-base font-semibold text-verde-profundo">El último</span>
                <span className="block font-serif text-seccion leading-tight text-tinta">{fecha(ultimo.fecha)}</span>
              </h2>
              {peso(ultimo) && <p className="m-0 mt-1 text-base text-tinta-suave">{peso(ultimo)}</p>}
            </div>
          </div>
          {ultimo.nota_familia && <p className="m-0 text-lectura leading-relaxed text-tinta">{ultimo.nota_familia}</p>}
          {ultimo.archivo_path ? (
            <VerInforme path={ultimo.archivo_path} mime={ultimo.archivo_mime} fecha={fecha(ultimo.fecha)} className="inline-flex min-h-12 w-full items-center justify-center rounded-full border-0 bg-verde-profundo px-6 font-sans text-[17px] font-semibold text-white no-underline cursor-pointer hover:bg-tinta">
              Abrir<span className="sr-only"> el informe</span>
            </VerInforme>
          ) : (
            <p className="m-0 text-base text-tinta-suave">Sin archivo.</p>
          )}
        </section>
      )}
      {anteriores.length > 0 && (
        <ul aria-label="Informes anteriores" className={cajaLista}>
          {anteriores.map((c) => (
            <li key={c.id}>
              <Renglon c={c}>
                <Gota>{TRAZO.hoja}</Gota>
                <TextoFila titulo={fecha(c.fecha)} detalle={[peso(c), c.archivo_path ? null : "sin archivo"].filter(Boolean).join(", ")} />
                {c.archivo_path && <Flecha />}
              </Renglon>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
function Renglon({ c, children }: { c: Composicion; children: ReactNode }) {
  if (!c.archivo_path) return <div className={renglon.replace("cursor-pointer hover:bg-fila-fria", "")}>{children}</div>;
  return <VerInforme path={c.archivo_path} mime={c.archivo_mime} fecha={fecha(c.fecha)} className={renglon}>{children}</VerInforme>;
}

// La hoja del informe, dibujada.
function Miniatura() {
  return (
    <svg width="92" height="116" viewBox="0 0 92 116" aria-hidden="true" className="shrink-0">
      <rect x="1" y="1" width="90" height="114" rx="7" fill="#fff" stroke="#b98a3a" strokeWidth="1.6" />
      <path d="M11 17h42M11 26h30" stroke="var(--color-tinta)" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(9 42) scale(0.155)" fill="#f4d096" stroke="#9a8963" strokeWidth="5">
        <path d={CONTORNO} />
        <ellipse cx="100" cy="32" rx="17" ry="22" />
      </g>
      <path d="M52 48h28M52 61h28M52 74h28M52 87h18" stroke="#e8c98a" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
