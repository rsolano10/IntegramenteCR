import { useEffect, useRef, useState } from "react";
import { MOMENTOS, NO_COMIO, momentoDeLaHora, type DiaMenu, type Momento, type OpcionMenu } from "../../lib/menuNutricion";
import { PORCIONES, type Comida } from "../../lib/nutricion";
import { avisoBreve } from "../../lib/avisoBreve";
import { useNutricionPersona, useRegistrarIngesta } from "../../lib/useNutricion";
import { useElecciones, useElegirComida, type Eleccion } from "../../lib/useNutricionArea";
import { ElegirPorcion } from "./Registro";

// Registrar una comida, igual en Mi menú y en La semana: qué se comió y
// cuánto. Cada toque se guarda.

const enlace = "inline-flex min-h-11 items-center border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";
const PRINCIPALES: Momento[] = ["desayuno", "almuerzo", "cena"];
const esPrincipal = (m: Momento): m is Comida => PRINCIPALES.includes(m);
const orden = (m: Momento) => MOMENTOS.findIndex((x) => x.id === m);

// Las comidas de un día: las del menú o, sin menú, las tres de siempre y las
// meriendas que ya se hayan anotado.
export function useComidasDelDia(patientId: string, dia: string, hoy: string, d: DiaMenu | null) {
  const { data: elecciones } = useElecciones(patientId);
  const { data: persona } = useNutricionPersona(patientId);
  const elegida = (m: Momento) => elecciones?.find((e) => e.fecha === dia && e.momento === m);
  const momentos = d?.asignadas.length ? d.asignadas : MOMENTOS.map((m) => m.id).filter((m) => esPrincipal(m) || elegida(m));
  const porcionDe = (m: Momento) => (esPrincipal(m) ? (persona?.ingesta.find((i) => i.fecha === dia && i.comida === m)?.porcion ?? null) : null);
  const ahora = orden(momentoDeLaHora(new Date()));
  const libres = momentos.filter((m) => !elegida(m));
  // La que toca: la de esta hora o la primera que falta después.
  const toca = dia === hoy ? (libres.find((m) => orden(m) >= ahora) ?? libres[libres.length - 1]) : libres[0];
  return { momentos, elegida, porcionDe, libres, toca, yaPaso: (m: Momento) => dia < hoy || orden(m) <= ahora };
}

export const platoDe = (e: Eleccion, vos: boolean) => (vos && !e.del_menu && e.opcion === NO_COMIO ? "No comí" : e.opcion);
// Cómo quedó una comida ya registrada, en dos palabras.
export function comoQuedo(momento: Momento, elegida: Eleccion, porcion: number | null, vos: boolean): { texto: string; falta: boolean } {
  if (!elegida.del_menu && elegida.opcion === NO_COMIO) return { texto: vos ? "No comí" : "No comió", falta: false };
  if (!esPrincipal(momento)) return { texto: "Listo", falta: false };
  if (porcion == null) return { texto: "¿Cuánto?", falta: true };
  return { texto: PORCIONES.find((p) => p.valor === porcion)?.label ?? "Listo", falta: false };
}

