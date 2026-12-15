import type { Momento, Parte } from "./tipos";

// Colores y nombres de los tres momentos del teléfono y de las tres partes
// de una actividad. Siempre de la paleta oficial (index.css).

// Colores de la paleta oficial (index.css): arena, fría y alerta.
export const MOMENTO: Record<Momento, { etiqueta: string; propia: string; fondo: string; tinta: string }> = {
  vos: { etiqueta: "Solo vos", propia: "Para preparar", fondo: "var(--color-seccion-arena)", tinta: "var(--color-riesgo-texto)" },
  mesa: { etiqueta: "Teléfono en la mesa", propia: "Teléfono en la mesa", fondo: "var(--color-seccion-fria)", tinta: "var(--color-verde-profundo)" },
  pantalla: { etiqueta: "Juntos en la pantalla", propia: "En la pantalla", fondo: "var(--color-alerta)", tinta: "var(--color-alerta-texto)" },
};

// Colores de la paleta oficial (index.css), uno por parte.
export const COLOR_PARTE: Record<Parte, { fuerte: string; suave: string; tinta: string }> = {
  antes: { fuerte: "var(--color-mostaza-vital)", suave: "var(--color-seccion-arena)", tinta: "var(--color-riesgo-texto)" },
  durante: { fuerte: "var(--color-verde-serenidad)", suave: "var(--color-seccion-fria)", tinta: "var(--color-verde-profundo)" },
  despues: { fuerte: "var(--color-verde-profundo)", suave: "var(--color-verde-tenue)", tinta: "var(--color-verde-profundo)" },
};
