import { normalizeCrPhone } from "./phone";

// Qué falta para seguir en las preguntas de texto del cuestionario (D2):
// - el nombre y la edad son obligatorios (la edad admite un aproximado o
//   «No lo sé»);
// - el WhatsApp solo si eligió recibir recordatorios por WhatsApp, y si lo
//   escribe, tiene que ser un número de Costa Rica (8 dígitos).
// Devuelve el mensaje que se muestra junto al campo, o null si se puede seguir.
export function faltaEnCampo(id: string, texto: string, opciones: { quiereWhatsApp?: boolean } = {}): string | null {
  const valor = texto.trim();
  switch (id) {
    case "nombre_participante":
      return valor ? null : "Escribí el nombre para seguir.";
    case "edad":
      return valor ? null : "Escribí la edad para seguir. Puede ser aproximada, o «No lo sé».";
    case "whatsapp_telefono":
      if (!valor) return opciones.quiereWhatsApp ? "Escribí el número para recibir los recordatorios, o desmarcá la casilla." : null;
      return normalizeCrPhone(valor) ? null : "Revisá el número: son 8 dígitos, por ejemplo 8888 8888.";
    default:
      return null;
  }
}

// Las preguntas de texto que no son obligatorias llevan «(opcional)».
export function campoEsOpcional(id: string, opciones: { quiereWhatsApp?: boolean } = {}): boolean {
  if (id === "nombre_participante" || id === "edad") return false;
  if (id === "whatsapp_telefono") return !opciones.quiereWhatsApp;
  return true;
}
