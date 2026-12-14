import { useEffect, useState } from "react";
import { plataforma } from "./plataforma";

// Alto disponible para una pantalla tipo chat (Ayuda / Clara): lo que el
// teléfono muestra de verdad (visualViewport, que se achica cuando abre el
// teclado) menos el encabezado fijo de la app y, en el celular, el menú
// inferior cuando está a la vista. Mientras está activo, la página no se
// desplaza: solo la conversación tiene scroll, como en WhatsApp.
//
// App de Android: el teclado achica la pantalla entera (no solo lo visible),
// así que el alto se da en CSS con 100dvh, que cambia en el mismo cuadro que
// el teclado. Medirlo después (con el evento resize) dejaba un instante la
// barra para escribir tapada y la página se desplazaba sola hasta acomodarse.
// Mientras se escribe, el menú inferior se esconde (src/index.css), como en
// WhatsApp, y no se resta.
export function useAlturaChat(activo: boolean): number | string | null {
  const [alto, setAlto] = useState<number | string | null>(null);

  useEffect(() => {
    if (!activo) {
      setAlto(null);
      return;
    }
    const raiz = document.documentElement;
    const overflowAntes = raiz.style.overflow;
    raiz.style.overflow = "hidden";

    const medir = () => {
      const vv = window.visualViewport;
      const visible = vv ? vv.height : window.innerHeight;
      const encabezado = document.querySelector<HTMLElement>("#root header");
      const altoEncabezado = encabezado ? encabezado.getBoundingClientRect().height : 0;
      // El menú inferior (solo celular) cuenta si está dentro de lo visible;
      // con el teclado abierto en iPhone queda tapado y no se resta.
      const menu = document.querySelector<HTMLElement>("nav[data-menu-inferior]");
      let altoMenu = 0;
      if (menu && getComputedStyle(menu).display !== "none") {
        const r = menu.getBoundingClientRect();
        if (r.top < visible) altoMenu = r.height;
      }
      if (plataforma === "android") {
        const escribiendo = document.activeElement?.tagName === "TEXTAREA" || document.activeElement?.tagName === "INPUT";
        const menuVisible = menu && getComputedStyle(menu).display !== "none" && !escribiendo ? menu.getBoundingClientRect().height : 0;
        setAlto(`calc(100dvh - ${Math.round(altoEncabezado + menuVisible)}px)`);
        return;
      }
      setAlto(Math.max(320, Math.round(visible - altoEncabezado - altoMenu)));
      // iOS desplaza la página al enfocar el campo: se la devuelve arriba.
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    };

    medir();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", medir);
    vv?.addEventListener("scroll", medir);
    window.addEventListener("resize", medir);
    document.addEventListener("focusin", medir);
    document.addEventListener("focusout", medir);
    const ro = new ResizeObserver(medir);
    const encabezado = document.querySelector("#root header");
    if (encabezado) ro.observe(encabezado);
    return () => {
      raiz.style.overflow = overflowAntes;
      vv?.removeEventListener("resize", medir);
      vv?.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
      document.removeEventListener("focusin", medir);
      document.removeEventListener("focusout", medir);
      ro.disconnect();
    };
  }, [activo]);

  return alto;
}
