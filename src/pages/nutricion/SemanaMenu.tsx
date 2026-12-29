import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Visto } from "../../components/actividad/TarjetaActividad";
import { Flecha } from "../../components/nutricion/Fila";
import { FONDO_MOMENTO, IconoMomento } from "../../components/nutricion/IconoMomento";
import { comoQuedo, platoDe, useComidasDelDia } from "../../components/nutricion/Registrar";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { DIAS_MENU, MOMENTOS, aFecha, menuPara, semanaDe, sumarDias, type DiaMenu, type Momento } from "../../lib/menuNutricion";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana } from "../../lib/useNutricion";
import { useParaMi } from "../../lib/useParaMi";

// «La semana» del menú: arriba, los siete días como platos cuyo aro se llena
// con lo registrado; abajo, las comidas del día que se mira. Cada comida abre
// su página, donde se ve y se registra.

const corto = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
const breve = (iso: string) => aFecha(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short" }).replace(".", "");
const nombreDia = (iso: string) => DIAS_MENU[(aFecha(iso).getDay() + 6) % 7];
const momentoDe = (id: Momento) => MOMENTOS.find((x) => x.id === id)!;

export function SemanaMenu({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const hoy = hoyLocal();
  // El día va en la dirección, para volver al mismo desde una comida.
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
  const haySiguiente = semana[0] <= sumarDias(hoy, 14);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5.5">
      <div>
        <BotonVolver respaldo={rutaNutricion("menu", participante)} className="mb-1" />
        <h1 className="m-0 font-serif text-titulo font-normal leading-tight text-tinta">La semana</h1>
      </div>
      {isError ? (
        <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer el menú. Revisá tu conexión.</p>
      ) : !d ? (
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      ) : (
        <>
          <section aria-label="Los días" className="relative overflow-hidden rounded-[28px] px-3 pb-4.5 pt-2.5 text-white sm:px-6" style={{ backgroundImage: "var(--caja-marca)" }}>
            <span aria-hidden="true" className="absolute -right-12 -top-16 h-44 w-44 rounded-[50%_14%_50%_50%] bg-white/[0.07]" />
            <span aria-hidden="true" className="absolute -bottom-20 -left-10 h-44 w-44 rounded-[50%_50%_50%_14%] bg-mostaza-vital/10" />
            <div className="relative flex items-center justify-between gap-2">
              <Paso atras onClick={() => setDia(sumarDias(semana[6], -7))}>Semana anterior</Paso>
              <p aria-live="polite" className="m-0 font-serif text-tarjeta leading-tight">{breve(semana[0])} a {breve(semana[6])}</p>
              {haySiguiente ? <Paso onClick={() => setDia(sumarDias(semana[0], 7))}>Semana siguiente</Paso> : <span className="w-11" />}
            </div>
            <ol className="relative m-0 mt-2 grid list-none grid-cols-7 p-0">
              {semana.map((f) => {
                const x = diaMenu!(f);
                return (
                  <li key={f}>
                    <DiaPlato iso={f} esHoy={f === hoy} elegido={f === dia} cuenta={cuenta(f)} parte={f <= hoy && x.asignadas.length ? x.marcadas.length / x.asignadas.length : 0} onClick={() => setDia(f)} />
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-labelledby="el-dia" className="grid grid-cols-[minmax(0,1fr)] gap-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 id="el-dia" className="m-0 flex flex-wrap items-center gap-x-2.5 font-serif text-[27px] font-normal leading-tight text-tinta">
                  {nombreDia(dia)} {aFecha(dia).getDate()}
                  {dia === hoy && <span className="rounded-full bg-mostaza-vital px-3 py-0.5 font-sans text-base font-bold">Hoy</span>}
                </h2>
                <p className="m-0 mt-0.5 text-base text-tinta-suave">{cuenta(dia)}</p>
              </div>
              {dia !== hoy && (
                <button type="button" onClick={() => setDia(hoy)} className="min-h-11 shrink-0 cursor-pointer rounded-full border-[1.5px] border-solid border-verde-profundo bg-white px-4 font-sans text-base font-semibold text-verde-profundo hover:bg-campo">
                  Volver a hoy
                </button>
              )}
            </div>
            <Comidas key={dia} patientId={paciente.id} dia={dia} hoy={hoy} d={d} vos={vos} participante={participante} />
            {vale?.sigue && d.asignadas.length > 0 && <p className="m-0 text-base leading-relaxed text-tinta-suave">Sigue el menú del {corto(vale.menu.semana)}, hasta el próximo.</p>}
          </section>
        </>
      )}
    </div>
  );
}

function Paso({ atras = false, onClick, children }: { atras?: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={children} className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-white hover:bg-white/15 focus-visible:!outline-white">
      <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={atras ? "M12.5 4.5 7 10l5.5 5.5" : "M7.5 4.5 13 10l-5.5 5.5"} /></svg>
    </button>
  );
}

// Un día: un plato con su número. El aro se llena con lo registrado; el que se
// mira, en mostaza.
function DiaPlato({ iso, esHoy, elegido, cuenta, parte, onClick }: { iso: string; esHoy: boolean; elegido: boolean; cuenta: string; parte: number; onClick: () => void }) {
  const r = 21;
  const c = 2 * Math.PI * r;
  return (
    <button type="button" aria-pressed={elegido} onClick={onClick} className="grid w-full cursor-pointer justify-items-center gap-1.5 rounded-2xl border-0 bg-transparent px-0 py-1.5 font-sans text-white hover:bg-white/10 focus-visible:!outline-white">
      <span className="sr-only">{[`${nombreDia(iso)} ${aFecha(iso).getDate()}`, esHoy ? "hoy" : null, cuenta].filter(Boolean).join(", ")}</span>
      <span aria-hidden="true" className={`text-base leading-none ${elegido ? "font-bold" : "font-medium text-white/85"}`}>{nombreDia(iso).slice(0, 3)}</span>
      <span aria-hidden="true" className="relative block aspect-square w-full max-w-12">
        <svg viewBox="0 0 48 48" className="block h-full w-full -rotate-90">
          <circle cx="24" cy="24" r={r} fill={elegido ? "#f4d096" : "rgba(255,255,255,0.1)"} stroke={elegido ? "#f4d096" : "rgba(255,255,255,0.28)"} strokeWidth="3.5" />
          {parte > 0 && <circle cx="24" cy="24" r={r} fill="none" stroke={elegido ? "#fff" : "#f4d096"} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - parte)} />}
        </svg>
        <span className={`absolute inset-0 flex items-center justify-center font-serif text-[20px] leading-none ${elegido ? "text-tinta" : ""}`}>{aFecha(iso).getDate()}</span>
      </span>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${esHoy ? "bg-mostaza-vital" : "bg-transparent"}`} />
    </button>
  );
}

function Comidas({ patientId, dia, hoy, d, vos, participante }: { patientId: string; dia: string; hoy: string; d: DiaMenu; vos: boolean; participante: boolean }) {
  const { momentos, elegida, porcionDe } = useComidasDelDia(patientId, dia, hoy, d);
  const seAnota = dia <= hoy && dia >= sumarDias(hoy, -7);
  const lista = seAnota ? momentos : momentos.filter((m) => d.comidas[m]?.length || elegida(m));
  if (!lista.length) return null;
  const fila = "flex min-h-21 w-full items-center gap-4 px-4 py-3 text-tinta no-underline";
  return (
    <ul className="m-0 grid list-none divide-y divide-borde overflow-hidden rounded-caja bg-white p-0 shadow-suave ring-1 ring-borde">
      {lista.map((id) => {
        const e = elegida(id);
        const [plato, ...otras] = (d.comidas[id] ?? []).map((o) => o.nombre);
        const q = e && comoQuedo(id, e, porcionDe(id), vos);
        const dentro = (
          <>
            <span className="relative shrink-0">
              <IconoMomento momento={id} lado={58} fondo={FONDO_MOMENTO[id]} />
              {e && <span aria-hidden="true" className="absolute -bottom-1 -right-1 flex h-6.5 w-6.5 items-center justify-center rounded-full border-2 border-white bg-verde-profundo text-white"><Visto /></span>}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold leading-snug text-verde-profundo">{momentoDe(id).corto}</span>
              <span className={`block font-semibold leading-snug ${participante ? "text-tarjeta" : "text-lectura"}`}>{e ? platoDe(e, vos) : (plato ?? "Sin registrar")}</span>
              {!e && otras.length > 0 && <span className="block text-base leading-snug text-tinta-suave">{otras.length === 1 ? `También vale: ${otras[0][0].toLowerCase()}${otras[0].slice(1)}` : `y ${otras.length} opciones más`}</span>}
              {q && q.texto !== "Listo" && q.texto !== (e && platoDe(e, vos)) && <span className={`block text-base font-semibold leading-snug ${q.falta ? "text-verde-profundo" : "text-semaforo-verde-texto"}`}>{q.falta ? (vos ? "¿Cuánto comiste?" : "¿Cuánto comió?") : q.texto}</span>}
            </span>
          </>
        );
        return (
          <li key={id}>
            {seAnota || plato ? (
              <Link to={rutaReceta(participante, dia, id)} className={`${fila} hover:bg-fila-fria focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo`}>
                {dentro}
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
