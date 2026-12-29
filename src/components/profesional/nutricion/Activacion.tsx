import { useEffect, useState } from "react";
import { Button } from "../../ui/Button";
import { hoyLocal } from "../../../lib/useNutricion";
import { useActivarNutricion, useAgregarNota, useGuardarArea, useNotasNutricion, type AreaNutricion } from "../../../lib/useNutricionArea";
import type { MetaPeso } from "../../../lib/composicion";
import { area as cajaTexto, campo, fecha, rotulo, seccion, titulo, type Aviso } from "./estilos";

// El área de Nutrición de esta persona: se activa acá (el cobro se maneja
// fuera de la app) y se cargan las indicaciones que ve la familia, la meta y
// la próxima consulta. Las notas internas son solo del equipo.
export function Activacion({ patientId, primer, area, onAviso }: { patientId: string; primer: string; area: AreaNutricion | null; onAviso?: Aviso }) {
  const activar = useActivarNutricion();
  const activa = !!area?.activa;
  const cambiar = (v: boolean) => {
    if (!v && !window.confirm(`¿Desactivar Nutrición para ${primer}? La familia deja de ver el menú y las mediciones. No se borra nada.`)) return;
    activar.mutate(
      { patientId, activa: v },
      { onSuccess: () => onAviso?.(v ? "Nutrición activada: ya aparece en Herramientas, en el menú de la cuenta." : "Nutrición desactivada."), onError: (e) => onAviso?.((e as Error).message, true) },
    );
  };
  return (
    <section className={`${seccion} ${activa ? "" : "bg-aviso"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className={titulo}>{activa ? "Área de Nutrición activa" : "Área de Nutrición sin activar"}</h3>
          <p className="m-0 mt-0.5 text-[14px] text-tinta-suave">
            {activa ? `Desde el ${area?.activada_en ? fecha(area.activada_en) : "inicio"}. La familia y ${primer} la abren desde Herramientas.` : `Al activarla, la familia y ${primer} ven Mi menú, Mediciones y Ayuda, y acá se habilitan los informes, el resumen y el menú.`}
          </p>
        </div>
        <Button dense variant={activa ? "secondary" : "primary"} onClick={() => cambiar(!activa)} disabled={activar.isPending}>
          {activar.isPending ? "Guardando…" : activa ? "Desactivar" : "Activar Nutrición"}
        </Button>
      </div>
      {activa && area && <Datos key={patientId} patientId={patientId} area={area} onAviso={onAviso} />}
      {activa && <Notas patientId={patientId} onAviso={onAviso} />}
    </section>
  );
}

function Datos({ patientId, area, onAviso }: { patientId: string; area: AreaNutricion; onAviso?: Aviso }) {
  const guardar = useGuardarArea();
  const deArea = (a: AreaNutricion) => ({ indicaciones: a.indicaciones ?? "", metaPeso: a.meta_peso, metas: a.metas.join("\n"), proxima: a.proxima_consulta ?? "", hora: a.proxima_hora?.slice(0, 5) ?? "" });
  const [v, setV] = useState(() => deArea(area));
  const cambio = JSON.stringify(v) !== JSON.stringify(deArea(area));
  const [guardado, setGuardado] = useState(JSON.stringify(deArea(area)));
  // Si otra persona del equipo lo cambió y acá no hay nada sin guardar, se actualiza.
  useEffect(() => {
    const nuevo = JSON.stringify(deArea(area));
    if (nuevo !== guardado && JSON.stringify(v) === guardado) setV(deArea(area));
    if (nuevo !== guardado) setGuardado(nuevo);
  }, [area, guardado, v]);
  return (
    <div className="grid gap-3 border-t border-borde pt-4">
      <label className={rotulo}>
        Indicaciones de alimentación (las ve la familia)
        <textarea rows={3} value={v.indicaciones} onChange={(e) => setV({ ...v, indicaciones: e.target.value })} placeholder="Ej.: comer sentada, sin apuro; sumar aceite de oliva al almuerzo." className={cajaTexto} />
      </label>
      <label className={rotulo}>
        Metas, una por línea (las ve la familia)
        <textarea rows={2} value={v.metas} onChange={(e) => setV({ ...v, metas: e.target.value })} placeholder="Ej.: mantener el músculo" className={cajaTexto} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={rotulo}>
          Meta de peso
          <select value={v.metaPeso ?? ""} onChange={(e) => setV({ ...v, metaPeso: (e.target.value || null) as MetaPeso | null })} className={campo}>
            <option value="">Sin definir (la app no opina del peso)</option>
            <option value="bajar">Bajar</option>
            <option value="mantener">Mantener</option>
            <option value="subir">Subir</option>
          </select>
        </label>
        <label className={rotulo}>
          Próxima consulta
          <input type="date" min={hoyLocal()} value={v.proxima} onChange={(e) => setV({ ...v, proxima: e.target.value })} className={campo} />
        </label>
        <label className={`${rotulo} sm:col-start-2`}>
          Hora de la consulta
          <input type="time" value={v.proxima ? v.hora : ""} disabled={!v.proxima} onChange={(e) => setV({ ...v, hora: e.target.value })} className={campo} />
          <span className="text-[13px] font-normal text-tinta-suave">La familia recibe un aviso tres días antes y el mismo día.</span>
        </label>
      </div>
      <Button
        dense
        className="justify-self-start"
        disabled={!cambio || guardar.isPending}
        onClick={() =>
          guardar.mutate(
            { patientId, indicaciones: v.indicaciones.trim(), metaPeso: v.metaPeso, metas: v.metas.split("\n").map((x) => x.trim()).filter(Boolean), proxima: v.proxima || null, hora: v.hora || null },
            { onSuccess: () => onAviso?.("Guardado: ya lo ve la familia."), onError: (e) => onAviso?.((e as Error).message, true) },
          )
        }
      >
        {guardar.isPending ? "Guardando…" : "Guardar"}
      </Button>
    </div>
  );
}

function Notas({ patientId, onAviso }: { patientId: string; onAviso?: Aviso }) {
  const { data } = useNotasNutricion(patientId);
  const agregar = useAgregarNota();
  const [t, setT] = useState("");
  return (
    <details className="border-t border-borde pt-3">
      <summary className="min-h-9 cursor-pointer text-[15px] font-semibold text-tinta">Notas internas{data?.length ? ` (${data.length})` : ""} · solo el equipo</summary>
      <div className="mt-2 grid gap-3">
        <label className={rotulo}>
          Nota nueva
          <textarea rows={2} value={t} onChange={(e) => setT(e.target.value)} className={cajaTexto} />
        </label>
        <Button dense variant="secondary" className="justify-self-start" disabled={!t.trim() || agregar.isPending} onClick={() => agregar.mutate({ patientId, texto: t }, { onSuccess: () => setT(""), onError: (e) => onAviso?.((e as Error).message, true) })}>
          Agregar
        </Button>
        {(data ?? []).map((n) => (
          <p key={n.id} className="m-0 whitespace-pre-line rounded-xl bg-campo px-3 py-2 text-[14.5px] text-tinta">
            <span className="block text-[13px] text-tinta-tenue">
              {fecha(n.created_at)}
              {n.autor?.nombre ? ` · ${n.autor.nombre}` : ""}
            </span>
            {n.texto}
          </p>
        ))}
      </div>
    </details>
  );
}
