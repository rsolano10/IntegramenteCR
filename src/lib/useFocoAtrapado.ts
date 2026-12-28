import { useEffect, type RefObject } from "react";

// Foco de las ventanas (WCAG 2.4.3 y 4.1.2): al abrir lleva el foco adentro,
// Tab no se escapa a la página de atrás, al cerrar vuelve a donde estaba y
// la ventana se anuncia con el texto de su primer título.
const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

// Con getClientRects y no offsetParent: lo que está en posición fija también cuenta.
function enfocables(panel: HTMLElement): HTMLElement[] {
  return [...panel.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((el) => el.getClientRects().length > 0 || el === document.activeElement);
}

let contador = 0;

export function useFocoAtrapado(ref: RefObject<HTMLElement | null>, activo = true) {
  useEffect(() => {
    const panel = ref.current;
    if (!activo || !panel) return;
    const previo = document.activeElement as HTMLElement | null;

    // Nombre de la ventana: el primer título que tenga adentro.
    if (!panel.hasAttribute("aria-labelledby") && !panel.hasAttribute("aria-label")) {
      const titulo = panel.querySelector<HTMLElement>("h1, h2, h3");
      if (titulo) {
        if (!titulo.id) titulo.id = `ventana-titulo-${++contador}`;
        panel.setAttribute("aria-labelledby", titulo.id);
      }
    }

    // Si un campo ya pidió el foco (autoFocus), se respeta; si no, lo que esté
    // marcado con data-foco-inicial (el título de un anuncio); si no, el primer
    // control que no sea «Cerrar», y si no hay, la ventana misma.
    if (!panel.contains(document.activeElement)) {
      // En pantallas táctiles nunca un campo de texto: enfocarlo abre el
      // teclado sin que la persona lo haya pedido (por ejemplo, Clara en la
      // Ayuda de una actividad). Se escribe al tocar el campo.
      const tactil = window.matchMedia?.("(pointer: coarse)").matches ?? false;
      const esCampo = (el: HTMLElement) => el.tagName === "TEXTAREA" || el.isContentEditable || (el.tagName === "INPUT" && !["button", "submit", "checkbox", "radio", "range", "reset"].includes((el as HTMLInputElement).type));
      const lista = enfocables(panel).filter((el) => !(tactil && esCampo(el)));
      const primero = panel.querySelector<HTMLElement>("[data-foco-inicial]") ?? lista.find((el) => el.getAttribute("aria-label") !== "Cerrar") ?? lista[0];
      if (primero) primero.focus({ preventScroll: true });
      else {
        if (!panel.hasAttribute("tabindex")) panel.setAttribute("tabindex", "-1");
        panel.focus({ preventScroll: true });
      }
    }

    function onKey(e: KeyboardEvent) {
      if (e.key !== "Tab" || !panel) return;
      const lista = enfocables(panel);
      if (lista.length === 0) {
        e.preventDefault();
        return;
      }
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      const actual = document.activeElement;
      if (e.shiftKey && (actual === primero || !panel.contains(actual))) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (actual === ultimo || !panel.contains(actual))) {
        e.preventDefault();
        primero.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previo && document.contains(previo)) previo.focus({ preventScroll: true });
    };
  }, [ref, activo]);
}
