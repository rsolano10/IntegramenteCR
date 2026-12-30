import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { supabase } from "./supabase";
import { vigentes, type Pospuesto } from "./pospuestos";

// Lo que la clínica decide sobre su cola: qué deja para otro día, quién se
// ocupa de cada familia y por qué se fue una. Más el modo «Atender».

const hoyLocal = () => new Date().toLocaleDateString("en-CA");

export interface PospuestoFila extends Pospuesto {
  patient_id: string | null;
}

export function usePospuestos() {
  const q = useQuery({
    queryKey: ["panel-pospuestos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("panel_pospuestos").select("clave, patient_id, hasta, motivo").gt("hasta", hoyLocal());
      if (error) throw error;
      return (data ?? []) as PospuestoFila[];
    },
  });
  const ocultos = useMemo(() => vigentes(q.data, hoyLocal()), [q.data]);
  return { lista: q.data ?? [], ocultos };
}

export function usePosponer() {
  const qc = useQueryClient();
  return useMutation({
    // Sin fecha: vuelve a la cola ya.
    mutationFn: async (x: { clave: string; patientId: string; hasta: string | null; motivo?: string }) => {
      const { error } = x.hasta
        ? await supabase.from("panel_pospuestos").upsert({ clave: x.clave, patient_id: x.patientId, hasta: x.hasta, motivo: x.motivo?.trim() || null })
        : await supabase.from("panel_pospuestos").delete().eq("clave", x.clave);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["panel-pospuestos"] }),
  });
}

// patient_id → profile_id
export function useResponsables() {
  const { data } = useQuery({
    queryKey: ["responsables-familia"],
    queryFn: async () => {
      const { data, error } = await supabase.from("responsables_familia").select("patient_id, profile_id");
      if (error) throw error;
      return (data ?? []) as { patient_id: string; profile_id: string }[];
    },
  });
  return useMemo(() => new Map((data ?? []).map((r) => [r.patient_id, r.profile_id])), [data]);
}

export async function asignarResponsable(patientId: string, profileId: string | null) {
  const { error } = profileId
    ? await supabase.from("responsables_familia").upsert({ patient_id: patientId, profile_id: profileId })
    : await supabase.from("responsables_familia").delete().eq("patient_id", patientId);
  if (error) throw error;
}

export const MOTIVOS_BAJA = {
  sin_tiempo: "Sin tiempo",
  costo: "Costo",
  salud: "Cambio de salud",
  no_le_gusto: "No le gustó",
  dificil_de_usar: "Le costó usarla",
  otro_servicio: "Usa otro servicio",
  fallecimiento: "Fallecimiento",
  no_responde: "No responde",
  otro: "Otro",
} as const;
export type MotivoBaja = keyof typeof MOTIVOS_BAJA;

export function useMotivosBaja() {
  return useQuery({
    queryKey: ["motivos-baja"],
    queryFn: async () => {
      const { data, error } = await supabase.from("motivos_baja").select("patient_id, motivo, nota");
      if (error) throw error;
      return (data ?? []) as { patient_id: string; motivo: MotivoBaja; nota: string | null }[];
    },
  });
}

// Modo «Atender»: la cola del Panel, una familia tras otra, sin volver al
// Panel entre una y otra. Se pierde al cerrar la pestaña.
export interface Parada {
  id: string;
  nombre: string;
  que: string;
  url: string;
}
interface Atender {
  cola: Parada[];
  i: number;
  empezar: (cola: Parada[]) => void;
  siguiente: () => void;
  salir: () => void;
}
export const useAtender = create<Atender>()(
  persist(
    (set) => ({
      cola: [],
      i: 0,
      empezar: (cola) => set({ cola, i: 0 }),
      siguiente: () => set((s) => (s.i + 1 < s.cola.length ? { i: s.i + 1 } : { cola: [], i: 0 })),
      salir: () => set({ cola: [], i: 0 }),
    }),
    { name: "atender", storage: createJSONStorage(() => sessionStorage) },
  ),
);
