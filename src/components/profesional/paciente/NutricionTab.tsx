import { useMemo, useState } from "react";
import { Button } from "../../ui/Button";
import { AplicarModal } from "../../revision/ValoracionesClinicas";
import { formatoPuntaje, tendencia } from "../../../lib/instrumentos";
import { useValoracionesClinicas } from "../../../lib/valoracionesClinicas";
import { usePerfilRecursos } from "../../../lib/usePerfilRecursos";
import { COMIDAS, PORCIONES, SENAL_INGESTA_DIAS, diasIngestaBaja, interpretarMna, leerTextura, metaVasos, perdidaPeso, prellenarMna } from "../../../lib/nutricion";
import {
  hoyLocal,
  pedirNutricionIA,
  useBorrarMedida,
  useDecidirMenu,
  useMenusSemana,
  useNutricionPersona,
  useRecetasIA,
  useRegistrarMedida,
  useRevisarRecetaIA,
  type MenuSemana,
  type PedidoRecetaIA,
} from "../../../lib/useNutricion";
import type { Etapa } from "../../../lib/instrumentos";

// Pestaña «Nutrición» de la ficha (evaluación de nutrición, 2026-12-23):
// señales (pérdida de peso, comidas, MNA-SF), medidas del mes, comidas y
// agua de la semana, lo que propuso la IA para revisar y el menú semanal
// que aprueba la nutricionista. Solo para el equipo.

type Answers = Record<string, unknown>;
const fecha = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric" }).replace(".", "");
const diaCorto = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-CR", { weekday: "short", day: "numeric" }).replace(".", "");
const num = (n: number | null | undefined, dec = 1) => (n == null ? "—" : Number(n).toFixed(dec).replace(".", ","));
const ORDEN_ETAPA: Etapa[] = ["preventivo", "dcl", "leve", "moderada", "avanzada"];
const seccion = "rounded-3xl border border-borde bg-white p-5 sm:p-6 grid gap-4";
const titulo = "m-0 font-serif font-normal text-[22px] leading-tight text-tinta";
const campo = "min-h-11 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[15px] text-tinta";
const btnChico = "inline-flex items-center min-h-9 px-3.5 rounded-full text-[13px] font-semibold cursor-pointer font-sans disabled:opacity-50";

function ultimosDias(n: number, hoy = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(hoy);
    d.setDate(d.getDate() - (n - 1 - i));
    return hoyLocal(d);
  });
}
function lunesDe(d = new Date()): string {
  const x = new Date(d);
  const dia = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dia + 7); // la semana que viene
  return hoyLocal(x);
}

