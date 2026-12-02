// Un aviso breve arriba, que se va solo (lo muestra AvisoBreve): confirma
// algo que pasó sin una pantalla extra. Uso: avisoBreve("Quedó registrada.").
export function avisoBreve(texto: string, icono: "listo" | "reloj" = "listo") {
  window.dispatchEvent(new CustomEvent("aviso:breve", { detail: { texto, icono } }));
}
