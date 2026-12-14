import { useState } from "react";
import { esNativa } from "../../lib/plataforma";
import { TAMANOS_LETRA, elegirTamanoLetra, elegirVibracion, tamanoLetra, vibracionActiva, type TamanoLetra } from "../../lib/ajustesApp";
import { aplicarTamanoTexto, vibrarToque } from "../../lib/nativo";

// «En este teléfono»: ajustes que solo existen en la app instalable. El
// tamaño de la letra se ve al instante (sin salir de la pantalla) y la
// vibración se puede apagar. En la web no se muestra.
export function AjustesTelefono() {
  const [tamano, setTamano] = useState<TamanoLetra>(tamanoLetra);
  const [vibra, setVibra] = useState(vibracionActiva);
  if (!esNativa) return null;

  function elegir(id: TamanoLetra) {
    setTamano(id);
    elegirTamanoLetra(id);
    aplicarTamanoTexto();
  }

  return (
    <section className="grid gap-4" aria-labelledby="ajustes-telefono">
      <h3 id="ajustes-telefono" className="m-0 font-serif font-normal text-[22px] text-tinta">
        En este teléfono
      </h3>
      <div className="grid gap-2">
        <p className="m-0 text-base font-semibold text-tinta" id="tamano-letra">
          Tamaño de la letra
        </p>
        <div role="radiogroup" aria-labelledby="tamano-letra" className="grid grid-cols-2 gap-2">
          {TAMANOS_LETRA.map((t) => {
            const elegido = tamano === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={elegido}
                onClick={() => elegir(t.id)}
                className={`min-h-14 rounded-2xl border-[1.5px] px-3 text-base font-semibold cursor-pointer ${elegido ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta"}`}
              >
                {t.texto}
              </button>
            );
          })}
        </div>
        <p className="m-0 text-base leading-relaxed text-tinta-tenue">
          {tamano === "telefono" ? "Usa el tamaño que elegiste en los ajustes del teléfono." : "Se aplica solo en esta app, en este teléfono."}
        </p>
      </div>
      <label className="flex items-start justify-between gap-4 rounded-2xl border border-borde p-4.5 cursor-pointer">
        <span>
          <span className="block text-base font-semibold text-tinta">Vibración</span>
          <span className="block mt-0.5 text-base leading-relaxed text-tinta-tenue">Un toque suave al registrar una actividad o acertar en un juego.</span>
        </span>
        <span className="relative shrink-0 mt-0.5">
          <input
            type="checkbox"
            role="switch"
            checked={vibra}
            onChange={(e) => {
              setVibra(e.target.checked);
              elegirVibracion(e.target.checked);
              if (e.target.checked) vibrarToque();
            }}
            className="peer sr-only"
          />
          <span className="block w-11 h-6 rounded-full bg-borde-campo peer-checked:bg-verde-serenidad transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-verde-serenidad/50" />
          <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
        </span>
      </label>
    </section>
  );
}
