import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Visto } from "../../components/actividad/TarjetaActividad";
import { Flecha } from "../../components/nutricion/Fila";
import { IconoMomento } from "../../components/nutricion/IconoMomento";
import { Registrar, comoQuedo, platoDe, useComidasDelDia } from "../../components/nutricion/Registrar";
import { Semana, TarjetaDelDia } from "../../components/semana/Semana";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { DIAS_MENU, MOMENTOS, aFecha, menuPara, semanaDe, sumarDias, type DiaMenu, type Momento } from "../../lib/menuNutricion";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana } from "../../lib/useNutricion";
import { useParaMi } from "../../lib/useParaMi";

// «La semana» del menú: los siete días en una fila y las comidas del que se
// mira. Lo que ya pasó (hasta siete días) se registra acá; lo que viene abre
// cómo se hace cada plato.

const enlace = "inline-flex min-h-11 items-center border-0 bg-transparent p-0 font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
const corto = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
const nombreDia = (iso: string) => DIAS_MENU[(aFecha(iso).getDay() + 6) % 7];
const momentoDe = (id: Momento) => MOMENTOS.find((x) => x.id === id)!;

export function SemanaMenu({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const hoy = hoyLocal();
  // El día va en la dirección, para volver al mismo desde un plato.
  const [params, setParams] = useSearchParams();
  const pedido = params.get("dia") ?? "";
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(pedido) ? pedido : hoy;
  const setDia = (d: string) => setParams(d === hoy ? {} : { dia: d }, { replace: true, preventScrollReset: true });
  const { data: menus, isError } = useMenusSemana(paciente?.id);
  const diaMenu = useDiaMenu(paciente?.id);
  const vale = useMemo(() => menuPara((menus ?? []).filter((m) => m.estado === "aprobado"), dia), [menus, dia]);
  if (!paciente) return null;
  const semana = semanaDe(dia);
  const cuenta = (f: string) => {
    const x = diaMenu!(f);
    const total = x.asignadas.length;
    if (!total) return "Sin menú";
    return f > hoy ? `${total} ${total === 1 ? "comida" : "comidas"}` : `${x.marcadas.length} de ${total} registradas`;
  };
  const d = diaMenu ? diaMenu(dia) : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <BotonVolver respaldo={rutaNutricion("menu", participante)} className="mb-1" />
        <h1 className="m-0 font-serif text-titulo font-normal leading-tight text-tinta">{semana.includes(hoy) ? "La semana" : `Semana del ${corto(semana[0])}`}</h1>
      </div>
      {isError ? (
        <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer el menú. Revisá tu conexión.</p>
      ) : !d ? (
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      ) : (
        <div>
          <Semana
            etiqueta="El menú de la semana"
            encabezado={null}
            dias={semana.map((f) => ({ clave: f, dia: nombreDia(f), numero: aFecha(f).getDate(), tiempo: f < hoy ? "paso" : f > hoy ? "falta" : "hoy", completo: ["completo", "evaluado"].includes(diaMenu!(f).estado), cuenta: cuenta(f) }))}
            elegido={semana.indexOf(dia)}
            onElegir={(i) => setDia(semana[i])}
            tarjeta={(onHoy) => (
              <TarjetaDelDia dia={nombreDia(dia)} numero={aFecha(dia).getDate()} esHoy={dia === hoy} cuenta={cuenta(dia)} onHoy={onHoy ?? (semana.includes(hoy) ? undefined : () => setDia(hoy))}>
                <Comidas key={dia} patientId={paciente.id} dia={dia} hoy={hoy} d={d} vos={vos} participante={participante} />
              </TarjetaDelDia>
            )}
          />
          <nav aria-label="Otras semanas" className="mt-2 flex items-center justify-between gap-3">
            <button type="button" className={enlace} onClick={() => setDia(sumarDias(semana[6], -7))}>Anterior</button>
            {semana[0] <= sumarDias(hoy, 14) && <button type="button" className={enlace} onClick={() => setDia(sumarDias(semana[0], 7))}>Siguiente</button>}
          </nav>
          {vale?.sigue && d.asignadas.length > 0 && <p className="m-0 mt-2 text-base leading-relaxed text-tinta-suave">Sigue el menú del {corto(vale.menu.semana)}, hasta el próximo.</p>}
        </div>
      )}
    </div>
  );
}

function Comidas({ patientId, dia, hoy, d, vos, participante }: { patientId: string; dia: string; hoy: string; d: DiaMenu; vos: boolean; participante: boolean }) {
  const { momentos, elegida, porcionDe } = useComidasDelDia(patientId, dia, hoy, d);
  const [abierta, setAbierta] = useState<Momento | null>(null);
  const seAnota = dia <= hoy && dia >= sumarDias(hoy, -7);
  if (abierta)
    return (
      <div className="se-abre border-0 border-t border-solid border-borde-suave px-4 pb-3 pt-3">
        <p className="m-0 mb-1 text-base font-semibold text-verde-profundo">{momentoDe(abierta).corto}</p>
        <Registrar key={abierta} patientId={patientId} dia={dia} momento={abierta} opciones={d.comidas[abierta] ?? []} elegida={elegida(abierta)} porcion={porcionDe(abierta)} vos={vos} large={participante} onCerrar={() => setAbierta(null)} />
      </div>
    );
  const lista = seAnota ? momentos : momentos.filter((m) => d.comidas[m]?.length || elegida(m));
  if (!lista.length) return null;
  const fila = "flex min-h-16 w-full items-center gap-3 border-0 bg-transparent px-4 py-2 text-left font-sans text-tinta no-underline";
  const activa = "cursor-pointer hover:bg-campo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo";
  return (
    <ul className="m-0 list-none p-0">
      {lista.map((id) => {
        const e = elegida(id);
        const opciones = d.comidas[id] ?? [];
        const q = e && comoQuedo(id, e, porcionDe(id), vos);
        const dentro = (
          <>
            {e ? (
              <span aria-hidden="true" className="mx-[9px] flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-seccion-fria text-semaforo-verde-texto max-[374px]:mx-0"><Visto /></span>
            ) : (
              <span className="shrink-0 max-[374px]:hidden"><IconoMomento momento={id} lado={46} /></span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold leading-snug text-verde-profundo">{momentoDe(id).corto}</span>
              <span className={`block font-medium leading-snug ${participante ? "text-lectura" : "text-base"}`}>{e ? platoDe(e, vos) : opciones.length ? opciones.map((o) => o.nombre).join(" / ") : "Sin anotar"}</span>
            </span>
            {q && <span className={`shrink-0 text-base font-semibold ${q.falta ? "text-verde-profundo underline decoration-dotted underline-offset-4" : "text-semaforo-verde-texto"}`}>{q.texto}</span>}
          </>
        );
        return (
          <li key={id}>
            {seAnota ? (
              <button type="button" onClick={() => setAbierta(id)} className={`${fila} ${activa}`}>
                {dentro}
                {e ? <span className="sr-only">, cambiar</span> : <span className="shrink-0 rounded-full border-[1.5px] border-verde-profundo px-3.5 py-2 text-base font-semibold text-verde-profundo max-[374px]:px-2.5">Registrar</span>}
              </button>
            ) : opciones.length && !e ? (
              <Link to={rutaReceta(participante, dia, id, 0)} className={`${fila} ${activa}`}>
                {dentro}
                <span className="sr-only">, cómo se hace</span>
                <Flecha />
              </Link>
            ) : (
              <div className={fila}>{dentro}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
