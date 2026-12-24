import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../../ui/Button";
import { DIAS_MENU, MOMENTOS, diasSinComidas, lunesDe, menuVacio, normalizarMenu, sumarDias, tieneComidas, type ContenidoMenu, type Momento, type OpcionMenu } from "../../../lib/menuNutricion";
import { hoyLocal, pedirNutricionIA, useDecidirMenu, useMenusSemana, type MenuSemana } from "../../../lib/useNutricion";
import { useElecciones, useGuardarMenu } from "../../../lib/useNutricionArea";
import { usePerfilRecursos } from "../../../lib/usePerfilRecursos";
import { area as cajaTexto, campo, enlace, fecha, rotulo, seccion, titulo, type Aviso } from "./estilos";

// El menú semanal con opciones: cinco momentos por día y, en cada uno, dos o
// tres platos que valen igual. Se arma en blanco, desde el anterior o con IA;
// la familia ve solo el aprobado.

export function MenuSemanal({ patientId, primer, onAviso }: { patientId: string; primer: string; onAviso?: Aviso }) {
  const qc = useQueryClient();
  const { data: menus } = useMenusSemana(patientId);
  const guardar = useGuardarMenu();
  const [pidiendo, setPidiendo] = useState(false);
  const esta = lunesDe(hoyLocal());
  const semanas = [esta, sumarDias(esta, 7), sumarDias(esta, 14)];
  const [semana, setSemana] = useState<string | null>(null);
  const aprobados = (menus ?? []).filter((m) => m.estado === "aprobado");
  const borrador = (menus ?? []).find((m) => m.estado === "borrador");
  const tiene = (s: string) => aprobados.some((m) => m.semana.slice(0, 10) === s);
  // La primera semana que todavía no tiene menú.
  const elegida = semana ?? semanas.find((s) => !tiene(s)) ?? semanas[1];
  const ultimo = aprobados[0];
  const error = (e: unknown) => onAviso?.((e as Error).message, true);
  const crear = (contenido: ContenidoMenu, nota = "") => guardar.mutate({ id: null, patientId, semana: elegida, contenido, nota }, { onError: error });
  async function proponer() {
    setPidiendo(true);
    const r = await pedirNutricionIA({ accion: "menu", patientId, semana: elegida });
    setPidiendo(false);
    if (r.estado === "ok") {
      await qc.invalidateQueries({ queryKey: ["menus-semana"] });
      onAviso?.(r.aviso ?? "Menú propuesto: revisalo antes de aprobarlo.", !!r.aviso);
    } else onAviso?.(r.aviso ?? "No se pudo proponer el menú.", true);
  }
  return (
    <section className={seccion}>
      <div>
        <h3 className={titulo}>Menú de la semana</h3>
        <p className="m-0 mt-0.5 text-[14px] text-tinta-suave">La familia lo ve por día en Mi menú, solo cuando lo aprobás. El último aprobado sigue valiendo hasta que haya otro.</p>
      </div>
      {!borrador && menus && (
        <div className="grid gap-3 rounded-2xl bg-campo px-4 py-4">
          <label className={`${rotulo} max-w-[320px]`}>
            Semana
            <select value={elegida} onChange={(e) => setSemana(e.target.value)} className={campo}>
              {semanas.map((s, i) => (
                <option key={s} value={s}>
                  {["Esta semana", "La próxima", "En dos semanas"][i]} (lunes {fecha(s)}){tiene(s) ? " · ya tiene menú" : ""}
                </option>
              ))}
            </select>
          </label>
          {tiene(elegida) && <p className="m-0 text-[14px] text-aviso-texto">Al aprobar el nuevo, reemplaza al que ya ve la familia esa semana.</p>}
          <div className="flex flex-wrap gap-2">
            <Button dense onClick={() => void proponer()} disabled={pidiendo || guardar.isPending}>
              {pidiendo ? "Preparando…" : "Proponer con IA"}
            </Button>
            {ultimo && (
              <Button dense variant="secondary" onClick={() => crear(normalizarMenu(ultimo.contenido), ultimo.nota ?? "")} disabled={pidiendo || guardar.isPending}>
                Partir del último ({fecha(ultimo.semana)})
              </Button>
            )}
            <Button dense variant="secondary" onClick={() => crear(menuVacio())} disabled={pidiendo || guardar.isPending}>
              En blanco
            </Button>
          </div>
        </div>
      )}
      {borrador && <Editor key={borrador.id} m={borrador} patientId={patientId} onAviso={onAviso} />}
      {ultimo && <Elecciones patientId={patientId} primer={primer} aprobado={ultimo} />}
    </section>
  );
}

const PALABRAS: Record<string, RegExp> = {
  pescado: /pescad|at[uú]n|sardin|tilapia|corvina|salm[oó]n|trucha|marisc|camar[oó]n/i,
  frutos_secos: /\bnue(z|ces)|almendra|man[ií]\b|maran[oñ]|pistach|avellana|macadamia/i,
  huevo: /huevo|omelet|tortilla española|mayonesa/i,
  leche: /leche|queso|yogur|natilla|mantequilla|crema dulce|helado|requesón/i,
};

