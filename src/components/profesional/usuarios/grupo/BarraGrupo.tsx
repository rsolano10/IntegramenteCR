import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../../lib/supabase";
import { callAdminAccounts } from "../../../../lib/adminAccounts";
import { validacionesCuenta, type FilaCuenta } from "../../../../lib/cuentas";
import type { Answers } from "../../../../lib/onboardingSchema";
import type { PatientRow } from "../../../../lib/patients";
import { useEsAdmin } from "../../../../lib/useEsAdmin";
import { PAGABLE } from "../../useAccionesCuenta";
import { AccionGrupoModal, type PersonaGrupo } from "./AccionGrupoModal";
import { ResponsableModal } from "../GestionFamilia";
import { PublicarPlantillaGrupo } from "./PublicarPlantillaGrupo";

export interface Elegida {
  p: PatientRow;
  f: FilaCuenta | undefined;
}

// Lo que se puede hacer con varias familias a la vez. Para sumar una acción
// alcanza con agregarla a ACCIONES: a quién no se le puede aplicar y qué se
// hace con cada una. (Eliminar y rechazar quedan de a una, a propósito.)
interface Contexto {
  nota: string;
  prueba: Set<string>;
  nutricion: Set<string>;
  respuestas: Map<string, Answers>;
}
interface Accion {
  id: string;
  label: string;
  titulo: string;
  descripcion: string;
  soloAdmin?: boolean;
  conNota?: string;
  motivo: (e: Elegida, c: Contexto) => string | null;
  avisos?: (e: Elegida, c: Contexto) => string[];
  hacer: (e: Elegida, c: Contexto) => Promise<string>;
}

async function rpc(nombre: string, args: Record<string, unknown>) {
  const { error } = await supabase.rpc(nombre, args);
  if (error) throw new Error(error.message);
}

const ACCIONES: Accion[] = [
  {
    id: "aprobar",
    label: "Aprobar cuentas",
    titulo: "Aprobar cuentas",
    descripcion: "Empieza la semana gratis y avisamos a cada familia.",
    motivo: ({ f }) => (f?.estado !== "pendiente_aprobacion" ? "No está esperando aprobación." : f.requiere_contacto ? "Está marcada como «requiere contacto»: resolvelo antes de aprobar." : null),
    avisos: ({ p, f }, c) => (f ? validacionesCuenta(f, c.respuestas.get(p.id) ?? null) : []),
    hacer: async ({ p }) => {
      await rpc("aprobar_cuenta", { p_patient_id: p.id });
      return callAdminAccounts("notify_cuenta_aprobada", { patientId: p.id }).then(
        () => "Aprobada",
        () => "Aprobada, pero el aviso no salió",
      );
    },
  },
  {
    id: "pagar",
    label: "Marcar pagadas",
    titulo: "Marcar pagadas",
    descripcion: "Quedan activas.",
    conNota: "Nota del pago (opcional)",
    motivo: ({ f }) => (!f?.estado || !PAGABLE.includes(f.estado) ? "Falta aprobar la cuenta." : f.pagada_desde ? "Ya está pagada." : null),
    hacer: async ({ p }, c) => {
      await rpc("marcar_cuenta_pagada", { p_patient_id: p.id, p_pagada: true, p_nota: c.nota.trim() || null });
      return "Pagada";
    },
  },
  {
    id: "nutricion",
    label: "Activar Nutrición",
    titulo: "Activar Nutrición",
    descripcion: "Les aparece Nutrición en el menú.",
    motivo: ({ p, f }, c) => (c.nutricion.has(p.id) ? "Ya la tiene activa." : !f?.estado || !PAGABLE.includes(f.estado) ? "Falta aprobar la cuenta." : null),
    hacer: async ({ p }) => {
      await rpc("activar_nutricion", { p_patient: p.id, p_activa: true });
      return "Activada";
    },
  },
  {
    id: "prueba",
    label: "Marcar de prueba",
    titulo: "Marcar como cuentas de prueba",
    descripcion: "Dejan de contar en las métricas.",
    soloAdmin: true,
    motivo: ({ p }, c) => (c.prueba.has(p.id) ? "Ya es cuenta de prueba." : null),
    hacer: async ({ p }) => {
      await rpc("marcar_paciente_prueba", { p_id: p.id, p_valor: true });
      return "Marcada";
    },
  },
  {
    id: "no_prueba",
    label: "Quitar marca de prueba",
    titulo: "Quitar la marca de prueba",
    descripcion: "Vuelven a contar en las métricas.",
    soloAdmin: true,
    motivo: ({ p }, c) => (c.prueba.has(p.id) ? null : "No es cuenta de prueba."),
    hacer: async ({ p }) => {
      await rpc("marcar_paciente_prueba", { p_id: p.id, p_valor: false });
      return "Lista";
    },
  },
];

