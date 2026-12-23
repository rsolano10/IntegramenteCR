import { useState } from "react";
import { GRUPOS_PLATO, articulo, colones, revisarCompra, type EjercicioPresupuesto, type GrupoPlato } from "../../../lib/actividades/presupuesto";
import { Icono } from "../../sesion/Icono";
import { usePista, type Control } from "../interactivas/comun";
import { Acciones, Boton } from "../interactivas/ui";
import { P } from "./paleta";
import { Letrero } from "./Ornamento";
import { clasePieza, estiloPieza, sombraCapa } from "./pieza";

// «La feria del sábado»: el monedero con la plata, un puesto por grupo del
// plato (con su toldo) y el plato que se va llenando. Se toca una cosa de
// cada puesto; tocar otra del mismo puesto la cambia.

interface Config {
  mostrarTotal: boolean;
}

export function Juego({ ejercicio: ej, config, ctl }: { ejercicio: EjercicioPresupuesto; config: Config; ctl: Control }) {
  const [elegidos, setElegidos] = useState<Partial<Record<GrupoPlato, string>>>({});
  const [hecho, setHecho] = useState(false);
  const L = ctl.large;
  const { total, faltan, sePasa } = revisarCompra(ej, elegidos);

  usePista(ctl.pista, () => {
    if (faltan.length) return ctl.aviso(`Falta elegir algo de ${GRUPOS_PLATO[faltan[0]].nombre.toLowerCase()}.`);
    // La más cara de lo elegido, por la más barata de su puesto.
    const g = ej.grupos.map((x) => ({ x, p: articulo(elegidos[x.grupo]!).precio })).sort((a, b) => b.p - a.p)[0].x;
    const barata = g.opciones.map(articulo).sort((a, b) => a.precio - b.precio)[0];
    ctl.aviso(`Probá cambiar lo de ${GRUPOS_PLATO[g.grupo].nombre.toLowerCase()} por ${barata.nombre.toLowerCase()}: cuesta ${colones(barata.precio)}.`);
  });

  function tocar(grupo: GrupoPlato, id: string) {
    if (hecho) return;
    setElegidos((e) => ({ ...e, [grupo]: e[grupo] === id ? undefined : id }));
  }

  function listo() {
    if (faltan.length) return ctl.reintento(faltan.length === 1 ? `Falta elegir algo de ${GRUPOS_PLATO[faltan[0]].nombre.toLowerCase()}.` : `Faltan ${faltan.length} puestos.`);
    if (sePasa > 0) return ctl.reintento(`Se pasa por ${colones(sePasa)}. Cambiá algo por algo más barato.`);
    setHecho(true);
    ctl.listo();
  }

  return (
    <div className="grid gap-4">
      <Monedero plata={ej.plata} total={config.mostrarTotal || hecho ? total : null} large={L} />
      <div className="overflow-hidden rounded-[20px]" style={sombraCapa}>
        <div className="pueblo-grano grid gap-3 px-3 pt-3 pb-4 sm:grid-cols-2" style={{ backgroundColor: P.cal }}>
          {ej.grupos.map((g) => (
            <section key={g.grupo} className="overflow-hidden rounded-[14px]" style={{ background: "#fff8ec", boxShadow: "0 3px 0 rgba(51,36,28,0.2)" }} aria-label={GRUPOS_PLATO[g.grupo].nombre}>
              <div className="h-6" style={{ background: `repeating-linear-gradient(90deg, ${GRUPOS_PLATO[g.grupo].toldo} 0 22px, ${P.cal} 22px 44px)` }} aria-hidden="true" />
              <p className={`m-0 px-3 pt-1 font-rotulo ${L ? "text-[19px]" : "text-[17px]"}`} style={{ color: P.tierra }}>
                {GRUPOS_PLATO[g.grupo].nombre}
              </p>
              <ul className="m-0 grid list-none grid-cols-2 gap-2 p-2.5 sm:grid-cols-3">
                {g.opciones.map((id) => {
                  const ar = articulo(id);
                  const sel = elegidos[g.grupo] === id;
                  const est = estiloPieza(sel ? "elegida" : "reposo");
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => tocar(g.grupo, id)}
                        disabled={hecho}
                        aria-pressed={sel}
                        aria-label={`${ar.nombre}, ${colones(ar.precio)}${sel ? ", elegido" : ""}`}
                        className={`${clasePieza} ${est.className} flex w-full flex-col items-center gap-1 rounded-[12px] px-1 py-2`}
                        style={{ ...est.style, background: sel ? P.mostaza : P.cal }}
                      >
                        <Icono nombre={ar.icono} className={L ? "h-12 w-12" : "h-10 w-10"} relleno={ar.color} />
                        <span className={`text-center font-bold leading-tight ${L ? "text-[17px]" : "text-[15px]"}`} style={{ color: P.tierra }}>
                          {ar.nombre}
                        </span>
                        <span className={`rounded-full px-2 font-bold ${L ? "text-[17px]" : "text-[15px]"}`} style={{ background: "#fffdf6", color: P.madera }}>
                          {colones(ar.precio)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <Letrero large={L}>
        {hecho ? `¡Listo el plato! Te ${ej.plata - total === 0 ? "alcanzó justo" : `sobraron ${colones(ej.plata - total)}`}.` : faltan.length ? "Elegí una cosa de cada puesto." : "Cuando tengas todo, tocá «Listo»."}
      </Letrero>
      {!hecho && (
        <Acciones ctl={ctl}>
          <Boton onClick={listo} disabled={Object.values(elegidos).filter(Boolean).length === 0} large={L}>
            Listo
          </Boton>
        </Acciones>
      )}
    </div>
  );
}

function Monedero({ plata, total, large }: { plata: number; total: number | null; large: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 rounded-[18px] px-4 py-3" style={{ background: "#efe4cc", boxShadow: "inset 0 2px 0 rgba(51,36,28,0.12)" }} aria-live="polite">
      <span className={`font-rotulo ${large ? "text-[24px]" : "text-[21px]"}`} style={{ color: P.tierra }}>
        Tenés {colones(plata)}
      </span>
      {total != null && (
        <span className={`font-bold ${large ? "text-[19px]" : "text-[17px]"}`} style={{ color: total > plata ? "#8a5a00" : P.madera }}>
          Llevás {colones(total)}
        </span>
      )}
    </div>
  );
}

export function Portada({ final = false }: { final?: boolean }) {
  return (
    <div className="relative flex w-full max-w-[440px] items-end justify-center gap-3 overflow-hidden rounded-[20px] px-4 pt-6 pb-4" style={{ ...sombraCapa, backgroundColor: P.cal }} aria-hidden="true">
      <div className="absolute inset-x-0 top-0 h-6" style={{ background: `repeating-linear-gradient(90deg, #3f6a70 0 22px, ${P.cal} 22px 44px)` }} />
      <svg viewBox="0 0 120 80" width="150" height="100">
        <ellipse cx="60" cy="58" rx="54" ry="16" fill="#fffdf6" stroke={P.tierra} strokeWidth="2.5" />
        <ellipse cx="60" cy="55" rx="40" ry="10" fill="#f6efe0" />
        {final && (
          <g>
            <circle cx="42" cy="50" r="9" fill="#F2A253" />
            <path d="M58 48 c0 -10 12 -12 14 -10 c-2 8 -6 12 -14 10z" fill="#9CC48A" />
            <ellipse cx="80" cy="52" rx="10" ry="6" fill="#F4D096" />
          </g>
        )}
      </svg>
      <svg viewBox="0 0 60 50" width="72" height="60">
        <rect x="4" y="12" width="52" height="34" rx="8" fill={P.madera} />
        <rect x="4" y="12" width="52" height="12" rx="6" fill={P.tierra} />
        <circle cx="30" cy="30" r="5" fill={P.mostaza} />
      </svg>
    </div>
  );
}
