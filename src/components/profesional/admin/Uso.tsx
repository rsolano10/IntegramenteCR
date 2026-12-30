import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { PillToggle } from "../../ui/PillToggle";
import { Indicador, Seccion } from "./Piezas";
import { useCatalogo } from "../../../lib/plantillas";
import { TIPOS, tipoLabel, type ResourceTipo } from "../../../lib/mediaResources";
import { MOTIVOS_BAJA, useMotivosBaja, type MotivoBaja } from "../../../lib/panelEstado";

// Uso (Administración): cómo les va a las familias con las actividades.
//   - Finalización: de las actividades de días que ya pasaron, cuántas se
//     registraron.
//   - Abandono: sesiones que se dejaron a mitad, y en qué pantalla.
//   - Esfuerzo (CES): «¿Qué tan fácil les resultó?», que se pregunta en una
//     de cada cuatro sesiones.
//   - Conformidad (CSAT): la pregunta mensual en Hoy, de 1 a 5.
//   - Adopción: por semana, cuántas personas con semana publicada tuvieron
//     al menos una actividad registrada.
// La usabilidad (SUS) se mide aparte, con un formulario cada tres meses.

interface PorActividad {
  codigo: string;
  titulo: string | null;
  sesiones: number;
  terminadas: number;
  registradas: number;
  abandonos: number;
  pantallas: number;
  salidas: Record<string, number>;
  dificil: number;
  con_facil: number;
}
interface Metricas {
  actividades: number;
  pasadas: number;
  registradas_pasadas: number;
  sesiones: number;
  sesiones_terminadas: number;
  sesiones_registradas: number;
  facil: { si: number; masomenos: number; no: number };
  csat: { respuestas: number; promedio: number | null; satisfechos: number; descartadas: number };
  adopcion: { semana: string; con_semana: number; con_registro: number }[];
  por_actividad: PorActividad[];
}

const pct = (n: number, d: number) => (d > 0 ? `${Math.round((100 * n) / d)}%` : "Sin datos");
const fechaSemana = (iso: string) => new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short", timeZone: "UTC" });

const TIPO_AVISO: Record<string, string> = {
  actividad: "Una actividad, a su hora",
  grupo: "Actividades juntas",
  franja: "Mañana, tarde o noche",
  resumen: "Resumen de la mañana",
  cierre: "Cierre del día",
  comida: "Comida y agua",
  evaluar: "Fin de la semana",
  volver: "Invitación a retomar",
  recordatorio: "Actividades (desde el servidor)",
  semana: "Semana nueva",
  cambio: "Cambio de la semana",
  mensaje: "Mensaje del equipo",
  demo: "Fin de la semana gratis",
  cuenta: "Cuenta aprobada",
  ayuda: "«Necesito ayuda»",
  pago: "Mensualidad por vencer",
};
interface AvisoMedido {
  tipo: string;
  avisos: number;
  tocados: number;
  pospuestos: number;
  con_tareas: number;
  hechas: number;
}

