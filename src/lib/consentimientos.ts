import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { useSession } from "./useSession";
import { VERSION_LEGAL } from "./versionLegal";
import { conDecisiones } from "./permisosGuardados";

// Consentimientos (Ley 8968). Cada decisión queda en public.consentimientos
// con la versión y el texto exacto que se mostró: es la prueba. Cambiar un
// texto obligatorio o la política implica subir VERSION_LEGAL, y todas las
// cuentas vuelven a aceptar al entrar (RouteGuard → /app/consentimiento).
//
// El texto se guarda tal cual; por eso cada texto es una función del rol y
// no se arma con JSX.

export { VERSION_LEGAL, FECHA_LEGAL } from "./versionLegal";

export type TipoConsentimiento =
  | "terminos"
  | "datos_salud"
  | "proveedores"
  | "rol_familiar"
  | "confidencialidad"
  | "ia_clara"
  | "ia_equipo"
  | "voz"
  | "whatsapp"
  | "compartir_referidor"
  | "ia_cocina"
  | "ia_clara_nutricion";

export type RolCuenta = "familiar" | "paciente" | "profesional" | "equipo" | "referidor";

export interface DefConsentimiento {
  tipo: TipoConsentimiento;
  titulo: string;
  obligatorio: boolean;
  roles: RolCuenta[];
  texto: (rol: RolCuenta) => string;
  // Una línea en palabras simples, para mostrar primero (el texto completo,
  // que es lo que se acepta y queda registrado, siempre a un toque).
  resumen: string;
  // Solo para quien llegó referido por un profesional.
  soloConReferidor?: boolean;
  // Se pide en la pantalla que lo usa, no al crear la cuenta.
  enContexto?: boolean;
}

const deQuien = (rol: RolCuenta) => (rol === "paciente" ? "mis datos" : "mis datos y los de la persona participante");

