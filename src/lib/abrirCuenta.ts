// Las pantallas del menú de la cuenta (Mi cuenta, Perfil de …, Contactanos,
// Mi programa, Calendario…) son páginas, con «Atrás» en el encabezado. Se
// pueden abrir desde cualquier parte de la app, por ejemplo desde un botón
// en una respuesta de Clara: el encabezado (AppHeader) escucha el evento y
// navega a la ruta.
export type VentanaCuenta = "mi-perfil" | "calendario" | "contacto" | "acompanante" | "mi-programa" | "perfil-persona";
export const EVENTO_ABRIR_CUENTA = "abrir-ventana-cuenta";

export const RUTA_CUENTA: Record<VentanaCuenta | "auditoria" | "mis-datos" | "como-estas", string> = {
  "mi-perfil": "/app/cuenta",
  "perfil-persona": "/app/cuenta/persona",
  "mi-programa": "/app/cuenta/programa",
  acompanante: "/app/cuenta/acompanantes",
  calendario: "/app/cuenta/calendario",
  auditoria: "/app/cuenta/auditoria",
  "como-estas": "/app/cuenta/como-estas",
  contacto: "/app/contacto",
  "mis-datos": "/app/mis-datos",
};

export function abrirVentanaCuenta(v: VentanaCuenta) {
  window.dispatchEvent(new CustomEvent<VentanaCuenta>(EVENTO_ABRIR_CUENTA, { detail: v }));
}
