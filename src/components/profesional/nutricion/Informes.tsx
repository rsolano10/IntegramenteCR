import { useMemo, useRef, useState } from "react";
import { Button } from "../../ui/Button";
import { Modal } from "../../ui/Modal";
import { VerInforme } from "../../nutricion/VerInforme";
import { LineaMetrica } from "../../nutricion/LineaMetrica";
import { GRUPOS, METRICAS, leerNumero, metrica, numero, revisar, type Rangos, type Valores } from "../../../lib/composicion";
import { hoyLocal, pedirNutricionIA } from "../../../lib/useNutricion";
import { useArchivoMedicion, useBorrarComposicion, useComposicion, useConfirmarComposicion, useSubirComposicion, type Composicion } from "../../../lib/useNutricionArea";
import { area as cajaTexto, campo, enlace, fecha, rotulo, seccion, titulo, type Aviso } from "./estilos";

// Los informes de la máquina de composición corporal: se sube la foto o el
// PDF, la IA llena los valores y la nutricionista los compara con el original
// antes de confirmar. Nada llega a la familia sin esa confirmación.

interface Abierta {
  c: Composicion;
  valores: Valores;
  rangos: Rangos;
  fecha: string;
  leida: boolean;
}

export function Informes({ patientId, primer, onAviso }: { patientId: string; primer: string; onAviso?: Aviso }) {
  const { data, refetch } = useComposicion(patientId);
  const subir = useSubirComposicion();
  const input = useRef<HTMLInputElement>(null);
  const [paso, setPaso] = useState<"" | "subiendo" | "leyendo">("");
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const confirmadas = useMemo(() => (data ?? []).filter((c) => c.estado === "confirmada"), [data]);
  const borradores = (data ?? []).filter((c) => c.estado === "borrador");

  async function abrir(id: string, leer: boolean) {
    const c = (await refetch()).data?.find((x) => x.id === id);
    if (!c) return;
    const lista: Abierta = { c, valores: c.valores ?? {}, rangos: c.rangos ?? {}, fecha: c.estado === "borrador" ? hoyLocal() : c.fecha, leida: false };
    if (leer && c.archivo_path) {
      setPaso("leyendo");
      const r = await pedirNutricionIA({ accion: "medicion", patientId, path: c.archivo_path });
      if (r.estado === "ok" && r.medicion) Object.assign(lista, { valores: r.medicion.valores, rangos: r.medicion.rangos, fecha: r.medicion.fecha ?? "", leida: true });
      else onAviso?.(r.aviso ?? "La IA no pudo leerlo: completá los valores a mano.", true);
    }
    setPaso("");
    setAbierta(lista);
  }
  async function elegir(f: File | undefined) {
    if (!f) return;
    setPaso("subiendo");
    try {
      const { id } = await subir.mutateAsync({ patientId, archivo: f });
      await abrir(id, true);
    } catch (e) {
      setPaso("");
      onAviso?.((e as Error).message, true);
    }
  }
  async function aMano() {
    try {
      const { id } = await subir.mutateAsync({ patientId, archivo: null });
      await abrir(id, false);
    } catch (e) {
      onAviso?.((e as Error).message, true);
    }
  }

  return (
    <section className={seccion}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 className={titulo}>Composición corporal</h3>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={enlace} onClick={() => void aMano()} disabled={!!paso || subir.isPending}>
            Anotar a mano
          </button>
          <input ref={input} type="file" accept="image/*,application/pdf" className="hidden" aria-label="Informe de la máquina" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void elegir(f); }} />
          <Button dense onClick={() => input.current?.click()} disabled={!!paso}>
            {paso === "subiendo" ? "Subiendo…" : paso === "leyendo" ? "Leyendo el informe…" : "Subir informe"}
          </Button>
        </div>
      </div>
      <p className="m-0 text-[14px] text-tinta-suave">Foto, captura o PDF del informe de la máquina. La IA llena los valores, los revisás al lado del original y, al confirmar, la familia ve el informe y el progreso.</p>
      <span role="status" className="sr-only">{paso === "leyendo" ? "Leyendo el informe" : ""}</span>

      {borradores.map((b) => (
        <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-aviso px-4 py-3 text-[14.5px] text-aviso-texto">
          <span>
            <strong>Sin confirmar:</strong> informe del {fecha(b.created_at)}. La familia todavía no lo ve.
          </span>
          <Button dense variant="secondary" onClick={() => void abrir(b.id, !!b.archivo_path)} disabled={!!paso}>
            Revisar
          </Button>
        </div>
      ))}

      {confirmadas.length > 0 ? <Historia lista={confirmadas} onEditar={(id) => void abrir(id, false)} /> : !borradores.length && <p className="m-0 text-[14px] text-tinta-tenue">Todavía no hay informes de {primer}.</p>}

      {abierta && (
        <Revision
          key={abierta.c.id}
          a={abierta}
          primer={primer}
          otras={confirmadas.filter((c) => c.id !== abierta.c.id)}
          onAviso={onAviso}
          onClose={() => setAbierta(null)}
        />
      )}
    </section>
  );
}

