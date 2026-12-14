import { programas } from "./programasData";
import { planTiers } from "./mockData";
import type { MyPatient } from "./useMyPatient";

function diasRestantes(fin: string | null): number {
  if (!fin) return 0;
  return Math.max(0, Math.ceil((new Date(fin).getTime() - Date.now()) / 86_400_000));
}

// El nombre del programa y su estado (el título de la página).
export function resumenPrograma(patient: MyPatient): { nombre: string; estado: string } {
  const clinico = patient.modalidad === "clinico";
  const actual = programas.find((p) => p.id === patient.modalidad) ?? (clinico ? null : programas[0]);
  const nombre = clinico ? planTiers.find((t) => t.id === "clinico")!.nombre : (actual?.nombre ?? "");
  return { nombre, estado: estadoPrograma(patient).texto };
}

export function estadoPrograma(patient: MyPatient): { texto: string; activar: boolean } {
  const pendientePlan = patient.plan_status === "pendiente";
  switch (patient.estado_cuenta) {
    case "en_demo": {
      const n = diasRestantes(patient.demo_fin);
      return { texto: `Semana gratis · ${n <= 1 ? "último día" : `quedan ${n} días`}`, activar: true };
    }
    case "demo_finalizada":
      return { texto: "Terminó la semana gratis", activar: true };
    case "inactiva":
      return { texto: "En pausa", activar: false };
    default:
      return { texto: pendientePlan ? "En preparación" : "Activo", activar: false };
  }
}