function Editor({ m, patientId, onAviso }: { m: MenuSemana; patientId: string; onAviso?: Aviso }) {
  const guardar = useGuardarMenu();
  const decidir = useDecidirMenu();
  const { data: perfil } = usePerfilRecursos(patientId);
  const [c, setC] = useState(() => normalizarMenu(m.contenido));
  const [nota, setNota] = useState(m.nota ?? "");
  const [notas, setNotas] = useState(() => c.notas.join("\n"));
  const [compras, setCompras] = useState(() => c.compras.join("\n"));
  const [i, setI] = useState(0);
  const [guardado, setGuardado] = useState(() => JSON.stringify([c, m.nota ?? "", c.notas.join("\n"), c.compras.join("\n")]));
  const sucio = JSON.stringify([c, nota, notas, compras]) !== guardado;
  const lineas = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
  // Sin opciones vacías: normalizarMenu las descarta.
  const final = () => normalizarMenu({ ...c, notas: lineas(notas), compras: lineas(compras) });
  const ops = (d: number, k: Momento) => c.dias[d].comidas[k] ?? [];
  const poner = (k: Momento, lista: OpcionMenu[]) => setC({ ...c, dias: c.dias.map((d, j) => (j === i ? { ...d, comidas: { ...d.comidas, [k]: lista } } : d)) });
  const faltan = diasSinComidas(normalizarMenu(c));
  const alergias = Object.entries(perfil?.nutricion?.alergias ?? {}).filter(([, v]) => v).map(([k]) => k);
  const ojo = useMemo(() => {
    const out: string[] = [];
    for (const d of c.dias)
      for (const mo of MOMENTOS)
        for (const o of d.comidas[mo.id] ?? [])
          for (const a of alergias) if (PALABRAS[a]?.test(`${o.nombre} ${o.preparacion ?? ""}`)) out.push(`${d.dia}, ${mo.label.toLowerCase()}: «${o.nombre}» puede tener ${a.replace("_", " ")}`);
    return out;
  }, [c, alergias]);
  const error = (e: unknown) => onAviso?.((e as Error).message, true);
  const copiarA = (destino: string) => {
    const j = Number(destino);
    if (destino === "" || Number.isNaN(j)) return;
    const deAca = c.dias[i].comidas;
    setC({ ...c, dias: c.dias.map((d, k) => ((j === 7 ? k !== i : k === j) ? { ...d, comidas: structuredClone(deAca) } : d)) });
    onAviso?.(j === 7 ? `${DIAS_MENU[i]} copiado a toda la semana.` : `${DIAS_MENU[i]} copiado al ${DIAS_MENU[j].toLowerCase()}.`);
  };
  function aprobar() {
    if (ojo.length && !window.confirm(`Hay platos que podrían tener algo a lo que es alérgica esta persona:\n\n${ojo.slice(0, 6).join("\n")}\n\n¿Aprobar igual?`)) return;
    if (faltan.length && !window.confirm(`Sin comidas: ${faltan.join(", ")}. ¿Aprobar igual?`)) return;
    decidir.mutate({ id: m.id, estado: "aprobado", contenido: final(), nota }, { onSuccess: () => onAviso?.("Menú aprobado: ya lo ve la familia."), onError: error });
  }
  return (
    <div className="grid gap-4">
      <p className="m-0 text-[14px] font-semibold text-aviso-texto">Borrador de la semana del lunes {fecha(m.semana)}: todavía no lo ve la familia.</p>
      {ojo.length > 0 && (
        <div role="status" className="rounded-2xl bg-alerta px-4 py-3 text-[14.5px] text-alerta-texto">
          <strong>Revisá por sus alergias:</strong>
          <ul className="m-0 list-disc mt-1 grid gap-0.5 pl-5">{ojo.slice(0, 6).map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
      <div role="group" aria-label="Día del menú" className="flex flex-wrap gap-1.5">
        {DIAS_MENU.map((d, j) => (
          <button key={d} type="button" aria-pressed={i === j} onClick={() => setI(j)} className={`min-h-11 rounded-full border-[1.5px] px-3.5 font-sans text-[14.5px] font-semibold cursor-pointer ${i === j ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde bg-white text-tinta hover:border-verde-serenidad"}`}>
            {d}
            {faltan.includes(d) && <span className="font-normal"> · vacío</span>}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="m-0 font-serif text-[20px] font-normal text-tinta">{DIAS_MENU[i]}</h4>
        <label className="flex items-center gap-2 text-[14px] font-semibold text-tinta">
          Copiar este día a
          <select value="" onChange={(e) => copiarA(e.target.value)} className={campo}>
            <option value="">Elegir…</option>
            {DIAS_MENU.map((d, j) => j !== i && <option key={d} value={j}>{d}</option>)}
            <option value="7">Toda la semana</option>
          </select>
        </label>
      </div>
      {MOMENTOS.map((mo) => {
        const lista = ops(i, mo.id);
        return (
          <fieldset key={mo.id} className="m-0 grid min-w-0 gap-2.5 rounded-2xl border border-borde px-4 py-3">
            <legend className="px-1 text-[15px] font-bold text-tinta">{mo.label}</legend>
            {lista.map((o, n) => {
              const cambiar = (x: Partial<OpcionMenu>) => poner(mo.id, lista.map((y, k) => (k === n ? { ...y, ...x } : y)));
              const de = `opción ${n + 1} de ${mo.label.toLowerCase()}`;
              return (
                <div key={n} className="grid gap-2 border-b border-borde pb-3 last-of-type:border-b-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-start">
                  <input value={o.nombre} maxLength={200} aria-label={`Plato, ${de}`} placeholder="Plato" onChange={(e) => cambiar({ nombre: e.target.value })} className={`${campo} w-full min-w-0`} />
                  <input value={o.porcion ?? ""} aria-label={`Porción, ${de}`} placeholder="Porción: 1 taza" onChange={(e) => cambiar({ porcion: e.target.value })} className={`${campo} w-full min-w-0`} />
                  <button type="button" className={`${enlace} min-h-11`} onClick={() => poner(mo.id, lista.filter((_, k) => k !== n))}>
                    Quitar<span className="sr-only"> {de}</span>
                  </button>
                  <textarea rows={1} value={o.preparacion ?? ""} aria-label={`Preparación, ${de}`} placeholder="Cómo se prepara (opcional)" onChange={(e) => cambiar({ preparacion: e.target.value })} className={`${cajaTexto} sm:col-span-2`} />
                </div>
              );
            })}
            {lista.length < 4 && (
              <button type="button" className={`${enlace} justify-self-start`} onClick={() => poner(mo.id, [...lista, { nombre: "" }])}>
                + {lista.length ? "Otra opción" : "Agregar un plato"}
                <span className="sr-only"> en {mo.label.toLowerCase()}</span>
              </button>
            )}
          </fieldset>
        );
      })}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={rotulo}>
          Consejos de la semana, uno por línea
          <textarea rows={4} value={notas} onChange={(e) => setNotas(e.target.value)} className={cajaTexto} />
        </label>
        <label className={rotulo}>
          Lista de compras, una cosa por línea
          <textarea rows={4} value={compras} onChange={(e) => setCompras(e.target.value)} className={cajaTexto} />
        </label>
      </div>
      <label className={rotulo}>
        Nota para la familia (opcional)
        <input value={nota} onChange={(e) => setNota(e.target.value)} className={campo} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button dense onClick={aprobar} disabled={decidir.isPending || guardar.isPending || !tieneComidas(normalizarMenu(c))}>
          Aprobar y mostrar a la familia
        </Button>
        <Button
          dense
          variant="secondary"
          disabled={!sucio || guardar.isPending}
          onClick={() => {
            const foto = JSON.stringify([c, nota, notas, compras]);
            guardar.mutate({ id: m.id, patientId, semana: m.semana.slice(0, 10), contenido: final(), nota }, { onSuccess: () => { setGuardado(foto); onAviso?.("Borrador guardado."); }, onError: error });
          }}
        >
          {guardar.isPending ? "Guardando…" : sucio ? "Guardar borrador" : "Guardado"}
        </Button>
        <Button dense variant="secondary" disabled={decidir.isPending} onClick={() => window.confirm("¿Descartar este borrador?") && decidir.mutate({ id: m.id, estado: "descartado" }, { onSuccess: () => onAviso?.("Borrador descartado."), onError: error })}>
          Descartar
        </Button>
      </div>
    </div>
  );
}

function Elecciones({ patientId, primer, aprobado }: { patientId: string; primer: string; aprobado: MenuSemana }) {
  const { data } = useElecciones(patientId);
  const hoy = hoyLocal();
  const ult = (data ?? []).filter((e) => e.fecha > sumarDias(hoy, -14));
  const del = ult.filter((e) => e.del_menu).length;
  return (
    <details className="rounded-2xl border border-borde px-4 py-3">
      <summary className="min-h-8 cursor-pointer text-[15px] font-semibold text-tinta">
        Qué comió {primer} {ult.length ? `(últimos 14 días: ${del} de ${ult.length} del menú)` : ""}
      </summary>
      <p className="m-0 mt-2 text-[13.5px] text-tinta-suave">Último menú aprobado: semana del {fecha(aprobado.semana)}.</p>
      {ult.length ? (
        <ul className="m-0 mt-2 grid list-none gap-1 p-0 text-[14.5px] text-tinta">
          {ult.slice(0, 40).map((e) => (
            <li key={`${e.fecha}-${e.momento}`}>
              <strong className="font-semibold">{fecha(e.fecha)}</strong> · {MOMENTOS.find((x) => x.id === e.momento)?.label}: {e.opcion}
              {!e.del_menu && <span className="ml-1.5 rounded-full bg-campo px-2 py-0.5 text-[12.5px] text-tinta-suave">otra cosa</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 mt-2 text-[14.5px] text-tinta-tenue">Todavía no marcaron qué comieron.</p>
      )}
    </details>
  );
}