export function NutricionTab({ patientId, patientNombre, answers, onAviso }: { patientId: string; patientNombre: string; answers: Answers | null; onAviso?: (m: string, error?: boolean) => void }) {
  const primer = patientNombre.split(" ")[0];
  const hoy = hoyLocal();
  const { data: datos, isLoading } = useNutricionPersona(patientId);
  const { data: valoraciones } = useValoracionesClinicas(patientId);
  const { data: perfil } = usePerfilRecursos(patientId);
  const [aplicar, setAplicar] = useState(false);

  const medidas = datos?.medidas ?? [];
  const perdida = perdidaPeso(medidas);
  const bajos = diasIngestaBaja(datos?.ingesta ?? [], hoy);
  const etapa = (perfil?.etapaOverride ?? [...(perfil?.etapas ?? [])].sort((a, b) => ORDEN_ETAPA.indexOf(b as Etapa) - ORDEN_ETAPA.indexOf(a as Etapa))[0] ?? null) as Etapa | null;
  const prellenado = useMemo(() => prellenarMna(answers ?? {}, medidas, etapa, hoy), [answers, medidas, etapa, hoy]);
  const mnas = (valoraciones ?? []).filter((v) => v.instrumento === "mna_sf");
  const [mna, mnaAnt] = mnas;
  const t = mna && mnaAnt ? tendencia("mna_sf", Number(mnaAnt.puntaje), Number(mna.puntaje)) : null;
  const textura = leerTextura(perfil?.nutricion?.textura_prescrita);

  if (isLoading) return <p className="m-0 text-[15px] text-tinta-tenue">Cargando…</p>;

  return (
    <div className="grid gap-5">
      <section className={seccion}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.14em] text-verde-profundo">Nutrición</p>
            <h3 className="m-0 mt-0.5 font-serif font-normal text-[24px] leading-tight text-tinta">Cómo viene comiendo {primer}</h3>
          </div>
          <p className="m-0 text-[12.5px] text-tinta-tenue">Solo para el equipo · la familia no ve puntajes</p>
        </div>
        {(perdida.alerta || bajos >= SENAL_INGESTA_DIAS) && (
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {perdida.alerta && (
              <li className="rounded-2xl bg-alerta px-4 py-2.5 text-[14.5px] text-alerta-texto">
                <strong>Pérdida de peso:</strong> bajó {num(perdida.alerta === "mes" ? perdida.mes : perdida.seisMeses)} % {perdida.alerta === "mes" ? "en un mes" : "en seis meses"}. Valorá la alimentación.
              </li>
            )}
            {bajos >= SENAL_INGESTA_DIAS && (
              <li className="rounded-2xl bg-aviso px-4 py-2.5 text-[14.5px] text-aviso-texto">
                <strong>Come poco:</strong> la mitad o menos {bajos} días de la última semana.
              </li>
            )}
          </ul>
        )}
        <ul className="m-0 grid list-none gap-2.5 p-0">
          <li className="grid gap-2 rounded-2xl border border-borde px-4 py-3 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-center">
            <span className="grid">
              <span className="text-[14.5px] font-bold text-tinta">MNA-SF</span>
              <span className="text-[12.5px] text-tinta-tenue">Riesgo de desnutrición</span>
            </span>
            <span className="grid gap-0.5 text-[14px]">
              {mna ? (
                <>
                  <span className="text-tinta">
                    <strong className="font-semibold">{formatoPuntaje("mna_sf", Number(mna.puntaje))}</strong> · {fecha(mna.aplicada_en)}
                    {t && <span className={`font-semibold ${t === "peor" ? "text-alerta-texto" : t === "mejor" ? "text-verde-profundo" : "text-tinta-suave"}`}> · {t === "peor" ? "Peor" : t === "mejor" ? "Mejor" : "Igual"} que la anterior</span>}
                  </span>
                  <span className="text-[13px] text-tinta-suave">{interpretarMna(Number(mna.puntaje)).texto}</span>
                </>
              ) : (
                <span className="text-tinta-suave">
                  Sin aplicar. Con lo que ya sabemos quedan {prellenado.faltan.length} {prellenado.faltan.length === 1 ? "pregunta" : "preguntas"} por hacer
                  {prellenado.faltan.includes("F") ? " (incluida la pantorrilla)" : ""}.
                </span>
              )}
            </span>
            <button type="button" onClick={() => setAplicar(true)} className={`${btnChico} border-[1.5px] border-verde-profundo bg-white text-verde-profundo hover:bg-verde-tenue justify-self-start`}>
              {mna ? "Nuevo control" : "Aplicar"}
            </button>
          </li>
          <li className="grid gap-1 rounded-2xl border border-borde px-4 py-3 text-[14px]">
            <span className="text-[14.5px] font-bold text-tinta">Indicaciones</span>
            <span className="text-tinta-suave">
              {textura.alimento || textura.liquido || textura.libre
                ? `Textura: ${[textura.alimento?.nombre, textura.liquido?.nombre, textura.libre].filter(Boolean).join(" · ")}.`
                : "Sin textura indicada."}{" "}
              Se cargan en Planificar → Perfil para recursos.
            </span>
          </li>
        </ul>
      </section>

      <Medidas patientId={patientId} primer={primer} medidas={medidas} onAviso={onAviso} />
      <SemanaComidas ingesta={datos?.ingesta ?? []} agua={datos?.agua ?? []} meta={metaVasos(perfil?.nutricion, answers ?? undefined)} />
      <RecetasIA patientId={patientId} onAviso={onAviso} />
      <MenuSemanal patientId={patientId} primer={primer} onAviso={onAviso} />

      {aplicar && (
        <AplicarModal
          id="mna_sf"
          patientId={patientId}
          primer={primer}
          inicial={prellenado.respuestas as Record<string, string>}
          origen={prellenado.origen}
          onClose={() => setAplicar(false)}
          onListo={(m) => {
            setAplicar(false);
            onAviso?.(m);
          }}
        />
      )}
    </div>
  );
}

