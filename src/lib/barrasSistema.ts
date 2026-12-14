import { registerPlugin } from "@capacitor/core";

// Android: el espacio de la barra de estado (arriba) y el de los botones o la
// barra de gestos (abajo) toman el color del borde de la app que los toca,
// como en Instagram o Amazon: arriba el encabezado, abajo el menú de pestañas
// (o el fondo de la pantalla, en una actividad o al ingresar). Se lee lo que
// está dibujado en esos bordes, así sirve para cualquier pantalla, hoja o
// diálogo sin listar colores a mano. Complemento nativo:
// android/.../BarrasSistemaPlugin.java.

interface BarrasSistemaPlugin {
  colores(opciones: { arriba: string; abajo: string }): Promise<void>;
}
const BarrasSistema = registerPlugin<BarrasSistemaPlugin>("BarrasSistema");

type Rgba = [number, number, number, number];

// Cualquier color de CSS (Tailwind 4 los da en oklab) a RGBA, pintándolo en
// un lienzo de un píxel.
let pincel: CanvasRenderingContext2D | null = null;
function aRgba(css: string): Rgba | null {
  if (!css || css === "transparent" || css === "rgba(0, 0, 0, 0)") return null;
  pincel ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pincel) return null;
  pincel.clearRect(0, 0, 1, 1);
  pincel.fillStyle = "#000";
  pincel.fillStyle = css;
  pincel.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pincel.getImageData(0, 0, 1, 1).data;
  return a === 0 ? null : [r, g, b, a / 255];
}

// Color que se ve en ese punto: el fondo del elemento y de los que tiene
// detrás, mezclando los semitransparentes (el velo de una hoja abierta).
export function colorEn(x: number, y: number): string {
  const capas: Rgba[] = [];
  let el: Element | null = document.elementFromPoint(x, y);
  while (el) {
    const c = aRgba(getComputedStyle(el).backgroundColor);
    if (c && c[3] > 0) {
      capas.push(c);
      if (c[3] >= 0.99) break;
    }
    el = el.parentElement;
  }
  let [r, g, b] = [247, 244, 233]; // fondo papel
  for (let i = capas.length - 1; i >= 0; i--) {
    const [cr, cg, cb, a] = capas[i];
    r = cr * a + r * (1 - a);
    g = cg * a + g * (1 - a);
    b = cb * a + b * (1 - a);
  }
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

let ultimo = "";
let espera: ReturnType<typeof setTimeout> | undefined;
let repaso: ReturnType<typeof setTimeout> | undefined;

function aplicar() {
  const x = Math.round(window.innerWidth / 2);
  const arriba = colorEn(x, 1);
  const abajo = colorEn(x, window.innerHeight - 1);
  const clave = `${arriba}|${abajo}`;
  if (clave === ultimo) return;
  ultimo = clave;
  BarrasSistema.colores({ arriba, abajo }).catch(() => {
    // Versión vieja de la app sin el complemento: no es grave.
  });
}

// Después de cada cambio en la pantalla (con un repaso al terminar las
// animaciones de entrada de hojas y diálogos).
function programar() {
  clearTimeout(espera);
  clearTimeout(repaso);
  espera = setTimeout(aplicar, 120);
  repaso = setTimeout(aplicar, 500);
}

export function seguirColoresDeBarras() {
  aplicar();
  new MutationObserver(programar).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "open", "data-state"] });
  window.addEventListener("resize", programar);
  window.addEventListener("popstate", programar);
}
