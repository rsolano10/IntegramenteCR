import { createContext, useContext } from "react";

// Las ventanas del menú de la cuenta (Mi cuenta, Perfil de …, Contactanos,
// Mi programa…) se abren como páginas, con «Atrás» en el encabezado, igual
// que el resto de las pantallas secundarias. El mismo contenido sirve para
// las dos formas: dentro de este contexto, Modal y VentanaMarca se dibujan
// en la página en lugar de flotar (ver pages/cuenta). Las ventanas que se
// abren desde adentro (confirmaciones) siguen siendo ventanas: Modal apaga
// el contexto para su contenido.
export const EnPagina = createContext(false);

export function useEnPagina() {
  return useContext(EnPagina);
}

// Solo para el aspecto (título h1, sin lugar para la ✕): el encabezado y las
// pestañas de la marca lo leen aunque Modal haya apagado EnPagina para su
// contenido. Una ventana flotante lo vuelve a apagar.
export const AspectoPagina = createContext(false);

export function useAspectoPagina() {
  return useContext(AspectoPagina);
}
