// ¿La cuenta es de la propia persona que hace las actividades («para mí»)
// o de alguien que la acompaña? El registro público siempre crea cuentas de
// rol «familiar» (ver 20261128000100_registro_rol_seguro.sql), así que una
// persona que se registra para sí misma queda como «familiar» de su propio
// perfil. Esto decide la forma de hablarle después del cuestionario.
//
// Prioridad:
// 1. La cuenta de participante siempre es «para mí».
// 2. La respuesta guardada del cuestionario (`rol_respondente`) manda.
// 3. Antes del cuestionario, lo que eligió al registrarse (`para` en la cuenta).
export interface DatosParaMi {
  rolCuenta?: string | null;
  paraCuenta?: unknown;
  rolRespondente?: unknown;
}

export function esParaMi({ rolCuenta, paraCuenta, rolRespondente }: DatosParaMi): boolean {
  if (rolCuenta === "paciente") return true;
  if (typeof rolRespondente === "string" && rolRespondente) return rolRespondente === "propia_persona";
  return paraCuenta === "mi";
}

// El valor de `para` que se guarda en la cuenta según la respuesta del
// cuestionario, para que la cuenta y el cuestionario digan lo mismo.
export function paraSegunRespuesta(rolRespondente: string): "mi" | "ser-querido" {
  return rolRespondente === "propia_persona" ? "mi" : "ser-querido";
}
