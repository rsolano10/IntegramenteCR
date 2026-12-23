import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { cargaCuidador, type Carga, type RespuestasChequeo } from "./chequeoCuidador";

// «¿Cómo estás vos?» con Supabase (tabla chequeos_cuidador, migración
// 20261224100000_geriatria.sql). La lógica pura está en chequeoCuidador.ts.

export interface ChequeoGuardado {
  id: string;
  patient_id: string;
  profile_id: string;
  respuestas: RespuestasChequeo;
  carga: Carga;
  comentario: string | null;
  created_at: string;
  atendido_en: string | null;
}

const COLUMNAS = "id, patient_id, profile_id, respuestas, carga, comentario, created_at, atendido_en";

// Los míos (quien cuida), del más nuevo al más viejo.
export function useMisChequeos(enabled = true) {
  return useQuery({
    queryKey: ["chequeos-cuidador", "mios"],
    enabled,
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return [];
      const { data, error } = await supabase.from("chequeos_cuidador").select(COLUMNAS).eq("profile_id", u.user.id).order("created_at", { ascending: false }).limit(24);
      if (error) throw error;
      return (data ?? []) as ChequeoGuardado[];
    },
  });
}

export function useGuardarChequeo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ patientId, respuestas, comentario }: { patientId: string; respuestas: RespuestasChequeo; comentario: string }) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sin sesión");
      const carga = cargaCuidador(respuestas);
      const { error } = await supabase.from("chequeos_cuidador").insert({
        patient_id: patientId,
        profile_id: u.user.id,
        respuestas,
        carga,
        comentario: comentario.trim() || null,
      });
      if (error) throw error;
      return carga;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chequeos-cuidador"] }),
  });
}

// La clínica: el último chequeo de cada familia en los últimos 30 días.
// En el panel se muestran los de carga alta; en la ficha, el último.
export interface ChequeoClinica extends ChequeoGuardado {
  cuidador: string | null;
  whatsapp: string | null;
}

export function useChequeosClinica(enabled = true) {
  return useQuery({
    queryKey: ["chequeos-cuidador", "clinica"],
    enabled,
    refetchInterval: 120_000,
    queryFn: async () => {
      const desde = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const { data, error } = await supabase.from("chequeos_cuidador").select(COLUMNAS).gte("created_at", desde).order("created_at", { ascending: false });
      if (error) throw error;
      const filas = (data ?? []) as ChequeoGuardado[];
      // Uno por familia y por quien cuida: el más nuevo.
      const vistos = new Set<string>();
      const ultimos = filas.filter((c) => {
        const k = `${c.patient_id}:${c.profile_id}`;
        if (vistos.has(k)) return false;
        vistos.add(k);
        return true;
      });
      const ids = [...new Set(ultimos.map((c) => c.profile_id))];
      const perfiles = new Map<string, { nombre: string | null; whatsapp_phone: string | null }>();
      if (ids.length) {
        const { data: pr } = await supabase.from("profiles").select("id, nombre, whatsapp_phone").in("id", ids);
        for (const p of pr ?? []) perfiles.set(p.id as string, { nombre: (p.nombre as string) ?? null, whatsapp_phone: (p.whatsapp_phone as string) ?? null });
      }
      return ultimos.map((c) => ({ ...c, cuidador: perfiles.get(c.profile_id)?.nombre ?? null, whatsapp: perfiles.get(c.profile_id)?.whatsapp_phone ?? null })) as ChequeoClinica[];
    },
  });
}

// Lo que va al panel: carga alta y todavía sin atender.
export const chequeosPorAtender = (lista: ChequeoClinica[] | undefined) => (lista ?? []).filter((c) => c.carga === "alta" && !c.atendido_en);
