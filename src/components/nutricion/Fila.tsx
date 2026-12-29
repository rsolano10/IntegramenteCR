import type { ReactNode } from "react";
import { Link } from "react-router-dom";

// Las listas de Nutrición, todas iguales: una caja blanca con renglones, y en
// cada uno el dibujo en la gota, el título, pocas palabras y la flecha.

export const cajaLista = "m-0 grid list-none divide-y divide-borde overflow-hidden rounded-caja bg-white p-0 ring-1 ring-borde";
export const renglon = "flex min-h-19 w-full items-center gap-4 border-0 bg-transparent px-4.5 py-3 text-left font-sans text-tinta no-underline cursor-pointer hover:bg-fila-fria focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo";

export function Gota({ children, lado = 48, colores }: { children: ReactNode; lado?: number; colores?: { background: string; color: string } }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] bg-seccion-fria text-verde-profundo" style={{ width: lado, height: lado, ...colores }}>
      <svg width={lado * 0.54} height={lado * 0.54} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}
export function Flecha({ abajo = false }: { abajo?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className={`shrink-0 text-verde-profundo ${abajo ? "rotate-90 transition-transform group-open/fila:-rotate-90 motion-reduce:transition-none" : ""}`}>
      <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function TextoFila({ titulo, detalle, alerta = false }: { titulo: ReactNode; detalle?: ReactNode; alerta?: boolean }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-lectura font-semibold leading-snug">{titulo}</span>
      {detalle && <span className={`mt-0.5 block text-base leading-snug ${alerta ? "font-semibold text-alerta-texto" : "text-tinta-suave"}`}>{detalle}</span>}
    </span>
  );
}

// Un renglón que lleva a otra pantalla (`to`) o fuera de la app (`href`).
export function Fila({ to, href, titulo, detalle, icono, alerta }: { to?: string; href?: string; titulo: string; detalle?: ReactNode; icono: ReactNode; alerta?: boolean }) {
  const dentro = (
    <>
      <Gota>{icono}</Gota>
      <TextoFila titulo={titulo} detalle={detalle} alerta={alerta} />
      <Flecha />
    </>
  );
  return (
    <li>
      {to ? (
        <Link to={to} className={renglon}>{dentro}</Link>
      ) : (
        <a href={href} {...(href?.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})} className={renglon}>{dentro}</a>
      )}
    </li>
  );
}
// Un renglón que se abre ahí mismo.
export function FilaQueAbre({ titulo, detalle, icono, children }: { titulo: string; detalle?: ReactNode; icono: ReactNode; children: ReactNode }) {
  return (
    <li>
      <details className="group/fila">
        <summary className={`${renglon} list-none [&::-webkit-details-marker]:hidden`}>
          <Gota>{icono}</Gota>
          <TextoFila titulo={titulo} detalle={detalle} />
          <Flecha abajo />
        </summary>
        <div className="px-4.5 pb-5 pt-1">{children}</div>
      </details>
    </li>
  );
}

export const TRAZO = {
  hoja: <path d="M6 3.5h9l3.5 3.5v13.5H6v-17ZM9.5 10h5.5M9.5 13.5h5.5M9.5 17h3" />,
  calendario: <path d="M5 6h14v13.5H5V6ZM5 10h14M9 3.8v4M15 3.8v4" />,
  gustos: <path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />,
  telefono: <path d="M5 4.5h4l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v4a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 6.1 1.5 1.5 0 0 1 5 4.5Z" />,
  correo: <path d="M4 6h16v12.5H4V6ZM4.5 7l7.5 6 7.5-6" />,
  mesa: <path d="M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3 5v4a1.2 1.2 0 0 0 1.2 1.2V19M21 5v14M21 5c-1.6 1.5-2 4-2 7h2" />,
  olla: <path d="M4.5 10.5h15v6a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-6ZM2.5 12.5h2M19.5 12.5h2M9 7.5c-1-1.2 1-2 0-3.5M13.5 7.5c-1-1.2 1-2 0-3.5" />,
  camara: <path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM12 16.6a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6Z" />,
  etiqueta: <path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4v-17ZM9 8h6M9 11.5h6M9 15h3" />,
  chat: <path d="M5.5 4.5h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H12l-4.5 3.5v-3.5h-2a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM8 9h8M8 12.3h5" />,
  vaso: <path d="M6.5 4h11L16 20.5H8L6.5 4ZM7.2 11h9.6" />,
  fuerza: <path d="M4 10v4M7 7.5v9M17 7.5v9M20 10v4M7 12h10" />,
  peso: <path d="M5 5h14v14H5V5ZM8.5 9.5a5 5 0 0 1 7 0L12 12.5" />,
  meta: <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 12h.01" />,
};
// El dibujo y el color de un objetivo, según lo que dice.
export const deMeta = (m: string) =>
  /m[uú]scul|fuerza|prote[ií]n/i.test(m)
    ? { trazo: TRAZO.fuerza, colores: { background: "#e1eded", color: "#2f5459" } }
    : /agua|vaso|l[ií]quid/i.test(m)
      ? { trazo: TRAZO.vaso, colores: { background: "#dcebf3", color: "#245a75" } }
      : /peso|kilo|\bkg\b/i.test(m)
        ? { trazo: TRAZO.peso, colores: { background: "#f9e6bd", color: "#7a5418" } }
        : { trazo: TRAZO.meta, colores: { background: "#e6efdd", color: "#3f6238" } };