function AccionSimple({ accion, elegidas, base, onTerminado, onClose }: { accion: Accion; elegidas: Elegida[]; base: Pick<Contexto, "prueba" | "nutricion">; onTerminado: (m: string, error?: boolean) => void; onClose: () => void }) {
  // La lista queda como estaba al abrir, aunque se refresque detrás.
  const [grupo] = useState(elegidas);
  const [fijo] = useState(base);
  const [nota, setNota] = useState("");
  const ids = grupo.map((e) => e.p.id);
  const aprobar = accion.id === "aprobar";
  const { data: respuestas, isError } = useQuery({
    queryKey: ["grupo-respuestas", ids],
    queryFn: async () => {
      const { data, error } = await supabase.from("onboarding_answers").select("patient_id, answers").in("patient_id", ids);
      if (error) throw error;
      return new Map((data ?? []).map((r) => [r.patient_id as string, r.answers as Answers]));
    },
    enabled: aprobar,
  });
  const listo = !aprobar || !!respuestas;
  const c: Contexto = { ...fijo, nota, respuestas: respuestas ?? new Map() };
  const personas: PersonaGrupo[] = grupo.map((e) => {
    const motivo = accion.motivo(e, c);
    return { id: e.p.id, nombre: e.p.nombre, motivo, avisos: motivo ? [] : accion.avisos?.(e, c) };
  });
  return (
    <AccionGrupoModal
      titulo={accion.titulo}
      descripcion={accion.descripcion}
      opciones={
        accion.conNota ? (
          <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
            {accion.conNota}
            <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Plan, monto, comprobante…" className="w-full min-h-11 px-3 rounded-xl border-[1.5px] border-borde-control bg-white font-sans text-[15px] font-normal text-tinta" />
          </label>
        ) : undefined
      }
      personas={listo ? personas : null}
      pendiente={isError ? "No pudimos cargar los datos. Cerrá esta ventana y probá de nuevo." : "Revisando cada cuenta…"}
      boton={accion.label}
      ejecutar={(id) => accion.hacer(grupo.find((e) => e.p.id === id)!, c)}
      onTerminado={onTerminado}
      onClose={onClose}
    />
  );
}

const SIN_ACTIVAS = new Set<string>();

// La barra que aparece al marcar familias. Solo muestra las acciones que le
// sirven a alguna de las elegidas. La selección se mantiene al terminar, para
// encadenar (aprobar y después publicar).
export function BarraGrupo({ elegidas, prueba, onQuitar, onChanged }: { elegidas: Elegida[]; prueba: Set<string>; onQuitar: () => void; onChanged: (m: string, error?: boolean) => void }) {
  const queryClient = useQueryClient();
  const esAdmin = useEsAdmin();
  const [abierta, setAbierta] = useState<string | null>(null);
  const { data: nutricion } = useQuery({
    queryKey: ["nutricion-activas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("nutricion_area").select("patient_id").eq("activa", true);
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.patient_id as string));
    },
    enabled: elegidas.length > 0,
  });
  const base = { prueba, nutricion: nutricion ?? SIN_ACTIVAS };
  const contexto: Contexto = { ...base, nota: "", respuestas: new Map() };
  const acciones = ACCIONES.filter((a) => (!a.soloAdmin || esAdmin) && elegidas.some((e) => a.motivo(e, contexto) === null));
  const actual = ACCIONES.find((a) => a.id === abierta);

  function terminado(m: string, error?: boolean) {
    for (const k of ["nutricion-activas", "nutricion-area", "pacientes-prueba", "metricas-programa"]) queryClient.invalidateQueries({ queryKey: [k] });
    onChanged(m, error);
  }

  const chico = "shrink-0 min-h-11 px-3.5 rounded-full border-[1.5px] border-white/45 bg-transparent text-white font-sans text-[14.5px] font-semibold whitespace-nowrap cursor-pointer hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  return (
    <>
      {elegidas.length > 0 && (
        <div className="fixed inset-x-0 z-20 px-3 pointer-events-none bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-5 lg:pl-[236px]">
          <section aria-label="Acciones para las familias elegidas" className="pointer-events-auto mx-auto max-w-[1080px] rounded-3xl bg-tinta text-white shadow-elevada px-4 sm:px-5 py-3 grid gap-2 lg:flex lg:items-center lg:gap-4">
            <div className="flex items-center justify-between gap-3 shrink-0">
              <p role="status" className="m-0 text-[15px] font-bold">
                {elegidas.length} {elegidas.length === 1 ? "elegida" : "elegidas"}
              </p>
              <button type="button" onClick={onQuitar} className="min-h-11 px-1 bg-transparent border-0 text-white font-sans text-[14.5px] underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-white">
                Quitar selección
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto p-0.5 -m-0.5 lg:ml-auto lg:flex-wrap lg:justify-end [scrollbar-width:none]">
              <button
                type="button"
                onClick={() => setAbierta("plantilla")}
                className="shrink-0 min-h-11 px-3.5 rounded-full border-0 bg-white text-tinta font-sans text-[14.5px] font-bold whitespace-nowrap cursor-pointer hover:bg-campo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Asignar plantilla
              </button>
              <button type="button" onClick={() => setAbierta("responsable")} className={chico}>
                Responsable
              </button>
              {acciones.map((a) => (
                <button key={a.id} type="button" onClick={() => setAbierta(a.id)} className={chico}>
                  {a.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      {abierta === "plantilla" && <PublicarPlantillaGrupo elegidas={elegidas.map((e) => e.p)} onTerminado={terminado} onClose={() => setAbierta(null)} />}
      {abierta === "responsable" && (
        <ResponsableModal
          patientIds={elegidas.map((e) => e.p.id)}
          nombre={elegidas.length === 1 ? elegidas[0].p.nombre : `${elegidas.length} familias`}
          onClose={() => setAbierta(null)}
          onListo={(m) => {
            setAbierta(null);
            terminado(m);
          }}
        />
      )}
      {actual && <AccionSimple key={actual.id} accion={actual} elegidas={elegidas} base={base} onTerminado={terminado} onClose={() => setAbierta(null)} />}
    </>
  );
}