function Medidas({ patientId, primer, medidas, onAviso }: { patientId: string; primer: string; medidas: { id?: string; fecha: string; peso_kg: number | null; pantorrilla_cm: number | null; nota?: string | null }[]; onAviso?: (m: string, e?: boolean) => void }) {
  const registrar = useRegistrarMedida();
  const borrar = useBorrarMedida();
  const [peso, setPeso] = useState("");
  const [pant, setPant] = useState("");
  const [f, setF] = useState(hoyLocal());
  const n = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : null);

  function guardar() {
    const p = n(peso);
    const c = n(pant);
    if (p == null && c == null) return;
    registrar.mutate(
      { patientId, peso: p, pantorrilla: c, fecha: f },
      {
        onSuccess: () => {
          setPeso("");
          setPant("");
          onAviso?.("Medidas guardadas.");
        },
        onError: (e) => onAviso?.((e as Error).message, true),
      },
    );
  }

  const conPeso = medidas.filter((m) => m.peso_kg != null);
  return (
    <section className={seccion}>
      <h3 className={titulo}>Peso y pantorrilla</h3>
      <p className="m-0 text-[14px] text-tinta-suave">La familia las anota una vez al mes desde casa. También las podés anotar acá cuando {primer} viene a la clínica.</p>
      {conPeso.length >= 2 && <Tendencia medidas={conPeso.slice(0, 12).reverse()} />}
      {medidas.length ? (
        <ul className="m-0 grid list-none gap-1.5 p-0">
          {medidas.slice(0, 8).map((m, i) => (
            <li key={m.id ?? i} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-campo px-3 py-2 text-[14px]">
              <span className="text-tinta">
                <strong className="font-semibold">{fecha(m.fecha)}</strong> · {m.peso_kg != null ? `${num(m.peso_kg)} kg` : "sin peso"} · {m.pantorrilla_cm != null ? `pantorrilla ${num(m.pantorrilla_cm)} cm` : "sin pantorrilla"}
                {m.nota ? <span className="text-tinta-suave"> · «{m.nota}»</span> : null}
              </span>
              {m.id && (
                <button
                  type="button"
                  onClick={() => window.confirm("¿Borrar esta medida? Usalo solo si se anotó por error.") && borrar.mutate(m.id!)}
                  className="border-0 bg-transparent p-0 text-[13px] font-semibold text-tinta-tenue underline decoration-dotted cursor-pointer"
                >
                  Borrar
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-[14px] text-tinta-tenue">Todavía no hay medidas.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-[150px_150px_170px_auto] sm:items-end">
        <label className="grid gap-1 text-[14px] font-semibold text-tinta">
          Peso (kg)
          <input inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} className={campo} />
        </label>
        <label className="grid gap-1 text-[14px] font-semibold text-tinta">
          Pantorrilla (cm)
          <input inputMode="decimal" value={pant} onChange={(e) => setPant(e.target.value)} className={campo} />
        </label>
        <label className="grid gap-1 text-[14px] font-semibold text-tinta">
          Fecha
          <input type="date" value={f} max={hoyLocal()} onChange={(e) => setF(e.target.value)} className={campo} />
        </label>
        <Button dense onClick={guardar} disabled={registrar.isPending || (!peso.trim() && !pant.trim())}>
          {registrar.isPending ? "Guardando…" : "Anotar"}
        </Button>
      </div>
    </section>
  );
}

// Línea simple del peso (sin ejes: la lista de arriba tiene los números).
function Tendencia({ medidas }: { medidas: { fecha: string; peso_kg: number | null }[] }) {
  const w = 320;
  const h = 70;
  const vals = medidas.map((m) => Number(m.peso_kg));
  const min = Math.min(...vals) - 1;
  const max = Math.max(...vals) + 1;
  const pts = vals.map((v, i) => [10 + (i * (w - 20)) / Math.max(1, vals.length - 1), h - 8 - ((v - min) / (max - min)) * (h - 16)]);
  return (
    <figure className="m-0 grid gap-1">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[70px] w-full max-w-[420px]" role="img" aria-label={`Peso: de ${num(vals[0])} a ${num(vals[vals.length - 1])} kg en ${vals.length} medidas`}>
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#3f6a70" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.5" fill="#3f6a70" />
        ))}
      </svg>
      <figcaption className="text-[12.5px] text-tinta-tenue">
        Peso de {fecha(medidas[0].fecha)} a {fecha(medidas[medidas.length - 1].fecha)}: {num(vals[0])} → {num(vals[vals.length - 1])} kg
      </figcaption>
    </figure>
  );
}

function SemanaComidas({ ingesta, agua, meta }: { ingesta: { fecha: string; comida: string; porcion: number }[]; agua: { fecha: string; vasos: number }[]; meta: number | null }) {
  const dias = ultimosDias(7);
  const corto = (p?: number) => (p == null ? "—" : (PORCIONES.find((x) => x.valor === p)?.corto ?? `${p} %`));
  const hay = ingesta.some((i) => dias.includes(i.fecha)) || agua.some((a) => dias.includes(a.fecha));
  return (
    <section className={seccion}>
      <h3 className={titulo}>Comidas y agua de la semana</h3>
      {!hay ? (
        <p className="m-0 text-[14px] text-tinta-tenue">La familia todavía no anotó comidas ni agua esta semana.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-[14px]">
            <caption className="sr-only">Cuánto comió y cuántos vasos de agua tomó cada día de la última semana</caption>
            <thead>
              <tr className="text-left text-[12.5px] uppercase tracking-wide text-tinta-tenue">
                <th scope="col" className="py-1.5 pr-3 font-semibold">Día</th>
                {COMIDAS.map((c) => (
                  <th key={c.id} scope="col" className="py-1.5 pr-3 font-semibold">{c.label}</th>
                ))}
                <th scope="col" className="py-1.5 font-semibold">Agua{meta ? ` (meta ${meta})` : ""}</th>
              </tr>
            </thead>
            <tbody>
              {dias.map((d) => {
                const de = (c: string) => ingesta.find((i) => i.fecha === d && i.comida === c)?.porcion;
                const vasos = agua.find((a) => a.fecha === d)?.vasos;
                return (
                  <tr key={d} className="border-t border-borde">
                    <th scope="row" className="py-1.5 pr-3 text-left font-semibold text-tinta">{diaCorto(d)}</th>
                    {COMIDAS.map((c) => {
                      const p = de(c.id);
                      return (
                        <td key={c.id} className={`py-1.5 pr-3 ${p != null && p <= 50 ? "font-semibold text-aviso-texto" : "text-tinta"}`}>
                          {corto(p)}
                        </td>
                      );
                    })}
                    <td className="py-1.5 text-tinta">{vasos ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function RecetasIA({ patientId, onAviso }: { patientId: string; onAviso?: (m: string, e?: boolean) => void }) {
  const { data } = useRecetasIA(patientId);
  const lista = (data ?? []).filter((p) => p.estado !== "error");
  return (
    <section className={seccion}>
      <h3 className={titulo}>Lo que propuso la IA</h3>
      <p className="m-0 text-[14px] text-tinta-suave">Ideas de cocina que pidió la familia con lo que tenían en casa. Revisalas: si algo no conviene, marcá «Corregir» y anotá qué; la familia lo ve la próxima vez que abra sus ideas.</p>
      {!lista.length ? (
        <p className="m-0 text-[14px] text-tinta-tenue">Todavía no pidieron ideas.</p>
      ) : (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {lista.slice(0, 8).map((p) => (
            <PedidoIA key={p.id} p={p} onAviso={onAviso} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PedidoIA({ p, onAviso }: { p: PedidoRecetaIA; onAviso?: (m: string, e?: boolean) => void }) {
  const revisar = useRevisarRecetaIA();
  const [coment, setComent] = useState(p.comentario ?? "");
  const [corregir, setCorregir] = useState(false);
  return (
    <li className="grid gap-2 rounded-2xl border border-borde px-4 py-3">
      <p className="m-0 text-[13px] text-tinta-tenue">
        {fecha(p.created_at)} · con {p.ingredientes.slice(0, 8).join(", ") || "lo que había"}
        {p.estado === "bloqueada" ? " · no se generó (indicación que la IA no cubre)" : ""}
      </p>
      {p.recetas.map((r, i) => (
        <details key={i} className="rounded-xl bg-campo px-3 py-2">
          <summary className="cursor-pointer text-[14.5px] font-semibold text-tinta">{r.titulo}</summary>
          <p className="m-0 mt-1 text-[13.5px] text-tinta-suave">{r.porque}</p>
          <p className="m-0 mt-1 text-[13.5px] text-tinta"><strong>Alistarse:</strong> {r.alistarse.join(" · ")}</p>
          <p className="m-0 mt-1 text-[13.5px] text-tinta"><strong>Manos a la obra:</strong> {r.pasos.join(" · ")}</p>
        </details>
      ))}
      {p.revisada_en ? (
        <p className={`m-0 text-[13.5px] font-semibold ${p.revision === "bien" ? "text-verde-profundo" : "text-aviso-texto"}`}>
          {p.revision === "bien" ? "Revisada: está bien." : `Para corregir: ${p.comentario ?? ""}`}
        </p>
      ) : p.estado === "mostrada" ? (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={revisar.isPending} onClick={() => revisar.mutate({ id: p.id, revision: "bien" }, { onSuccess: () => onAviso?.("Marcada como revisada.") })} className={`${btnChico} border-[1.5px] border-verde-profundo bg-white text-verde-profundo hover:bg-verde-tenue`}>
            Está bien
          </button>
          {!corregir ? (
            <button type="button" onClick={() => setCorregir(true)} className={`${btnChico} border-[1.5px] border-borde bg-white text-tinta hover:border-verde-serenidad`}>
              Corregir
            </button>
          ) : (
            <span className="flex flex-1 flex-wrap items-center gap-2">
              <input value={coment} onChange={(e) => setComent(e.target.value)} placeholder="Qué cambiar y por qué (lo lee la familia)" aria-label="Qué corregir" className={`${campo} min-w-[220px] flex-1`} />
              <button
                type="button"
                disabled={!coment.trim() || revisar.isPending}
                onClick={() => revisar.mutate({ id: p.id, revision: "corregir", comentario: coment }, { onSuccess: () => onAviso?.("Corrección guardada.") })}
                className={`${btnChico} bg-verde-profundo text-white`}
              >
                Guardar
              </button>
            </span>
          )}
        </div>
      ) : null}
    </li>
  );
}

function MenuSemanal({ patientId, primer, onAviso }: { patientId: string; primer: string; onAviso?: (m: string, e?: boolean) => void }) {
  const { data: menus, refetch } = useMenusSemana(patientId);
  const decidir = useDecidirMenu();
  const [pidiendo, setPidiendo] = useState(false);
  const borrador = (menus ?? []).find((m) => m.estado === "borrador");
  const aprobado = (menus ?? []).find((m) => m.estado === "aprobado");

  async function proponer() {
    setPidiendo(true);
    const r = await pedirNutricionIA({ accion: "menu", patientId, semana: lunesDe() });
    setPidiendo(false);
    if (r.estado === "ok") {
      void refetch();
      onAviso?.("Menú propuesto: revisalo y aprobalo antes de que lo vea la familia.");
    } else onAviso?.(r.aviso ?? "No se pudo proponer el menú.", true);
  }

  return (
    <section className={seccion}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h3 className={titulo}>Menú de la semana</h3>
        {!borrador && (
          <Button dense variant="secondary" onClick={proponer} disabled={pidiendo}>
            {pidiendo ? "Preparando…" : "Proponer con IA"}
          </Button>
        )}
      </div>
      <p className="m-0 text-[14px] text-tinta-suave">La IA arma un borrador con las indicaciones y los gustos de {primer}. La familia lo ve solo después de que lo apruebes; podés cambiar cualquier comida antes.</p>
      {borrador && <EditorMenu m={borrador} onDecidir={(estado, contenido, nota) => decidir.mutate({ id: borrador.id, estado, contenido, nota }, { onSuccess: () => onAviso?.(estado === "aprobado" ? "Menú aprobado: ya lo ve la familia." : "Borrador descartado."), onError: (e) => onAviso?.((e as Error).message, true) })} ocupado={decidir.isPending} />}
      {aprobado && !borrador && (
        <p className="m-0 text-[14px] text-tinta">
          Aprobado el menú de la semana del {fecha(aprobado.semana)}
          {aprobado.aprobado_en ? ` (${fecha(aprobado.aprobado_en)})` : ""}.
        </p>
      )}
    </section>
  );
}

function EditorMenu({ m, onDecidir, ocupado }: { m: MenuSemana; onDecidir: (e: "aprobado" | "descartado", c: MenuSemana["contenido"], nota?: string) => void; ocupado: boolean }) {
  const [c, setC] = useState(m.contenido);
  const [nota, setNota] = useState(m.nota ?? "");
  const set = (i: number, k: "desayuno" | "almuerzo" | "cena" | "merienda", v: string) => setC((x) => ({ ...x, dias: x.dias.map((d, j) => (j === i ? { ...d, [k]: v } : d)) }));
  return (
    <div className="grid gap-3">
      <p className="m-0 text-[13.5px] font-semibold text-aviso-texto">Borrador de la semana del {fecha(m.semana)}: todavía no lo ve la familia.</p>
      <div className="grid gap-2">
        {c.dias.map((d, i) => (
          <fieldset key={i} className="m-0 grid gap-2 rounded-2xl border border-borde px-3 py-2.5 sm:grid-cols-[90px_repeat(3,minmax(0,1fr))]">
            <legend className="sr-only">{d.dia}</legend>
            <span className="self-center text-[14px] font-bold text-tinta" aria-hidden>
              {d.dia}
            </span>
            {(["desayuno", "almuerzo", "cena"] as const).map((k) => (
              <label key={k} className="grid gap-0.5 text-[12px] font-semibold uppercase tracking-wide text-tinta-tenue">
                {k}
                <textarea value={d[k]} onChange={(e) => set(i, k, e.target.value)} rows={2} className="rounded-xl border-[1.5px] border-borde-campo bg-white px-2 py-1 font-sans text-[14px] normal-case tracking-normal text-tinta" />
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      {!!c.notas?.length && (
        <ul className="m-0 grid list-disc gap-0.5 pl-5 text-[13.5px] text-tinta-suave">
          {c.notas.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
      <label className="grid gap-1 text-[14px] font-semibold text-tinta">
        Nota para la familia (opcional)
        <input value={nota} onChange={(e) => setNota(e.target.value)} className={campo} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button dense onClick={() => onDecidir("aprobado", c, nota)} disabled={ocupado}>
          Aprobar y mostrar a la familia
        </Button>
        <Button dense variant="secondary" onClick={() => onDecidir("descartado", c)} disabled={ocupado}>
          Descartar
        </Button>
      </div>
    </div>
  );
}
