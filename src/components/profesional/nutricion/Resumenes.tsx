import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../../ui/Button";
import { pedirNutricionIA } from "../../../lib/useNutricion";
import { useCrearResumen, useDecidirResumen, useResumenesNutricion, type ContenidoResumen, type ResumenNutricion } from "../../../lib/useNutricionArea";
import { area as cajaTexto, campo, fecha, rotulo, seccion, titulo, type Aviso } from "./estilos";

// El resumen que lee la familia en Mediciones: la IA (o la nutricionista)
// arma un borrador y solo se muestra lo que ella aprueba.
const PARTES: { k: keyof ContenidoResumen; label: string }[] = [
  { k: "estado", label: "Cómo está hoy" },
  { k: "cambios", label: "Qué cambió" },
  { k: "siguiente", label: "Qué sigue" },
];

export function Resumenes({ patientId, onAviso }: { patientId: string; onAviso?: Aviso }) {
  const qc = useQueryClient();
  const { data } = useResumenesNutricion(patientId);
  const crear = useCrearResumen();
  const [pidiendo, setPidiendo] = useState(false);
  const borrador = data?.find((r) => r.estado === "borrador");
  const aprobados = (data ?? []).filter((r) => r.estado === "aprobado");
  async function proponer() {
    setPidiendo(true);
    const r = await pedirNutricionIA({ accion: "resumen", patientId });
    setPidiendo(false);
    if (r.estado === "ok") {
      await qc.invalidateQueries({ queryKey: ["resumenes-nutricion"] });
      onAviso?.("Borrador listo: revisalo antes de aprobarlo.");
    } else onAviso?.(r.aviso ?? "No se pudo preparar el resumen.", true);
  }
  return (
    <section className={seccion}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 className={titulo}>Resumen para la familia</h3>
        {!borrador && (
          <div className="flex flex-wrap gap-2">
            <Button dense variant="secondary" disabled={crear.isPending || pidiendo} onClick={() => crear.mutate({ patientId }, { onError: (e) => onAviso?.((e as Error).message, true) })}>
              Escribirlo
            </Button>
            <Button dense onClick={() => void proponer()} disabled={pidiendo}>
              {pidiendo ? "Preparando…" : "Proponer con IA"}
            </Button>
          </div>
        )}
      </div>
      <p className="m-0 text-[14px] text-tinta-suave">Cómo está, qué cambió y qué sigue, con las mediciones confirmadas y lo que se anota en casa. Lo ve la familia solo cuando lo aprobás.</p>
      {borrador && <Borrador key={borrador.id} r={borrador} onAviso={onAviso} />}
      {aprobados.length > 0 && (
        <details open={!borrador}>
          <summary className="min-h-9 cursor-pointer text-[15px] font-semibold text-tinta">Lo que ve la familia ({fecha(aprobados[0].aprobado_en ?? aprobados[0].created_at)})</summary>
          <dl className="m-0 mt-2 grid gap-2 rounded-2xl bg-campo px-4 py-3 text-[14.5px] leading-relaxed text-tinta">
            {aprobados[0].contenido.frase?.trim() && (
              <div>
                <dt className="font-bold">Frase corta</dt>
                <dd className="m-0">{aprobados[0].contenido.frase}</dd>
              </div>
            )}
            {PARTES.filter((p) => aprobados[0].contenido[p.k]?.trim()).map((p) => (
              <div key={p.k}>
                <dt className="font-bold">{p.label}</dt>
                <dd className="m-0 whitespace-pre-line">{aprobados[0].contenido[p.k]}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </section>
  );
}

function Borrador({ r, onAviso }: { r: ResumenNutricion; onAviso?: Aviso }) {
  const decidir = useDecidirResumen();
  const [c, setC] = useState<ContenidoResumen>({ frase: r.contenido.frase ?? "", estado: r.contenido.estado ?? "", cambios: r.contenido.cambios ?? "", siguiente: r.contenido.siguiente ?? "" });
  const mandar = (estado: "aprobado" | "descartado") =>
    decidir.mutate({ id: r.id, estado, contenido: c }, { onSuccess: () => onAviso?.(estado === "aprobado" ? "Resumen aprobado: ya lo ve la familia." : "Borrador descartado."), onError: (e) => onAviso?.((e as Error).message, true) });
  return (
    <div className="grid gap-3">
      <p className="m-0 text-[14px] font-semibold text-aviso-texto">{r.con_ia ? "Borrador de la IA" : "Borrador"} del {fecha(r.created_at)}: todavía no lo ve la familia.</p>
      <label className={rotulo}>
        Frase corta: lo primero que lee la familia
        <input value={c.frase} maxLength={80} onChange={(e) => setC({ ...c, frase: e.target.value })} placeholder="Ej.: El músculo se mantiene." className={campo} />
      </label>
      {PARTES.map((p) => (
        <label key={p.k} className={rotulo}>
          {p.label}
          <textarea rows={3} value={c[p.k]} onChange={(e) => setC({ ...c, [p.k]: e.target.value })} className={cajaTexto} />
        </label>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button dense disabled={decidir.isPending || !c.estado.trim()} onClick={() => mandar("aprobado")}>
          Aprobar y mostrar a la familia
        </Button>
        <Button dense variant="secondary" disabled={decidir.isPending} onClick={() => mandar("descartado")}>
          Descartar
        </Button>
      </div>
    </div>
  );
}