function Historia({ lista, onEditar }: { lista: Composicion[]; onEditar: (id: string) => void }) {
  const [clave, setClave] = useState("esqueletica_kg");
  const [comparar, setComparar] = useState(1);
  const [todo, setTodo] = useState(false);
  const [ultima] = lista;
  const antes = lista[Math.min(comparar, lista.length - 1)];
  const hayAntes = lista.length > 1;
  const m = metrica(clave)!;
  const con = METRICAS.filter((x) => lista.some((c) => c.valores[x.clave] != null));
  const puntos = lista.filter((c) => c.valores[clave] != null).map((c) => ({ fecha: c.fecha, valor: c.valores[clave] })).reverse();
  const grupos = GRUPOS.slice(0, todo ? undefined : 1).map((g) => ({ ...g, metricas: g.metricas.filter((x) => ultima.valores[x.clave] != null || (hayAntes && antes.valores[x.clave] != null)) })).filter((g) => g.metricas.length);
  return (
    <div className="grid gap-4">
      {hayAntes && (
        <div className="grid gap-2">
          <label className={`${rotulo} max-w-[300px]`}>
            Ver en el tiempo
            <select value={clave} onChange={(e) => setClave(e.target.value)} className={campo}>
              {con.map((x) => (
                <option key={x.clave} value={x.clave}>{nombreDe(x.clave)}</option>
              ))}
            </select>
          </label>
          {puntos.length > 1 ? <LineaMetrica clave={clave} label={m.label} puntos={puntos} rango={ultima.rangos[clave] ?? null} /> : <p className="m-0 text-[14px] text-tinta-tenue">Hay un solo valor de esta métrica.</p>}
        </div>
      )}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Comparación de mediciones">
        <table className="w-full min-w-[480px] border-collapse text-[14.5px] text-tinta">
          <caption className="sr-only">Métricas de la última medición comparadas con otra</caption>
          <thead>
            <tr className="text-left text-[13px] text-tinta-tenue">
              <th scope="col" className="py-1.5 pr-3 font-semibold">Métrica</th>
              <th scope="col" className="py-1.5 pr-3 text-right font-semibold">{fecha(ultima.fecha)}</th>
              {hayAntes && (
                <>
                  <th scope="col" className="py-1.5 pr-3 text-right font-semibold">
                    <select aria-label="Comparar con" value={Math.min(comparar, lista.length - 1)} onChange={(e) => setComparar(Number(e.target.value))} className="min-h-9 rounded-lg border border-borde-campo bg-white px-1.5 font-sans text-[13px] text-tinta">
                      {lista.slice(1).map((c, i) => (
                        <option key={c.id} value={i + 1}>{fecha(c.fecha)}</option>
                      ))}
                    </select>
                  </th>
                  <th scope="col" className="py-1.5 pr-3 text-right font-semibold">Cambio</th>
                </>
              )}
              <th scope="col" className="py-1.5 text-right font-semibold">Rango</th>
            </tr>
          </thead>
          {grupos.map((g) => (
            <tbody key={g.titulo}>
              {todo && (
                <tr>
                  <th scope="rowgroup" colSpan={5} className="pb-1 pt-4 text-left font-bold text-verde-profundo">{g.titulo}</th>
                </tr>
              )}
              {g.metricas.map((x) => {
                const a = ultima.valores[x.clave];
                const b = hayAntes ? antes.valores[x.clave] : undefined;
                const r = ultima.rangos[x.clave];
                const fuera = a != null && r && (a < r[0] || a > r[1]) ? (a < r[0] ? "Bajo" : "Alto") : null;
                const d = a != null && b != null ? Math.round((a - b) * 100) / 100 : null;
                return (
                  <tr key={x.clave} className="border-t border-borde">
                    <th scope="row" className="py-1.5 pr-3 text-left font-semibold">{x.label}</th>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{a != null ? `${numero(a, x.dec)} ${x.unidad}` : "—"}</td>
                    {hayAntes && (
                      <>
                        <td className="py-1.5 pr-3 text-right tabular-nums text-tinta-suave">{b != null ? numero(b, x.dec) : "—"}</td>
                        <td className="py-1.5 pr-3 text-right font-semibold tabular-nums">{d == null ? "—" : d === 0 ? "=" : `${d > 0 ? "+" : "−"}${numero(Math.abs(d), x.dec)}`}</td>
                      </>
                    )}
                    <td className="py-1.5 text-right tabular-nums text-tinta-suave">
                      {r ? `${numero(r[0], x.dec)} a ${numero(r[1], x.dec)}` : "—"}
                      {fuera && <span className="ml-1.5 rounded-full bg-aviso px-2 py-0.5 text-[12.5px] font-semibold text-aviso-texto">{fuera}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
      <button type="button" className={`${enlace} justify-self-start`} aria-expanded={todo} onClick={() => setTodo(!todo)}>
        {todo ? "Ver solo las principales" : "Ver todas las métricas (por zona, impedancia y más)"}
      </button>
      <ul className="m-0 grid list-none gap-1.5 p-0">
        {lista.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-campo px-3 py-2 text-[14.5px] text-tinta">
            <span>
              <strong className="font-semibold">{fecha(c.fecha)}</strong>
              {c.nota_familia ? <span className="text-tinta-suave"> · «{c.nota_familia}»</span> : null}
            </span>
            <span className="flex items-center gap-3">
              {c.archivo_path && <VerInforme path={c.archivo_path} mime={c.archivo_mime} fecha={fecha(c.fecha)} />}
              <button type="button" className={enlace} onClick={() => onEditar(c.id)}>
                Corregir<span className="sr-only"> la del {fecha(c.fecha)}</span>
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
// Las zonas se repiten entre grupos (músculo, grasa, impedancia).
function nombreDe(clave: string) {
  const m = metrica(clave)!;
  const g = GRUPOS.find((x) => x.metricas.includes(m))!;
  return GRUPOS.indexOf(g) > 1 ? `${g.titulo.replace(" por zona", "")}: ${m.label.toLowerCase()}` : m.label;
}

function Revision({ a, primer, otras, onAviso, onClose }: { a: Abierta; primer: string; otras: Composicion[]; onAviso?: Aviso; onClose: () => void }) {
  const confirmar = useConfirmarComposicion();
  const borrar = useBorrarComposicion();
  const { data: url } = useArchivoMedicion(a.c.archivo_path);
  const [dia, setDia] = useState(a.fecha);
  const [nota, setNota] = useState(a.c.nota_familia ?? "");
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(METRICAS.map((m) => [m.clave, a.valores[m.clave] != null ? numero(a.valores[m.clave], m.dec) : ""])));
  const valores: Valores = {};
  const malos: string[] = [];
  for (const m of METRICAS) {
    const n = leerNumero(v[m.clave]);
    if (n == null) continue;
    if (Number.isNaN(n)) malos.push(m.clave);
    else valores[m.clave] = n;
  }
  const anterior = otras.find((c) => !dia || c.fecha < dia) ?? null;
  const avisos = revisar(valores, anterior?.valores);
  const marcados = new Set([...malos, ...avisos.flatMap((x) => x.claves)]);
  const repetida = otras.find((c) => c.fecha === dia);
  const nuevo = a.c.estado === "borrador";
  const falta = !dia ? "Falta la fecha de la medición." : dia > hoyLocal() ? "La fecha no puede ser futura." : valores.peso == null ? "Falta el peso." : malos.length ? "Hay un valor que no es un número." : "";
  const pdf = a.c.archivo_mime === "application/pdf";
  return (
    <Modal size="xl" onClose={onClose}>
      <div className="grid gap-4">
        <div>
          <h2 className="m-0 font-serif text-[25px] font-normal leading-tight text-tinta">{nuevo ? "Revisar el informe" : "Corregir la medición"}</h2>
          <p className="m-0 mt-1 text-[14.5px] text-tinta-suave">{a.leida ? `La IA leyó ${Object.keys(a.valores).length} valores. Comparalos con el original antes de confirmar.` : "Completá los valores que tengas; el peso y la fecha son necesarios."}</p>
        </div>
        <div className={`grid gap-5 ${url ? "lg:grid-cols-2" : ""}`}>
          {url && (
            <div className="grid content-start gap-2 lg:sticky lg:top-0 lg:max-h-[76vh] lg:overflow-auto">
              {pdf ? <iframe src={url} title="Informe original" className="h-[420px] w-full rounded-2xl border border-borde lg:h-[70vh]" /> : <img src={url} alt="Informe original" className="block w-full rounded-2xl border border-borde" />}
              <a href={url} target="_blank" rel="noopener noreferrer" className="text-[14px] font-semibold text-verde-profundo">
                Abrir el original en grande
              </a>
            </div>
          )}
          <div className="grid content-start gap-4">
            <label className={rotulo}>
              Fecha de la medición
              <input type="date" max={hoyLocal()} value={dia} onChange={(e) => setDia(e.target.value)} className={campo} />
            </label>
            {repetida && <p role="status" className="m-0 rounded-2xl bg-aviso px-4 py-2.5 text-[14.5px] text-aviso-texto">Ya hay una medición confirmada con esa fecha. Revisá que no sea el mismo informe.</p>}
            {avisos.length > 0 && (
              <div role="status">
                <ul className="m-0 grid list-none gap-1 rounded-2xl bg-aviso px-4 py-3 text-[14.5px] text-aviso-texto">
                {avisos.map((x) => (
                  <li key={x.texto}>{x.texto}</li>
                ))}
              </ul>
              </div>
            )}
            {GRUPOS.map((g, i) => (
              <details key={g.titulo} open={i < 2 || g.metricas.some((m) => marcados.has(m.clave))} className="rounded-2xl border border-borde px-4 py-3">
                <summary className="min-h-8 cursor-pointer text-[15px] font-bold text-tinta">{g.titulo}</summary>
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2.5">
                  {g.metricas.map((m) => (
                    <label key={m.clave} className="grid content-end gap-1 text-[13.5px] font-semibold text-tinta">
                      {m.label}
                      {m.unidad ? ` (${m.unidad})` : ""}
                      <input inputMode="decimal" value={v[m.clave]} aria-invalid={marcados.has(m.clave) || undefined} onChange={(e) => setV({ ...v, [m.clave]: e.target.value })} className={`${campo} w-full ${marcados.has(m.clave) ? "border-mostaza-vital bg-aviso" : ""}`} />
                    </label>
                  ))}
                </div>
              </details>
            ))}
            <label className={rotulo}>
              Nota para la familia (opcional)
              <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: el músculo se mantuvo, ¡muy buen trabajo!" className={cajaTexto} />
            </label>
          </div>
        </div>
        {falta && <p role="alert" className="m-0 text-[14.5px] font-semibold text-alerta-texto">{falta}</p>}
        {confirmar.isError && <p role="alert" className="m-0 text-[14.5px] text-alerta-texto">{(confirmar.error as Error).message}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            dense
            disabled={!!falta || confirmar.isPending}
            onClick={() =>
              confirmar.mutate(
                { id: a.c.id, fecha: dia, valores, rangos: a.rangos, nota: nota.trim() },
                { onSuccess: () => { onAviso?.(nuevo ? "Medición confirmada: ya la ve la familia." : "Medición corregida."); onClose(); } },
              )
            }
          >
            {confirmar.isPending ? "Guardando…" : nuevo ? "Confirmar y mostrar a la familia" : "Guardar la corrección"}
          </Button>
          <button
            type="button"
            className="min-h-11 border-0 bg-transparent p-0 font-sans text-[14.5px] font-semibold text-alerta-texto underline decoration-dotted underline-offset-4 cursor-pointer"
            disabled={borrar.isPending}
            onClick={() => {
              if (!window.confirm(`¿Borrar esta medición de ${primer} y su archivo? No se puede deshacer.`)) return;
              borrar.mutate({ id: a.c.id, path: a.c.archivo_path }, { onSuccess: () => { onAviso?.("Medición borrada."); onClose(); }, onError: (e) => onAviso?.((e as Error).message, true) });
            }}
          >
            Borrar
          </button>
        </div>
      </div>
    </Modal>
  );
}
