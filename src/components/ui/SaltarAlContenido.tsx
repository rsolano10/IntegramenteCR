// Primer elemento de cada página (WCAG 2.4.1): con el teclado, saltar el
// encabezado y el menú e ir directo al contenido. Invisible hasta que
// recibe el foco.
export function SaltarAlContenido() {
  return (
    <a
      href="#contenido"
      onClick={(e) => {
        const destino = document.getElementById("contenido");
        if (!destino) return;
        e.preventDefault();
        destino.focus();
        destino.scrollIntoView({ block: "start" });
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:inline-flex focus:items-center focus:min-h-11 focus:px-5 focus:rounded-full focus:bg-tinta focus:text-white focus:font-sans focus:text-base focus:font-semibold focus:no-underline focus:shadow-elevada"
    >
      Saltar al contenido
    </a>
  );
}
