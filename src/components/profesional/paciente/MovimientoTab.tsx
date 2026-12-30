import { useEffect, useState } from "react";
import { enlaceGrabacion, GRUPOS_EVITAR, gruposDe, reintentarPendientes, sesionesPendientes, useAdherenciaMovimiento, useBaselineMovimiento, usePuedeDirigirMovimiento, useSesionesMovimiento, type SesionMovimiento } from "../../../lib/movimiento/sesiones";
import type { Adherencia } from "../../../lib/movimiento/adherencia";
import { SesionConsultorio } from "../../actividades/movimiento/SesionConsultorio";
import { ResumenSimon } from "../../actividades/movimiento/ResumenSimon";
import { Button } from "../../ui/Button";

// Pestaña «Movimiento» de la ficha (y panel de una tarea sesion_movimiento):
// iniciar una sesión de Simón dice en el consultorio, la última calibración
// de rodillas y las sesiones guardadas con su resumen. Solo para quien puede
// dirigir sesiones de movimiento con esta persona.

const APTA: Record<string, string> = { si: "Apta para casa", todavia_no: "Todavía no para casa", no: "No para casa" };
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export function MovimientoTab({ patientId, patientNombre, tareaId }: { patientId: string; patientNombre?: string; tareaId?: string | null }) {
  const { data: puede, isLoading } = usePuedeDirigirMovimiento(patientId);
  const { data: sesiones, refetch } = useSesionesMovimiento(patientId);
  const { data: baseline } = useBaselineMovimiento(patientId);
  const { data: enCasa } = useAdherenciaMovimiento(patientId);
  const [abierta, setAbierta] = useState(false);
  const [vista, setVista] = useState<string | null>(null);
  const [pendientes, setPendientes] = useState(() => sesionesPendientes().filter((s) => s.patient_id === patientId).length);

  // Al abrir la pestaña (y al volver la red), se reintenta lo que quedó sin guardar.
  useEffect(() => {
    const reintentar = () =>
      reintentarPendientes().then((n) => {
        setPendientes(sesionesPendientes().filter((s) => s.patient_id === patientId).length);
        if (n) void refetch();
      });
    void reintentar();
    window.addEventListener("online", reintentar);
    return () => window.removeEventListener("online", reintentar);
  }, [patientId, refetch]);

  if (isLoading) return <p className="m-0 text-[15px] text-tinta-tenue">Cargando…</p>;
  if (!puede)
    return (
      <div className="grid gap-5">
        {enCasa && <EnCasa a={enCasa} />}
        <p className="m-0 text-[15px] text-tinta-suave">Las sesiones con cámara las dirige la clínica o gerontogimnasia, con una tarea.</p>
      </div>
    );

  const k = baseline?.valores.kneeLift;
  return (
    <div className="grid gap-5">
      {pendientes > 0 && (
        <p role="status" className="m-0 rounded-fila bg-aviso px-4 py-3 text-base text-aviso-texto">
          {pendientes === 1 ? "1 sesión sin guardar" : `${pendientes} sesiones sin guardar`}: se guardan al volver la conexión.
        </p>
      )}
      {enCasa && <EnCasa a={enCasa} />}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-borde bg-white p-5">
        <div className="grid gap-1">
          <h3 className="m-0 font-serif text-[22px] font-normal text-tinta">Juegos de movimiento con cámara</h3>
          {!baseline && <p className="m-0 text-base text-tinta-suave">La primera sesión empieza con la calibración.</p>}
          {!!baseline?.valores.evitar?.length && (
            <p className="m-0 text-[14px] text-tinta-suave">
              Evitar:{" "}
              {gruposDe(baseline.valores.evitar)
                .map((id) => GRUPOS_EVITAR.find((g) => g.id === id)?.etiqueta.toLowerCase())
                .filter(Boolean)
                .join("; ") || `${baseline.valores.evitar.length} movimientos`}
              .
            </p>
          )}
          {baseline && (
            <details>
              <summary className="min-h-11 py-2 cursor-pointer text-base font-semibold text-verde-profundo">Calibración</summary>
              <p className="m-0 text-base text-tinta-suave">
                {`Rodillas: derecha ${k?.right ?? "-"}, izquierda ${k?.left ?? "-"} anchos de hombro (v${baseline.version}, ${new Date(baseline.created_at).toLocaleDateString("es-CR")}${baseline.ajustado_a_mano ? ", a mano" : ""}).`}
              </p>
            </details>
          )}
        </div>
        <Button onClick={() => setAbierta(true)}>Iniciar sesión</Button>
      </section>

      <section className="grid gap-2">
        <h3 className="m-0 text-lectura font-bold text-tinta">En el consultorio</h3>
        {!!sesiones && sesiones.length >= 2 && <Evolucion sesiones={sesiones} />}
        {!sesiones?.length ? (
          <p className="m-0 text-[15px] text-tinta-suave">Sin sesiones todavía.</p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {sesiones.map((s: SesionMovimiento) => {
              const aciertos = s.rondas.filter((r) => ["ok", "fixed", "avoided"].includes(r.outcome)).length;
              const abiertaFila = vista === s.id;
              return (
                <li key={s.id} className="rounded-[18px] border border-borde bg-white">
                  <button type="button" onClick={() => setVista(abiertaFila ? null : s.id)} aria-expanded={abiertaFila} className="flex w-full flex-wrap items-center justify-between gap-2 border-0 bg-transparent px-4 py-3 text-left cursor-pointer">
                    <span className="grid">
                      <span className="text-[16px] font-semibold text-tinta">
                        {fecha(s.inicio)}
                        {s.actividad === "yiguirro" ? " · El yigüirro canta" : s.actividad === "semaforo" ? " · Colores del semáforo" : ""}
                      </span>
                      <span className="text-[14px] text-tinta-suave">
                        Nivel {s.ajustes?.nivel ?? "-"}
                        {s.nivel_final && s.nivel_final !== s.ajustes?.nivel ? ` → ${s.nivel_final}` : ""} · {aciertos} de {s.rondas.length} rondas bien
                        {typeof s.puntos === "number" ? ` · ${s.puntos} puntos` : ""}
                      </span>
                    </span>
                    {s.apta_para_casa && <span className="rounded-full bg-[#e7f0f0] px-3 py-1 text-[13px] font-semibold text-verde-profundo">{APTA[s.apta_para_casa]}</span>}
                  </button>
                  {abiertaFila && (
                    <div className="border-t border-borde-suave px-4 py-4">
                      {s.nota && <p className="m-0 mb-4 rounded-xl bg-campo px-3 py-2 text-[15px]">{s.nota}</p>}
                      <DescargarPuntos ruta={(s.telemetria as { grabacion?: string })?.grabacion} />
                      <ResumenSimon rondas={s.rondas} seguimiento={{ valido: s.seguimiento_valido === null ? null : Number(s.seguimiento_valido), pausas: Number((s.telemetria as { pausasSeguimiento?: number })?.pausasSeguimiento ?? 0) }} puntos={s.puntos} detalleAbierto />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {abierta && (
        <SesionConsultorio
          patientId={patientId}
          patientNombre={patientNombre}
          tareaId={tareaId}
          onCerrar={() => {
            setAbierta(false);
            void refetch();
            setPendientes(sesionesPendientes().filter((s) => s.patient_id === patientId).length);
          }}
        />
      )}
    </div>
  );
}

// Cuánto se juega en casa (lo que registra la familia, nunca la cámara) y un
// aviso si dejó de jugar.
function EnCasa({ a }: { a: Adherencia }) {
  const partes = [a.hechas && `${a.hechas} ${a.hechas === 1 ? "hecho" : "hechos"}`, a.enParte && `${a.enParte} en parte`, a.hoyNo && `${a.hoyNo} «hoy no»`, a.sinRegistro && `${a.sinRegistro} sin registrar`].filter(Boolean);
  return (
    <section className="grid gap-2">
      <h3 className="m-0 text-lectura font-bold text-tinta">En casa, últimas 4 semanas</h3>
      <div className="grid gap-2 rounded-[18px] border border-borde bg-white px-4 py-3">
        {a.alertaDias !== null && (
          <p className="m-0 rounded-xl bg-aviso px-3 py-2 text-base font-semibold text-aviso-texto" role="status">
            {a.ultimaVez ? `Hace ${a.alertaDias} días que no juega.` : "Tiene juegos asignados y todavía no jugó."}
          </p>
        )}
        {a.asignadas === 0 ? (
          <p className="m-0 text-[15px] text-tinta-suave">Sin juegos de movimiento asignados.</p>
        ) : (
          <p className="m-0 text-[15px] text-tinta">
            {a.asignadas === 1 ? "1 juego asignado" : `${a.asignadas} juegos asignados`}
            {partes.length ? `: ${partes.join(", ")}.` : "."}
          </p>
        )}
        {a.ultimaVez && <p className="m-0 text-base text-tinta-suave">Última vez: {new Date(a.ultimaVez).toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" })}.</p>}
      </div>
    </section>
  );
}

// Cómo le fue en las últimas sesiones del consultorio, de la más vieja a la más nueva.
function Evolucion({ sesiones }: { sesiones: SesionMovimiento[] }) {
  const ultimas = [...sesiones].sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(-5);
  return (
    <p className="m-0 text-[14px] text-tinta-suave">
      Rondas bien en las últimas {ultimas.length}:{" "}
      <span className="font-semibold text-tinta tabular-nums">
        {ultimas.map((s) => `${s.rondas.filter((r) => ["ok", "fixed", "avoided"].includes(r.outcome)).length} de ${s.rondas.length}`).join(" → ")}
      </span>
      .
    </p>
  );
}

// Los puntos del cuerpo de la sesión (si se grabaron), para el script de
// repetición (scripts/movimiento/repetir.ts). Enlace firmado de 10 minutos.
function DescargarPuntos({ ruta }: { ruta?: string }) {
  const [estado, setEstado] = useState<"" | "buscando" | "error">("");
  if (!ruta) return null;
  return (
    <p className="m-0 mb-4 text-[14px] text-tinta-suave">
      Puntos del cuerpo guardados, sin video.{" "}
      <button
        type="button"
        disabled={estado === "buscando"}
        onClick={async () => {
          setEstado("buscando");
          const url = await enlaceGrabacion(ruta);
          if (!url) return setEstado("error");
          setEstado("");
          window.location.assign(url);
        }}
        className="border-0 bg-transparent p-0 text-[14px] font-semibold text-verde-profundo underline cursor-pointer"
      >
        {estado === "buscando" ? "Preparando…" : "Descargar puntos"}
      </button>
      {estado === "error" && " No pudimos preparar la descarga."}
    </p>
  );
}
