import { supabase } from "./supabase";

// Avisar a los otros teléfonos que algo cambió (supabase/functions/avisos-sync):
// así no suena el recordatorio de una actividad que otra persona ya
// registró, o que la clínica quitó. Se llama también desde la web (quien
// registra en la computadora apaga el aviso del teléfono). Nunca bloquea
// ni falla a la vista: si no llega, el teléfono se pone al día al abrir la app.

function tokenDeEsteTelefono(): string | null {
  try {
    return localStorage.getItem("push-token");
  } catch {
    return null;
  }
}

export function avisarRegistro(taskId: string) {
  supabase.functions.invoke("avisos-sync", { body: { accion: "registro", taskId, token: tokenDeEsteTelefono() } }).catch(() => {});
}

// `visibles`: cuántas de las quitadas ya veía la familia (semana en curso y
// sin hacer): esas también se cuentan en «Cambió la semana».
export function avisarCambioSemana(patientId: string, cambio: { quitadas?: string[]; agregadas?: number; visibles?: number }) {
  supabase.functions.invoke("avisos-sync", { body: { accion: "cambio", patientId, ...cambio } }).catch(() => {});
}