export function Uso() {
  const [dias, setDias] = useState<"30" | "90">("90");
  const { data: m, isLoading, error } = useQuery({
    queryKey: ["metricas-uso", dias],
    queryFn: async () => {
      const { data, error: e } = await supabase.rpc("metricas_uso", { p_dias: Number(dias) });
      if (e) throw e;
      return data as Metricas;
    },
  });

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-base text-tinta-suave">Con pocas familias, miralo como tendencia.</p>
        <PillToggle
          value={dias}
          onChange={setDias}
          options={[
            { value: "30", label: "30 días" },
            { value: "90", label: "90 días" },
          ]}
        />
      </div>

      {isLoading && <p className="m-0 text-[14px] text-tinta-tenue">Cargando…</p>}
      {error && <p className="m-0 text-[14px] text-alerta-texto">No pudimos cargar las métricas.</p>}

      {m && (
        <>
          <Seccion titulo="En números">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Indicador
                valor={pct(m.registradas_pasadas, m.pasadas)}
                etiqueta="Actividades registradas"
                detalle={`${m.registradas_pasadas} de ${m.pasadas} de días que ya pasaron`}
              />
              <Indicador
                valor={pct(m.sesiones - m.sesiones_terminadas, m.sesiones)}
                etiqueta="Abandono"
                detalle={`${m.sesiones - m.sesiones_terminadas} de ${m.sesiones} sesiones quedaron a mitad`}
                tono={m.sesiones > 0 && (m.sesiones - m.sesiones_terminadas) / m.sesiones > 0.3 ? "aviso" : "normal"}
              />
              <Indicador
                valor={pct(m.facil.si, m.facil.si + m.facil.masomenos + m.facil.no)}
                etiqueta="La encontraron fácil"
                detalle={`${m.facil.si + m.facil.masomenos + m.facil.no} respuestas · ${m.facil.no} difícil`}
              />
              <Indicador
                valor={m.csat.promedio !== null ? `${String(m.csat.promedio).replace(".", ",")} / 5` : "Sin datos"}
                etiqueta="Conformidad"
                detalle={m.csat.respuestas ? `${pct(m.csat.satisfechos, m.csat.respuestas)} conformes (4 o 5) · ${m.csat.respuestas} respuestas` : "Se pregunta una vez al mes en Hoy"}
              />
            </div>
          </Seccion>

          <Seccion titulo="Adopción por semana">
            <p className="m-0 -mt-1 text-[13.5px] text-tinta-suave">Registraron al menos una actividad.</p>
            <ul className="list-none m-0 p-0 rounded-2xl border border-borde bg-white divide-y divide-borde-suave overflow-hidden">
              {m.adopcion.slice(-8).map((s) => {
                const p = s.con_semana > 0 ? s.con_registro / s.con_semana : 0;
                return (
                  <li key={s.semana} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 px-4 py-2.5 text-[14px]">
                    <span className="text-tinta-suave">Semana del {fechaSemana(s.semana)}</span>
                    <span className="h-1.5 rounded-full bg-campo overflow-hidden" aria-hidden="true">
                      <span className="block h-full rounded-full bg-verde-serenidad" style={{ width: `${Math.min(100, Math.round(p * 100))}%` }} />
                    </span>
                    <span className="font-semibold text-tinta whitespace-nowrap">
                      {s.con_registro} de {s.con_semana}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Seccion>

          <PorQueSeFueron />

          <ComidaYPeso dias={dias} />

          <PorTipo filas={m.por_actividad} />

          <Seccion titulo="Por actividad">
            {m.por_actividad.length === 0 ? (
              <p className="m-0 text-[14px] text-tinta-tenue">Sin sesiones en este período.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-borde bg-white">
                <table className="w-full border-collapse text-[14px]">
                  <thead>
                    <tr className="text-left text-[12.5px] uppercase tracking-[0.08em] text-tinta-tenue">
                      <th className="px-4 py-2.5 font-semibold">Actividad</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Veces</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Terminaron</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Registradas</th>
                      <th className="px-3 py-2.5 font-semibold">Salen en</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Difícil</th>
                    </tr>
                  </thead>
                  <tbody>
                    {m.por_actividad.map((a) => (
                      <tr key={a.codigo} className="border-t border-borde-suave">
                        <td className="px-4 py-2.5">
                          <span className="block font-semibold text-tinta">{a.titulo ?? a.codigo}</span>
                          <span className="block text-[12.5px] text-tinta-tenue">{a.codigo}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right">{a.sesiones}</td>
                        <td className="px-3 py-2.5 text-right">{pct(a.terminadas, a.sesiones)}</td>
                        <td className="px-3 py-2.5 text-right">{pct(a.registradas, a.sesiones)}</td>
                        <td className="px-3 py-2.5 text-tinta-suave">
                          {Object.keys(a.salidas).length === 0
                            ? "Nadie salió"
                            : Object.entries(a.salidas)
                                .sort((x, y) => Number(x[0]) - Number(y[0]))
                                .map(([v, n]) => `pantalla ${Math.max(1, Number(v))}${a.pantallas ? ` de ${a.pantallas}` : ""} (${n})`)
                                .join(" · ")}
                        </td>
                        <td className="px-4 py-2.5 text-right">{a.con_facil ? `${a.dificil} de ${a.con_facil}` : "Sin datos"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Seccion>

          <Seccion titulo="Avisos del teléfono">
            <AvisosMedidos dias={Number(dias)} />
          </Seccion>
        </>
      )}
    </div>
  );
}

// Por qué dejaron el programa (se anota en el menú de cada familia).
function PorQueSeFueron() {
  const { data } = useMotivosBaja();
  if (!data?.length) return null;
  const cuenta = (Object.keys(MOTIVOS_BAJA) as MotivoBaja[]).map((m) => ({ m, n: data.filter((x) => x.motivo === m).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return (
    <Seccion titulo="Por qué se fueron">
      <ul className="list-none m-0 p-0 rounded-2xl border border-borde bg-white divide-y divide-borde-suave overflow-hidden">
        {cuenta.map(({ m, n }) => (
          <li key={m} className="flex items-center justify-between gap-3 px-4 py-2.5 text-base">
            <span className="text-tinta">{MOTIVOS_BAJA[m]}</span>
            <span className="font-semibold text-tinta">{n}</span>
          </li>
        ))}
      </ul>
    </Seccion>
  );
}

// Las sesiones del período, sumadas por tipo de actividad.
function PorTipo({ filas }: { filas: PorActividad[] }) {
  const { data: catalogo } = useCatalogo();
  const tipoDeCodigo = new Map((catalogo ?? []).filter((r) => r.codigo).map((r) => [r.codigo as string, r.tipo]));
  const suma = new Map<ResourceTipo, { sesiones: number; terminadas: number; registradas: number }>();
  for (const a of filas) {
    const t = tipoDeCodigo.get(a.codigo);
    if (!t) continue;
    const x = suma.get(t) ?? { sesiones: 0, terminadas: 0, registradas: 0 };
    x.sesiones += a.sesiones;
    x.terminadas += a.terminadas;
    x.registradas += a.registradas;
    suma.set(t, x);
  }
  return (
    <Seccion titulo="Por tipo">
      <div className="overflow-x-auto rounded-2xl border border-borde bg-white">
        <table className="w-full border-collapse text-[14px]">
          <thead>
            <tr className="text-left text-[12.5px] uppercase tracking-[0.08em] text-tinta-tenue">
              <th className="px-4 py-2.5 font-semibold">Tipo</th>
              <th className="px-3 py-2.5 font-semibold text-right">Veces</th>
              <th className="px-3 py-2.5 font-semibold text-right">Terminaron</th>
              <th className="px-4 py-2.5 font-semibold text-right">Registradas</th>
            </tr>
          </thead>
          <tbody>
            {TIPOS.map((t) => {
              const x = suma.get(t);
              return (
                <tr key={t} className="border-t border-borde-suave">
                  <td className="px-4 py-2.5 font-semibold text-tinta">{tipoLabel[t]}</td>
                  <td className="px-3 py-2.5 text-right">{x?.sesiones ?? 0}</td>
                  <td className="px-3 py-2.5 text-right">{x ? pct(x.terminadas, x.sesiones) : "Sin datos"}</td>
                  <td className="px-4 py-2.5 text-right">{x ? pct(x.registradas, x.sesiones) : "Sin datos"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Seccion>
  );
}

// Comida y peso: si las familias anotan, si la IA de cocina se usa y si la
// nutricionista va revisando (recetas, menús, recetas por dieta).
interface MetricasNutricion {
  personas_activas: number;
  medidas: { registros: number; personas: number; con_pantorrilla: number };
  ingesta: { registros: number; personas: number; dias: number; con_foto: number };
  agua: { dias: number; personas: number };
  mna: { aplicados: number; riesgo: number; desnutricion: number };
  recetas: { pedidos: number; personas: number; bloqueadas: number; errores: number; revisadas: number; corregir: number };
  menus: { propuestos: number; aprobados: number; descartados: number };
  recetas_dietas: { total: number; revisadas: number };
}

function ComidaYPeso({ dias }: { dias: string }) {
  const { data: n } = useQuery({
    queryKey: ["metricas-nutricion", dias],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("metricas_nutricion", { p_dias: Number(dias) });
      if (error) throw error;
      return data as MetricasNutricion;
    },
  });
  if (!n) return null;
  const sinRevisar = n.recetas.pedidos - n.recetas.bloqueadas - n.recetas.errores - n.recetas.revisadas;
  return (
    <Seccion titulo="Comida y peso">
      <p className="m-0 -mt-1 text-[13.5px] text-tinta-suave">De {n.personas_activas} {n.personas_activas === 1 ? "persona" : "personas"} con semana.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Indicador
          valor={pct(n.medidas.personas, n.personas_activas)}
          etiqueta="Anotaron el peso"
          detalle={`${n.medidas.registros} medidas · ${n.medidas.con_pantorrilla} con pantorrilla`}
        />
        <Indicador valor={pct(n.ingesta.personas, n.personas_activas)} etiqueta="Anotan cuánto comen" detalle={`${n.ingesta.dias} días anotados · ${n.ingesta.con_foto} con foto`} />
        <Indicador valor={pct(n.agua.personas, n.personas_activas)} etiqueta="Anotan el agua" detalle={`${n.agua.dias} días con vasos`} />
        <Indicador
          valor={String(n.mna.aplicados)}
          etiqueta="MNA-SF aplicados"
          detalle={n.mna.aplicados ? `${n.mna.riesgo} en riesgo · ${n.mna.desnutricion} con desnutrición` : "En la ficha, pestaña Nutrición"}
          tono={n.mna.desnutricion > 0 ? "aviso" : "normal"}
        />
        <Indicador
          valor={String(n.recetas.pedidos)}
          etiqueta="«¿Qué hay en la refri?»"
          detalle={n.recetas.pedidos ? `${n.recetas.personas} personas · ${n.recetas.bloqueadas} frenadas por su dieta · ${n.recetas.errores} con error` : "Todavía nadie lo usó"}
        />
        <Indicador
          valor={pct(n.recetas.revisadas, n.recetas.pedidos - n.recetas.bloqueadas - n.recetas.errores)}
          etiqueta="Recetas de IA revisadas"
          detalle={`${n.recetas.corregir} para corregir · ${Math.max(0, sinRevisar)} sin revisar`}
          tono={sinRevisar > 5 ? "aviso" : "normal"}
        />
        <Indicador valor={String(n.menus.aprobados)} etiqueta="Menús aprobados" detalle={`${n.menus.propuestos} propuestos · ${n.menus.descartados} descartados`} />
        <Indicador
          valor={`${n.recetas_dietas.revisadas} de ${n.recetas_dietas.total}`}
          etiqueta="Recetas revisadas por dieta"
          detalle="En Biblioteca, «Recetas por dieta»"
          tono={n.recetas_dietas.revisadas < n.recetas_dietas.total ? "aviso" : "normal"}
        />
      </div>
    </Seccion>
  );
}

// Si los avisos sirven: cuántos sonaron, cuántos se tocaron y, de los que
// nombran actividades, cuántos terminaron con una registrada.
function AvisosMedidos({ dias }: { dias: number }) {
  const { data, isPending, error } = useQuery({
    queryKey: ["metricas-avisos", dias],
    queryFn: async () => {
      const { data: d, error: e } = await supabase.rpc("metricas_avisos", { p_dias: dias });
      if (e) throw e;
      return (d ?? []) as AvisoMedido[];
    },
  });
  if (isPending) return <p className="m-0 text-[14px] text-tinta-tenue">Cargando…</p>;
  if (error) return <p className="m-0 text-[14px] text-alerta-texto">No se pudo cargar.</p>;
  if (!data.length) return <p className="m-0 text-[14px] text-tinta-tenue">Sin avisos en este período.</p>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Avisos del teléfono, por tipo">
      <table className="w-full border-collapse text-[14px] text-tinta">
        <thead>
          <tr className="text-left text-tinta-suave">
            {["Aviso", "Sonaron", "Tocados", "Hecha en 3 horas"].map((t) => (
              <th key={t} scope="col" className="py-2 pr-4 font-semibold border-b border-borde">
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((x) => (
            <tr key={x.tipo}>
              <th scope="row" className="py-2 pr-4 text-left font-normal border-b border-borde-suave">{TIPO_AVISO[x.tipo] ?? "Otro"}</th>
              <td className="py-2 pr-4 border-b border-borde-suave">{x.avisos}</td>
              <td className="py-2 pr-4 border-b border-borde-suave">
                {x.tocados}
                {x.pospuestos > 0 ? ` (y ${x.pospuestos} para más tarde)` : ""}
              </td>
              <td className="py-2 pr-4 border-b border-borde-suave">{x.con_tareas > 0 ? `${x.hechas} de ${x.con_tareas}` : "No aplica"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