export const CONSENTIMIENTOS: DefConsentimiento[] = [
  {
    tipo: "terminos",
    titulo: "Condiciones y privacidad",
    obligatorio: true,
    roles: ["familiar", "paciente", "profesional", "equipo", "referidor"],
    resumen: "Es un programa de estimulación, no un diagnóstico ni atención médica. Ante una urgencia, llamá al 9‑1‑1.",
    texto: () =>
      "Leí y acepto las Condiciones de uso y la Política de privacidad de IntegraMente en Casa. Entiendo que es un programa de estimulación con acompañamiento profesional, que no es un diagnóstico, que no reemplaza la atención médica y que ante una urgencia debo llamar al 9-1-1.",
  },
  {
    tipo: "datos_salud",
    titulo: "Datos de salud",
    obligatorio: true,
    roles: ["familiar", "paciente"],
    resumen: "Usamos los datos de salud para armar el plan y darle seguimiento, solo con el equipo que acompaña.",
    texto: (rol) =>
      `Autorizo de forma expresa que IntegraMente trate ${deQuien(rol)}, incluidos los datos de salud (memoria, ánimo, movilidad, alimentación, autonomía y registros de las actividades), para armar y ajustar el plan semanal, dar seguimiento y compartirlos con el equipo profesional que acompaña el caso, bajo secreto profesional. Sé que dar datos sensibles no es obligatorio y que puedo revocar esta autorización.`,
  },
  {
    tipo: "proveedores",
    titulo: "Proveedores fuera de Costa Rica",
    obligatorio: true,
    roles: ["familiar", "paciente"],
    resumen: "Los datos se guardan con empresas de tecnología de Estados Unidos que hacen funcionar la app.",
    texto: () =>
      "Autorizo que mis datos se guarden y procesen con los proveedores tecnológicos que hacen funcionar el servicio, ubicados fuera de Costa Rica: Supabase (base de datos y archivos, Estados Unidos), Vercel (sitio web, Estados Unidos) y Resend (correos, Estados Unidos). Estos proveedores solo pueden usarlos para prestar el servicio.",
  },
  {
    tipo: "rol_familiar",
    titulo: "Tu rol como familiar",
    obligatorio: true,
    roles: ["familiar"],
    resumen: "Sos familiar o quien cuida, la persona participa con su acuerdo y los datos son verdaderos.",
    texto: () =>
      "Declaro que soy familiar o persona cuidadora de la persona participante, que le conté sobre el programa en palabras sencillas y que participa con su acuerdo, o que la represento o apoyo legalmente en estas decisiones. Me comprometo a que la información que ingreso sea veraz y a respetar su voluntad si decide no participar.",
  },
  {
    tipo: "confidencialidad",
    titulo: "Confidencialidad profesional",
    obligatorio: true,
    roles: ["profesional", "equipo", "referidor"],
    resumen: "La información de las familias se usa solo dentro del programa, bajo secreto profesional.",
    texto: () =>
      "Me comprometo a usar la información de las personas participantes y sus familias solo para la atención dentro del programa, bajo secreto profesional; a no copiarla ni compartirla fuera de la plataforma; a no compartir mi acceso; a validar todo lo que genere la inteligencia artificial antes de usarlo; y a avisar de inmediato a la administración ante cualquier acceso indebido o pérdida de datos.",
  },
  {
    tipo: "ia_clara",
    titulo: "Clara, la asistente con inteligencia artificial",
    obligatorio: false,
    roles: ["familiar", "paciente"],
    resumen: "Clara es una asistente de inteligencia artificial, no una persona. No da diagnósticos ni indica medicamentos.",
    texto: () =>
      "Quiero usar a Clara, una asistente de inteligencia artificial (no una persona) que responde por texto y por voz. Para ayudarme usa mi nombre, la actividad que estoy haciendo y un resumen de conversaciones anteriores. Las conversaciones se procesan con ElevenLabs (Estados Unidos), solo para prestar este servicio. Clara no da diagnósticos ni indica medicamentos.",
  },
  {
    tipo: "ia_equipo",
    titulo: "Inteligencia artificial para el equipo",
    obligatorio: false,
    roles: ["familiar", "paciente"],
    resumen: "El equipo puede usar inteligencia artificial para preparar resúmenes; siempre decide una persona.",
    texto: () =>
      "Autorizo que el equipo use herramientas de inteligencia artificial (Google Gemini, Estados Unidos) para preparar el resumen del cuestionario, el panorama del caso ajustes del plan semanal, la lectura de los informes de medición corporal y borradores del menú y del resumen de nutrición. Se envían los datos mínimos necesarios, nunca números de cédula (los informes de medición van como los imprime la máquina, con el código que ella les pone), y siempre una persona del equipo revisa y decide. Sin esta autorización el equipo hace ese trabajo sin IA.",
  },
  {
    tipo: "ia_cocina",
    titulo: "Ideas de cocina con inteligencia artificial",
    obligatorio: false,
    roles: ["familiar", "paciente"],
    resumen: "La inteligencia artificial explica cómo preparar los platos del menú, propone recetas con una foto de lo que hay en casa o con lo que se les antoja, reconoce lo que hay en el plato, estima cuánto se comió y lee la sal y el azúcar de una etiqueta. La nutricionista revisa lo que propone.",
    texto: () =>
      "Quiero usar ideas de cocina con inteligencia artificial (Google Gemini, Estados Unidos). Se envían la foto, lo que yo escriba o el plato del menú, y las indicaciones de alimentación de la persona (por ejemplo, textura, alergias o dieta), nunca su nombre ni números de identificación. Las fotos no se guardan. Las recetas propuestas, los alimentos reconocidos en el plato, un estimado de su aporte y los datos leídos de las etiquetas de productos quedan para que la nutricionista del programa los revise. Es una ayuda, no reemplaza las indicaciones de su profesional.",
  },
  {
    tipo: "ia_clara_nutricion",
    titulo: "Clara con el perfil de alimentación",
    obligatorio: false,
    enContexto: true,
    roles: ["familiar", "paciente"],
    resumen: "Para que lo que recomienda Clara en Nutrición respete sus alergias, su dieta y lo que indicó la nutricionista, y tenga en cuenta sus gustos.",
    texto: () =>
      "Autorizo que, en el chat de Nutrición, Clara (asistente de inteligencia artificial, ElevenLabs, Estados Unidos) reciba el perfil de alimentación de la persona participante: alergias, dieta y textura, indicaciones y metas de la nutricionista, gustos y el menú de estos días. Se usa solo para responder en esa conversación. No se envían las mediciones ni números de identificación. Es una ayuda, no reemplaza las indicaciones de su profesional.",
  },
  {
    tipo: "voz",
    titulo: "Voz natural para leer las actividades",
    obligatorio: false,
    roles: ["familiar", "paciente"],
    resumen: "Las actividades se leen con una voz natural en lugar de la voz del teléfono.",
    texto: () =>
      "Quiero que las consignas de las actividades se lean con una voz natural generada por ElevenLabs (Estados Unidos). Se envía solo el texto que se va a leer. Sin esta autorización se usa la voz del teléfono o la computadora.",
  },
  {
    tipo: "whatsapp",
    titulo: "Recordatorios por WhatsApp",
    obligatorio: false,
    roles: ["familiar", "paciente"],
    resumen: "Recordatorios de las actividades por WhatsApp. Podés dejarlos cuando quieras.",
    texto: () =>
      "Quiero recibir recordatorios de las actividades y avisos del programa por WhatsApp, enviados mediante la plataforma de Meta (Estados Unidos). Los mensajes incluyen el nombre de la persona participante y el de la actividad. Puedo dejar de recibirlos cuando quiera.",
  },
  {
    tipo: "compartir_referidor",
    titulo: "Compartir el avance con quien te refirió",
    obligatorio: false,
    roles: ["familiar", "paciente"],
    soloConReferidor: true,
    resumen: "El profesional que les recomendó el programa ve el resumen de las actividades, no los mensajes.",
    texto: (rol) =>
      `Autorizo que el profesional de salud que me refirió al programa vea el resumen de seguimiento de ${rol === "paciente" ? "mis actividades" : "las actividades de la persona participante"}: qué actividades se hicieron en casa, cómo nos fue en cada semana y lo que contamos al equipo. No ve los mensajes ni el cuestionario. Puedo retirar este permiso cuando quiera.`,
  },
];