export function Registrar({ patientId, dia, momento, opciones, elegida, porcion, vos, large, nivel: Titulo = "h3", onCerrar }: { patientId: string; dia: string; momento: Momento; opciones: OpcionMenu[]; elegida?: Eleccion; porcion: number | null; vos: boolean; large: boolean; nivel?: "h2" | "h3"; onCerrar: () => void }) {
  const m = MOMENTOS.find((x) => x.id === momento)!;
  const elegir = useElegirComida();
  const registrar = useRegistrarIngesta();
  const principal = esPrincipal(momento);
  const noComio = !!elegida && !elegida.del_menu && elegida.opcion === NO_COMIO;
  const [paso, setPaso] = useState<"que" | "cuanto">(elegida && principal && !noComio ? "cuanto" : "que");
  const [otra, setOtra] = useState(opciones.length === 0);
  const [texto, setTexto] = useState(elegida && !elegida.del_menu && !noComio ? elegida.opcion : "");
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus({ preventScroll: true }), [paso]);
  const cerrar = () => {
    avisoBreve(`${m.label}: ${m.articulo === "la" ? "anotada" : "anotado"}.`);
    onCerrar();
  };
  const poner = (opcion: string, delMenu: boolean) => {
    elegir.mutate({ patientId, fecha: dia, momento, opcion, delMenu });
    const nada = !delMenu && opcion === NO_COMIO;
    // Lo que no se comió queda como «casi nada», para la nutricionista.
    if (principal && nada) registrar.mutate({ patientId, fecha: dia, comida: momento, porcion: 0 });
    // Antes decía «No comió»: el cuánto se pregunta de nuevo.
    else if (principal && noComio) registrar.mutate({ patientId, fecha: dia, comida: momento, porcion: null });
    if (principal && !nada) setPaso("cuanto");
    else cerrar();
  };
  const borrar = () => {
    elegir.mutate({ patientId, fecha: dia, momento, opcion: null });
    if (principal && porcion != null) registrar.mutate({ patientId, fecha: dia, comida: momento, porcion: null });
    onCerrar();
  };
  const tT = large ? "text-tarjeta" : "text-lectura";
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <Titulo ref={titulo} tabIndex={-1} className="m-0 font-serif text-seccion font-normal leading-tight text-tinta focus:outline-none">
          <span className="sr-only">{m.label}. </span>
          {paso === "que" ? (vos ? "¿Qué comiste?" : "¿Qué comió?") : "¿Cuánto?"}
        </Titulo>
        <button type="button" onClick={onCerrar} aria-label="Cerrar" className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-tinta-suave cursor-pointer hover:bg-campo">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg>
        </button>
      </div>

      {paso === "cuanto" ? (
        <>
          <ElegirPorcion
            valor={porcion}
            onElegir={(p) => {
              registrar.mutate({ patientId, fecha: dia, comida: momento as Comida, porcion: p });
              cerrar();
            }}
          />
          <button type="button" className={enlace} onClick={() => setPaso("que")}>
            Cambiar el plato
          </button>
        </>
      ) : (
        <>
          {opciones.length > 0 && (
            <ul className="m-0 grid list-none gap-2 p-0">
              {opciones.map((o, i) => {
                const si = !!elegida?.del_menu && elegida.opcion === o.nombre;
                return (
                  <li key={`${i}-${o.nombre}`}>
                    <button type="button" aria-pressed={si} onClick={() => poner(o.nombre, true)} className={`w-full rounded-fila border-[1.5px] px-4 py-2.5 text-left font-sans font-semibold leading-snug text-tinta cursor-pointer hover:bg-campo ${large ? "min-h-15" : "min-h-13"} ${tT} ${si ? "border-verde-profundo bg-seccion-fria" : "border-borde-control bg-white"}`}>
                      {o.nombre}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {otra && (
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (texto.trim()) poner(texto.trim().slice(0, 200), false);
              }}
            >
              <input autoFocus={opciones.length > 0} aria-label={vos ? "Lo que comiste" : "Lo que comió"} value={texto} maxLength={200} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: sopa de pollo" enterKeyHint="done" className={`min-h-12 w-full rounded-campo border-[1.5px] border-borde-control bg-white px-4 font-sans font-normal text-tinta ${tT}`} />
              <button type="submit" disabled={!texto.trim()} className={`rounded-full border-0 bg-verde-profundo px-6 font-sans font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${large ? "min-h-15 text-tarjeta" : "min-h-12 text-lectura"}`}>
                Anotar
              </button>
            </form>
          )}
          <div className="flex flex-wrap items-center gap-x-6">
            {!otra && (
              <button type="button" className={enlace} onClick={() => setOtra(true)}>
                Otra cosa
              </button>
            )}
            <button type="button" className={enlace} onClick={() => poner(NO_COMIO, false)}>
              {vos ? "No comí" : "No comió"}
            </button>
            {elegida && (
              <button type="button" className={enlace} onClick={borrar}>
                Borrar
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
