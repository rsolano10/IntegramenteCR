// Qué mostrar mientras llegan los datos de la persona (el plan, una
// actividad, las extras). Un mensaje de vacío («Hoy es un día libre») o de
// error («No encontramos esa actividad») solo cuando el servidor lo
// confirmó: mientras tanto, el lugar de carga. Con TanStack Query, una
// consulta apagada porque todavía no hay paciente dice isLoading = false:
// por eso se mira también al paciente.
export type EstadoCarga = "cargando" | "error" | "listo";

export interface PartesCarga {
  pacientePendiente: boolean;
  pacienteError: boolean;
  hayPaciente: boolean;
  datosPendientes: boolean;
  datosError: boolean;
  hayDatos: boolean;
}

export function estadoDeCarga(p: PartesCarga): EstadoCarga {
  // Con datos en mano se muestran, aunque se estén actualizando.
  if (p.hayDatos) return "listo";
  if (p.pacienteError || (p.hayPaciente && p.datosError)) return "error";
  if (p.pacientePendiente) return "cargando";
  if (p.hayPaciente && p.datosPendientes) return "cargando";
  // Sin persona vinculada o con la respuesta vacía del servidor: vacío de verdad.
  return "listo";
}