export function consentimientosDeRol(rol: RolCuenta, { conReferidor = false }: { conReferidor?: boolean } = {}) {
  return CONSENTIMIENTOS.filter((c) => c.roles.includes(rol) && (!c.soloConReferidor || conReferidor));
}

export interface ConsentimientoGuardado {
  tipo: TipoConsentimiento;
  otorgado: boolean;
  version: string;
  created_at: string;
}

export function useMisConsentimientos(enabled = true) {
  const session = useSession();
  const uid = session.status === "authed" ? session.session.user.id : null;
  return useQuery({
    // Por cuenta: en un navegador compartido no se mezclan los permisos.
    queryKey: ["mis-consentimientos", uid],
    enabled: enabled && !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("mis_consentimientos");
      if (error) throw error;
      return (data ?? []) as ConsentimientoGuardado[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ¿Faltan obligatorios de la versión vigente?
export function faltaAceptar(rol: RolCuenta, guardados: ConsentimientoGuardado[]) {
  return consentimientosDeRol(rol)
    .filter((c) => c.obligatorio)
    .some((c) => {
      const g = guardados.find((x) => x.tipo === c.tipo);
      return !g || !g.otorgado || g.version !== VERSION_LEGAL;
    });
}

// Un permiso opcional vigente (Clara, voz, WhatsApp, IA del equipo).
export function usePermiso(tipo: TipoConsentimiento) {
  const { data, isPending } = useMisConsentimientos();
  return { permitido: !!data?.find((c) => c.tipo === tipo)?.otorgado, cargando: isPending };
}

export function useRegistrarConsentimientos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ rol, decisiones }: { rol: RolCuenta; decisiones: Partial<Record<TipoConsentimiento, boolean>> }) => {
      const items = consentimientosDeRol(rol, { conReferidor: true })
        .filter((c) => c.tipo in decisiones)
        .map((c) => ({ tipo: c.tipo, otorgado: !!decisiones[c.tipo], texto: c.texto(rol) }));
      const { error } = await supabase.rpc("registrar_consentimientos", {
        p_version: VERSION_LEGAL,
        p_items: items,
        p_user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      });
      if (error) throw error;
    },
    onSuccess: async (_, { decisiones }) => {
      // El servidor ya lo guardó: se anota de una vez, sin esperar a releerlo.
      // Con conexión lenta, RouteGuard veía los permisos viejos y devolvía a
      // la misma pantalla con las casillas vacías. Sin nada cargado todavía
      // no se inventa la lista: la trae la consulta.
      await qc.cancelQueries({ queryKey: ["mis-consentimientos"] });
      qc.setQueriesData<ConsentimientoGuardado[]>({ queryKey: ["mis-consentimientos"] }, (previos) => previos && conDecisiones(previos, decisiones));
      qc.invalidateQueries({ queryKey: ["mis-consentimientos"] });
      qc.invalidateQueries({ queryKey: ["clara-session"] });
    },
  });
}
