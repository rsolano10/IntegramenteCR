import { useEffect, useRef, useState } from "react";
import { MedidorRodilla, PASOS_CALIBRACION, resultadoRodillas } from "../../../lib/movimiento/calibracion";
import { confiable, type PoseFrame, type Side } from "../../../lib/movimiento/pose/tipos";
import type { KneeLift } from "../../../lib/movimiento/simon/detector";
import { leerEnVoz } from "../../../lib/voz";

// Calibración de rodillas (port de la parte KneeLift de CalibrationWizard).
// Reposo sentado; después, cada rodilla lo más alto que sea cómodo. Las
// consignas se leen con la voz del dispositivo (no hay audios de Clara para
// la calibración).
//   - Consultorio: dos intentos por lado; el profesional puede saltarla,
//     repetirla o ajustar el valor a mano.
//   - Casa (una vez por dispositivo, si la clínica no calibró): un intento
//     por lado, sin números, y se usa sola al terminar.

type Etapa = { tipo: "reposo" } | { tipo: "cuenta"; lado: Side; intento: number } | { tipo: "registro"; lado: Side; intento: number } | { tipo: "resultado" };

const ladoTexto = (s: Side) => (s === "right" ? "derecha" : "izquierda");

export function CalibrarRodillas({
  poseRef,
  anterior,
  onGuardar,
  onSaltar,
  variante = "consultorio",
}: {
  variante?: "consultorio" | "casa";
  poseRef: React.RefObject<PoseFrame | null>;
  anterior?: KneeLift | null;
  onGuardar: (k: KneeLift, anchoHombros: number | null, aMano: boolean) => Promise<void> | void;
  onSaltar: () => void;
}) {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "reposo" });
  const [restante, setRestante] = useState<number>(PASOS_CALIBRACION.reposoSeg);
  const [actual, setActual] = useState(0);
  const [valores, setValores] = useState<{ right: string; left: string }>({ right: "", left: "" });
  const [aMano, setAMano] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const medidores = useRef<Record<Side, MedidorRodilla>>({ right: new MedidorRodilla("right"), left: new MedidorRodilla("left") });
  const intentos = useRef<Record<Side, number[]>>({ right: [], left: [] });
  const ancho = useRef<number | null>(null);
  const casa = variante === "casa";
  const intentosPorLado = casa ? 1 : PASOS_CALIBRACION.intentos;
  // Lo que usa el reloj de etapas sin reiniciarlo.
  const fijos = useRef({ casa, intentosPorLado, onGuardar });
  fijos.current = { casa, intentosPorLado, onGuardar };

  function decir(texto: string) {
    leerEnVoz(texto, () => {}, { soloDispositivo: true });
  }

  // Avanza por las etapas con un reloj; mide en cada cuadro.
  useEffect(() => {
    if (etapa.tipo === "resultado") return;
    const dur = etapa.tipo === "reposo" ? PASOS_CALIBRACION.reposoSeg : etapa.tipo === "cuenta" ? PASOS_CALIBRACION.cuentaSeg : PASOS_CALIBRACION.registroSeg;
    if (etapa.tipo === "reposo") decir("Sentate con la espalda derecha y los pies apoyados, y no te muevas un momento.");
    if (etapa.tipo === "cuenta" && etapa.intento === 1) decir(`Levantá la rodilla ${ladoTexto(etapa.lado)} lo más alto que puedas, con calma.`);
    if (etapa.tipo === "cuenta") medidores.current[etapa.lado].fijarNeutral();
    const inicio = performance.now();
    let id = 0;
    const paso = () => {
      const t = (performance.now() - inicio) / 1000;
      const p = poseRef.current ? confiable(poseRef.current) : null;
      if (p) {
        if (etapa.tipo === "reposo" || etapa.tipo === "cuenta") {
          medidores.current.right.muestraReposo(p);
          medidores.current.left.muestraReposo(p);
        } else if (etapa.tipo === "registro") {
          const m = medidores.current[etapa.lado];
          m.muestra(p);
          setActual(m.actual);
        }
      }
      setRestante(Math.max(0, Math.ceil(dur - t)));
      if (t >= dur) {
        if (etapa.tipo === "reposo") setEtapa({ tipo: "cuenta", lado: "right", intento: 1 });
        else if (etapa.tipo === "cuenta") setEtapa({ tipo: "registro", lado: etapa.lado, intento: etapa.intento });
        else {
          intentos.current[etapa.lado].push(medidores.current[etapa.lado].mejor);
          ancho.current = medidores.current.right.anchoHombros ?? medidores.current.left.anchoHombros;
          if (etapa.intento < fijos.current.intentosPorLado) setEtapa({ tipo: "cuenta", lado: etapa.lado, intento: etapa.intento + 1 });
          else if (etapa.lado === "right") setEtapa({ tipo: "cuenta", lado: "left", intento: 1 });
          else {
            const k = resultadoRodillas(intentos.current);
            setValores({ right: k.right?.toFixed(2) ?? "", left: k.left?.toFixed(2) ?? "" });
            setEtapa({ tipo: "resultado" });
            decir("Listo. Gracias.");
            // En casa se usa sola, sin mostrar números.
            if (fijos.current.casa) void fijos.current.onGuardar(k, ancho.current, false);
          }
        }
        return;
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [etapa, poseRef]);

  function repetir() {
    medidores.current = { right: new MedidorRodilla("right"), left: new MedidorRodilla("left") };
    intentos.current = { right: [], left: [] };
    setAMano(false);
    setEtapa({ tipo: "reposo" });
  }

  async function guardar() {
    const num = (v: string) => {
      const n = Number(v.replace(",", "."));
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    setGuardando(true);
    setError("");
    try {
      await onGuardar({ right: num(valores.right), left: num(valores.left) }, ancho.current, aMano);
    } catch (e) {
      setError((e as Error).message || "No pudimos guardar la calibración.");
      setGuardando(false);
    }
  }

  const titulo =
    etapa.tipo === "reposo"
      ? "Espalda derecha, sin moverte un momento"
      : etapa.tipo === "cuenta"
        ? casa
          ? `Ahora la rodilla ${ladoTexto(etapa.lado)}: preparate`
          : `Rodilla ${ladoTexto(etapa.lado)}: preparate (${etapa.intento} de ${PASOS_CALIBRACION.intentos})`
        : etapa.tipo === "registro"
          ? `Levantá la rodilla ${ladoTexto(etapa.lado)} lo más alto que puedas`
          : casa
            ? "¡Listo!"
            : "Calibración de rodillas";

  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-center p-4 pb-[max(16px,env(safe-area-inset-bottom))] bajo:inset-x-auto bajo:top-0 bajo:right-0 bajo:w-[38%] bajo:items-center bajo:overflow-auto bajo:pr-[max(16px,env(safe-area-inset-right))]">
      <div className="grid w-full max-w-2xl gap-3 rounded-[24px] bg-fondo-papel/95 p-5 text-tinta shadow-elevada bajo:gap-2 bajo:p-4">
        <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.16em] text-tinta-tenue">{casa ? "Probemos las rodillas" : "Calibración de rodillas"}</p>
        <p className="m-0 text-[26px] font-bold leading-tight bajo:text-[20px]" aria-live="polite">{titulo}</p>
        {etapa.tipo !== "resultado" && (
          <div className="flex items-center gap-4 text-[17px]">
            <span className="text-[34px] font-extrabold tabular-nums text-verde-profundo bajo:text-[28px]">{restante}</span>
            {etapa.tipo === "registro" && !casa && <span className="tabular-nums">Elevación: {actual.toFixed(2).replace(".", ",")} anchos de hombro</span>}
            {etapa.tipo === "registro" && casa && <span className="text-[17px] text-tinta-suave">Hasta donde sea cómodo, sin forzar.</span>}
          </div>
        )}
        {etapa.tipo === "resultado" && !casa && (
          <div className="grid gap-3">
            <p className="m-0 text-[15px] text-tinta-suave">Máximo cómodo de cada rodilla, en anchos de hombro. El juego pide el 55 % (mínimo 0,08).{anterior ? ` Anterior: derecha ${anterior.right ?? "-"}, izquierda ${anterior.left ?? "-"}.` : ""}</p>
            <div className="grid grid-cols-2 gap-3">
              {(["right", "left"] as Side[]).map((s) => (
                <label key={s} className="grid gap-1 text-[15px] font-semibold">
                  Rodilla {ladoTexto(s)}
                  <input
                    inputMode="decimal"
                    value={valores[s]}
                    onChange={(ev) => {
                      setAMano(true);
                      setValores((v) => ({ ...v, [s]: ev.target.value }));
                    }}
                    className="min-h-12 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 text-[18px] tabular-nums"
                  />
                </label>
              ))}
            </div>
            {error && <p className="m-0 text-[15px] text-alerta-texto">{error}</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onSaltar} className="min-h-12 rounded-full border-[1.5px] border-borde bg-white px-5 text-[16px] font-semibold cursor-pointer">
            Saltar
          </button>
          {etapa.tipo === "resultado" && !casa && (
            <>
              <button type="button" onClick={repetir} className="min-h-12 rounded-full border-[1.5px] border-borde bg-white px-5 text-[16px] font-semibold cursor-pointer">
                Repetir
              </button>
              <button type="button" disabled={guardando} onClick={() => void guardar()} className="min-h-12 flex-1 rounded-full border-0 bg-verde-profundo px-5 text-[17px] font-bold text-white cursor-pointer disabled:opacity-60">
                {guardando ? "Guardando…" : "Usar esta calibración"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
