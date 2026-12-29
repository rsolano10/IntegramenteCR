import type { Momento } from "../../lib/menuNutricion";

// Cada comida del día, dibujada en la gota de la marca: la taza del
// desayuno, la fruta de las meriendas, el plato del almuerzo y la sopa de la
// cena.
const T = { stroke: "#1f3338", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const DIBUJO: Record<"taza" | "fruta" | "plato" | "sopa", React.ReactNode> = {
  taza: (
    <g {...T} fill="none">
      <path d="M40 24c-4 5 4 8 0 14M54 22c-4 5 4 8 0 14" stroke="#7a5418" />
      <path d="M26 46h42v17a13 13 0 0 1-13 13H39a13 13 0 0 1-13-13Z" fill="#6a969c" />
      <path d="M68 51h4a8 8 0 0 1 0 16h-4.5" />
      <path d="M22 82h50" />
    </g>
  ),
  fruta: (
    <g {...T} fill="none">
      <path d="M50 37c-7-6-25-4-25 16 0 16 12 27 19 27 3 0 4-1.5 6-1.5s3 1.5 6 1.5c7 0 19-11 19-27 0-20-18-22-25-16Z" fill="#c0664f" />
      <path d="M50 37c0-6 2-11 6-15" />
      <path d="M56 30c4-8 12-9 18-7-2 7-9 11-18 7Z" fill="#a9c49f" />
      <path d="M35 51c1-4 3-6 6-7" stroke="#fff" />
    </g>
  ),
  plato: (
    <g {...T} fill="none">
      <circle cx="50" cy="52" r="29" fill="#fff" />
      <path d="M48 34a18 18 0 0 0 0 36c4-6-3-11 0-18s-3-11 0-18Z" fill="#a9c49f" />
      <path d="M55 34a18 18 0 0 1 13 15c-5 2-10 1-14 0-1-5-.5-10 1-15Z" fill="#fffaf0" />
      <path d="M55 56c5-2 10-2 13 0-1 7-6 12-13 14-2-5-2-10 0-14Z" fill="#e8b857" />
    </g>
  ),
  sopa: (
    <g {...T} fill="none">
      <path d="M38 24c-4 5 4 8 0 14M50 21c-4 5 4 8 0 14M62 24c-4 5 4 8 0 14" stroke="#7a5418" />
      <path d="M20 48h60c0 17-11 28-23 28H43c-12 0-23-11-23-28Z" fill="#c0664f" />
      <path d="M39 82h22" />
      <path d="M29 58c2 5 5 8 9 10" stroke="#fff" />
    </g>
  ),
};
const DE: Record<Momento, keyof typeof DIBUJO> = { desayuno: "taza", merienda_manana: "fruta", almuerzo: "plato", merienda_tarde: "fruta", cena: "sopa" };

// Un fondo suave por comida, para reconocerlas de un vistazo.
export const FONDO_MOMENTO: Record<Momento, string> = { desayuno: "#e1eded", merienda_manana: "#fbe3da", almuerzo: "#f9e6bd", merienda_tarde: "#e6efdd", cena: "#f8dfd2" };

export function IconoMomento({ momento, lado = 48, fondo = "rgb(255 255 255 / 0.8)" }: { momento: Momento; lado?: number; fondo?: string }) {
  return (
    <span aria-hidden="true" className="inline-flex items-center justify-center rounded-[22%_50%_50%_50%]" style={{ width: lado, height: lado, background: fondo }}>
      <svg viewBox="0 0 100 100" width={lado * 0.82} height={lado * 0.82}>{DIBUJO[DE[momento]]}</svg>
    </span>
  );
}
