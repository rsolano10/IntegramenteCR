// Luz del cuadro, medida sobre una miniatura (por ejemplo 32x18, RGBA).
//   - media: brillo medio de 0 a 1 (poca luz por debajo de 0,22).
//   - contraluz: una ventana o una lámpara detrás de la persona. Se ve como
//     mucho blanco quemado en los bordes y el centro (donde está la persona)
//     bastante más oscuro. MediaPipe pierde las muñecas y los codos.

export interface Luz {
  media: number;
  contraluz: boolean;
}

export const CONTRALUZ = {
  // Píxel «quemado»: brillo mayor a esto.
  quemado: 0.88,
  // Fracción de quemados en el borde para sospechar una ventana.
  fraccionBorde: 0.2,
  // El centro, al menos esto más oscuro que el borde.
  diferencia: 0.25,
};

export function evaluarLuz(d: ArrayLike<number>, ancho: number, alto: number): Luz {
  let suma = 0;
  let sumaCentro = 0;
  let nCentro = 0;
  let sumaBorde = 0;
  let nBorde = 0;
  let quemadosBorde = 0;
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = (y * ancho + x) * 4;
      const b = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      suma += b;
      // Centro: el tercio del medio a lo ancho, de la fila 20 % a la 80 %.
      const centro = x >= ancho / 3 && x < (2 * ancho) / 3 && y >= alto * 0.2 && y < alto * 0.8;
      const borde = x < ancho * 0.2 || x >= ancho * 0.8 || y < alto * 0.2;
      if (centro) {
        sumaCentro += b;
        nCentro++;
      } else if (borde) {
        sumaBorde += b;
        nBorde++;
        if (b > CONTRALUZ.quemado) quemadosBorde++;
      }
    }
  }
  const media = suma / (ancho * alto);
  const mc = nCentro ? sumaCentro / nCentro : media;
  const mb = nBorde ? sumaBorde / nBorde : media;
  const contraluz = nBorde > 0 && quemadosBorde / nBorde >= CONTRALUZ.fraccionBorde && mb - mc >= CONTRALUZ.diferencia;
  return { media, contraluz };
}
