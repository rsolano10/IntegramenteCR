// Título de la pestaña según la pantalla (WCAG 2.4.2): el lector de
// pantalla lo anuncia al navegar y el historial muestra dónde estuvo cada
// vez. Se arma como «Pantalla · IntegraMente en Casa».
export const MARCA = "IntegraMente en Casa";
const INICIO = `${MARCA} · Estimulación cognitiva en el hogar`;

// De la más específica a la más general: gana la primera que coincide.
const RUTAS: [RegExp, string][] = [
  [/^\/$/, ""],
  [/^\/ingresar/, "Ingresar"],
  [/^\/olvide-password/, "Recuperar la contraseña"],
  [/^\/restablecer-contrasena/, "Nueva contraseña"],
  [/^\/completar-cuenta/, "Completar la cuenta"],
  [/^\/confirmar-correo/, "Confirmar el correo"],
  [/^\/legal\/privacidad/, "Privacidad"],
  [/^\/legal\/condiciones/, "Condiciones de uso"],
  [/^\/legal\/emergencias/, "Emergencias"],
  [/^\/legal\//, "Información legal"],
  [/^\/medicos\/referir/, "Referir a una persona"],
  [/^\/medicos/, "Para médicos y geriatras"],
  [/^\/resumen\//, "Resumen para el médico"],
  [/^\/app\/login/, "Ingresar"],
  [/^\/app\/cambiar-password/, "Cambiar la contraseña"],
  [/^\/app\/(consent|consentimiento)/, "Consentimientos"],
  [/^\/app\/cuenta\/persona/, "Perfil de la persona"],
  [/^\/app\/cuenta\/programa/, "Mi programa"],
  [/^\/app\/cuenta\/acompanantes/, "Quiénes acompañan"],
  [/^\/app\/cuenta\/calendario/, "Calendario del teléfono"],
  [/^\/app\/cuenta\/auditoria/, "Historial de auditoría"],
  [/^\/app\/cuenta/, "Mi cuenta"],
  [/^\/app\/contacto/, "Contactanos"],
  [/^\/app\/mis-datos\/informe/, "Informe de tus datos"],
  [/^\/app\/mis-datos/, "Mis datos y permisos"],
  [/^\/app\/perfil\/resumen/, "Perfil de la persona"],
  [/^\/app\/perfil\/invitar/, "Invitar a alguien"],
  [/^\/app\/perfil\/programa/, "Elegir el programa"],
  [/^\/app\/perfil\/final/, "Cuestionario completo"],
  [/^\/app\/perfil/, "Cuestionario"],
  [/^\/app\/(hoy|plan)\/actividad\/[^/]+\/pasos/, "Actividad"],
  [/^\/app\/hoy\/extras\/[^/]+\/pasos/, "Actividad extra"],
  [/^\/app\/(hoy|plan)\/actividad/, "Actividad"],
  [/^\/app\/hoy\/extras/, "Actividades extra"],
  [/^\/app\/hoy/, "Hoy"],
  [/^\/app\/plan/, "Mi semana"],
  [/^\/app\/historial/, "Historial"],
  [/^\/app\/(asistente|ayuda)/, "Ayuda"],
  [/^\/app\/(participante\/)?comida/, "Comida y agua"],
  [/^\/app\/(participante\/)?herramientas\/cocina/, "La cocina de Clara"],
  [/^\/app\/(participante\/)?herramientas/, "Herramientas"],
  [/^\/app\/emergencia/, "Emergencia"],
  [/^\/app\/revision/, "Evaluar la semana"],
  [/^\/app\/resumen-medico/, "Resumen para el médico"],
  [/^\/app\/resumen/, "Resumen de la semana"],
  [/^\/app\/participante\/actividad\/[^/]+\/pasos/, "Actividad"],
  [/^\/app\/participante\/actividad/, "Actividad"],
  [/^\/app\/participante\/ayuda/, "Necesito ayuda"],
  [/^\/app\/participante\/emergencia/, "Emergencia"],
  [/^\/app\/participante\/revision/, "Evaluar la semana"],
  [/^\/app\/participante\/resumen/, "Resumen de la semana"],
  [/^\/app\/participante/, "Hoy"],
  [/^\/app\/profesional\/panel/, "Panel · Clínica"],
  [/^\/app\/profesional\/usuarios/, "Usuarios · Clínica"],
  [/^\/app\/profesional\/biblioteca/, "Biblioteca · Clínica"],
  [/^\/app\/profesional\/tareas/, "Tareas del equipo · Clínica"],
  [/^\/app\/profesional\/plantillas/, "Plantillas · Clínica"],
  [/^\/app\/profesional\/admin/, "Administración · Clínica"],
  [/^\/app\/profesional\/paciente/, "Ficha del paciente · Clínica"],
  [/^\/app\/profesional\/alerta/, "Aviso · Clínica"],
  [/^\/app\/profesional/, "Clínica"],
  [/^\/app\/equipo/, "Equipo"],
  [/^\/app\/referidor/, "Referidos"],
  [/^\/app\/alerta/, "Aviso importante"],
];

export function tituloDeRuta(pathname: string): string {
  const encontrada = RUTAS.find(([re]) => re.test(pathname));
  const nombre = encontrada?.[1];
  return nombre ? `${nombre} · ${MARCA}` : INICIO;
}
