import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../../lib/supabase";
import { INSTRUMENTOS, formatoPuntaje, type InstrumentoId } from "../../../../lib/instrumentos";
import { cambiosEnPalabras, type CambioGuardado } from "../../../../lib/cambiosCuestionario";
import { textoValor } from "../../../../lib/revisiones";
import { Pliegue } from "./Pliegue";

// Todo lo que pasó con la persona, en orden: semanas, valoraciones, avisos,
// peso, notas, cambios de perfil y objetivos (RPC linea_tiempo).
interface Hecho {
  fecha: string;
  tipo: "valoracion" | "alerta" | "peso" | "nota" | "semana" | "perfil" | "cuestionario" | "objetivo" | "ingreso";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dato: any;
}

const TIPOS: Record<Hecho["tipo"], string> = {
  semana: "Semanas",
  valoracion: "Valoraciones",
  alerta: "Avisos",
  nota: "Notas",
  peso: "Peso",
  perfil: "Perfil",
  cuestionario: "Cuestionario",
  objetivo: "Objetivos",
  ingreso: "Ingreso",
};
const ALERTA: Record<string, string> = { ideacion: "Posible riesgo de autolesión", maltrato: "Sospecha de maltrato o abandono", caida: "Caída", cambio: "Cambio repentino de salud", extravio: "Riesgo de extravío" };
const EJES = { cognitivo: "Cognitivo", fisico: "Físico", funcional: "Funcional", nutricional: "Nutricional" } as const;

function enPalabras({ tipo, dato: d }: Hecho): { titulo: string; detalle?: string } | null {
  switch (tipo) {
    case "semana":
      return { titulo: `Semana: ${d.hechas} de ${d.total} hechas`, detalle: d.preocupacion ? `Les preocupó: «${d.preocupacion}»` : undefined };
    case "valoracion": {
      const i = INSTRUMENTOS[d.instrumento as InstrumentoId];
      return { titulo: `${i?.corto ?? d.instrumento}: ${formatoPuntaje(d.instrumento as InstrumentoId, Number(d.puntaje))}`, detalle: d.resultado ?? undefined };
    }
    case "alerta":
      return { titulo: ALERTA[d.tipo] ?? "Aviso de riesgo", detalle: d.atendida ? "Atendido" : "Sin atender" };
    case "peso":
      return { titulo: [d.peso != null && `${String(d.peso).replace(".", ",")} kg`, d.pantorrilla != null && `pantorrilla ${String(d.pantorrilla).replace(".", ",")} cm`].filter(Boolean).join(" · ") };
    case "nota":
      return { titulo: d.autor ? `Nota de ${String(d.autor).split(" ")[0]}` : "Nota del equipo", detalle: d.texto };
    case "perfil": {
      const ejes = (Object.keys(EJES) as (keyof typeof EJES)[]).filter((e) => d.antes?.[e] !== d.despues?.[e]);
      if (!ejes.length) return null;
      return { titulo: "Cambió el perfil", detalle: ejes.map((e) => `${EJES[e]}: ${d.antes?.[e] ? textoValor(e, d.antes[e]) : "sin dato"} → ${d.despues?.[e] ? textoValor(e, d.despues[e]) : "sin dato"}`).join(". ") };
    }
    case "cuestionario": {
      const cs = cambiosEnPalabras((d.cambios ?? []) as CambioGuardado[]);
      if (!cs.length) return null;
      return { titulo: cs.length === 1 ? "Cambió una respuesta" : `Cambiaron ${cs.length} respuestas`, detalle: cs.slice(0, 3).map((c) => `${c.pregunta} ${c.antes} → ${c.despues}`).join(". ") };
    }
    case "objetivo":
      return { titulo: d.momento === "inicio" ? "Objetivo nuevo" : d.momento === "logrado" ? "Objetivo logrado" : "Objetivo dejado", detalle: d.texto };
    case "ingreso":
      return { titulo: "Entró al programa" };
  }
}

export function LineaTiempo({ patientId }: { patientId: string }) {
  return (
    <Pliegue titulo="Línea de tiempo" resumen="Todo lo que pasó, en orden">
      <Lista patientId={patientId} />
    </Pliegue>
  );
}

const POR_VEZ = 15;
function Lista({ patientId }: { patientId: string }) {
  const [tipo, setTipo] = useState<Hecho["tipo"] | "">("");
  const [cuantos, setCuantos] = useState(POR_VEZ);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["linea-tiempo", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("linea_tiempo", { p_patient: patientId });
      if (error) throw error;
      return (data ?? []) as Hecho[];
    },
  });
  if (isLoading) return <p className="m-0 text-base text-tinta-suave">Cargando…</p>;
  if (isError) return <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo cargar.</p>;
  const todos = (data ?? []).flatMap((h) => {
    const t = enPalabras(h);
    return t ? [{ ...h, ...t }] : [];
  });
  const presentes = (Object.keys(TIPOS) as Hecho["tipo"][]).filter((t) => todos.some((h) => h.tipo === t));
  const vistos = todos.filter((h) => !tipo || h.tipo === tipo);
  if (!todos.length) return <p className="m-0 text-base text-tinta-suave">Sin nada todavía.</p>;
  return (
    <div>
      {presentes.length > 1 && (
        <label className="mb-3 inline-flex items-center gap-2.5 text-base font-semibold text-tinta">
          Ver
          <select
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value as Hecho["tipo"] | "");
              setCuantos(POR_VEZ);
            }}
            className="min-h-11 rounded-campo border border-borde-control bg-white px-3 font-sans text-base font-normal text-tinta"
          >
            <option value="">Todo</option>
            {presentes.map((t) => (
              <option key={t} value={t}>
                {TIPOS[t]}
              </option>
            ))}
          </select>
        </label>
      )}
      <ol className="m-0 list-none p-0">
        {vistos.slice(0, cuantos).map((h, i) => (
          <li key={`${h.fecha}-${h.tipo}-${i}`} className="grid gap-x-4 border-t border-borde-suave py-2.5 sm:grid-cols-[110px_minmax(0,1fr)]">
            <time dateTime={h.fecha} className="text-nota text-tinta-suave sm:pt-0.5">
              {new Date(h.fecha).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "2-digit" })}
            </time>
            <div className="min-w-0">
              <p className="m-0 text-base font-semibold text-tinta">{h.titulo}</p>
              {h.detalle && <p className="m-0 text-base leading-snug text-tinta-suave line-clamp-3">{h.detalle}</p>}
            </div>
          </li>
        ))}
      </ol>
      {vistos.length > cuantos && (
        <button type="button" onClick={() => setCuantos((c) => c + POR_VEZ)} className="min-h-11 border-0 bg-transparent p-0 font-sans text-base font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer">
          Ver más
        </button>
      )}
    </div>
  );
}
