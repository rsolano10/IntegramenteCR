import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { FichaFecha } from "../../components/hoy/FichaFecha";
import { CajaAvance } from "../../components/ui/CajaAvance";
import { Linea, type Parada } from "../../components/hoy/Linea";
import { BroteEnMenu } from "../../components/nutricion/Brote";
import { Fila, Flecha, TRAZO, cajaLista } from "../../components/nutricion/Fila";
import { IconoMomento } from "../../components/nutricion/IconoMomento";
import { Registrar, comoQuedo, platoDe, useComidasDelDia } from "../../components/nutricion/Registrar";
import { Button } from "../../components/ui/Button";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { avisoBreve } from "../../lib/avisoBreve";
import { MOMENTOS, menuPara, type DiaMenu, type Momento, type OpcionMenu } from "../../lib/menuNutricion";
import { nombrePila } from "../../lib/sesiones";
import { useCuidados } from "../../lib/useCuidados";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana } from "../../lib/useNutricion";
import { useFaltaTema } from "../../lib/usePreguntasCortas";
import { useParaMi } from "../../lib/useParaMi";
import { useRacha } from "../../lib/useRacha";

// «Mi menú»: el día de hoy, como Hoy. La fecha, el avance y las comidas en
// una línea: con visto lo registrado, destacada la que sigue (se registra ahí
// mismo) y lo que falta. Los otros días están en La semana. Nunca se muestran
// calorías.

const momentoDe = (id: Momento) => MOMENTOS.find((x) => x.id === id)!;

export function MiMenu({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const hoy = hoyLocal();
  const [params] = useSearchParams();
  const pedido = params.get("dia") ?? "";
  const { data: menus, isError } = useMenusSemana(paciente?.id);
  const diaMenu = useDiaMenu(paciente?.id);
  const racha = useRacha(paciente?.id);
  const faltanGustos = useFaltaTema(paciente, "comida");
  const cuidados = useCuidados(paciente?.id);
  const vale = useMemo(() => menuPara((menus ?? []).filter((m) => m.estado === "aprobado"), hoy), [menus, hoy]);

  // Lo primero que se anota en el día: Brote salta.
  const antes = useRef<boolean | null>(null);
  const [festeja, setFesteja] = useState(0);
  useEffect(() => {
    if (!racha) return;
    if (antes.current === false && racha.hoy) {
      setFesteja((n) => n + 1);
      avisoBreve(racha.dias === 1 ? "¡Brote despertó!" : `¡${racha.dias} días seguidos!`);
    }
    antes.current = racha.hoy;
  }, [racha]);

  // Los enlaces de antes a otro día: esos días están en La semana.
  if (/^\d{4}-\d{2}-\d{2}$/.test(pedido) && pedido !== hoy) return <Navigate to={`${rutaNutricion("semana", participante)}?dia=${pedido}`} replace />;
  if (!paciente) return null;
  const d = diaMenu ? diaMenu(hoy) : null;
  const nombre = nombrePila(paciente.nombre);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5.5">
      <header className="flex items-center gap-4">
        <FichaFecha />
        <div className="min-w-0">
          <h1 className="m-0 font-serif text-[26px] font-normal leading-tight text-tinta">{vos || !nombre ? "Tu menú de hoy" : `El menú de ${nombre}`}</h1>
          <div className="mt-2 min-h-11">{racha && <BroteEnMenu r={racha} festeja={festeja} />}</div>
        </div>
      </header>

      {isError ? (
        <p role="alert" className="m-0 text-lectura text-alerta-texto">No pudimos traer el menú. Revisá tu conexión.</p>
      ) : !d ? (
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      ) : (
        <DiaDeHoy patientId={paciente.id} hoy={hoy} d={d} vos={vos} participante={participante} aviso={vale ? "Hoy es un día libre." : "Tu nutricionista está preparando el menú."} />
      )}

      <Button variant="secondary" fullWidth className="!border-verde-profundo !text-verde-profundo" to={rutaNutricion("semana", participante)}>
        Ver la semana
      </Button>

      {(cuidados.hay || (!participante && faltanGustos)) && (
        <ul className={cajaLista}>
          {cuidados.hay && (
            <Fila to={rutaNutricion("indicaciones", participante)} titulo="Indicaciones" icono={TRAZO.hoja} alerta={cuidados.alergias.length > 0} detalle={cuidados.alergias.length ? `Alergia: ${cuidados.alergias.join(", ")}` : undefined} />
          )}
          {!participante && faltanGustos && <Fila to={rutaNutricion("gustos", false)} titulo={vos ? "Tus gustos" : "Sus gustos"} detalle="Para armar mejor el menú" icono={TRAZO.gustos} />}
        </ul>
      )}
    </div>
  );
}

function DiaDeHoy({ patientId, hoy, d, vos, participante, aviso }: { patientId: string; hoy: string; d: DiaMenu; vos: boolean; participante: boolean; aviso: string }) {
  const large = participante;
  const { momentos, elegida, porcionDe, libres, toca, yaPaso } = useComidasDelDia(patientId, hoy, hoy, d);
  const [abierta, setAbierta] = useState<Momento | null>(null);
  // Al cerrar, el foco vuelve a la comida que se estaba registrando.
  const ultima = useRef<Momento | null>(null);
  useEffect(() => {
    if (!abierta && ultima.current) document.getElementById(`comida-${ultima.current}`)?.focus({ preventScroll: true });
    ultima.current = abierta;
  }, [abierta]);
  // Destacada: la que se está registrando o, si no, la que toca.
  const foco = abierta ?? toca;
  const conMenu = d.asignadas.length > 0;
  const n = libres.length;
  const sigue = toca && momentoDe(toca);

  const paradas: Parada[] = momentos.map((id) => {
    const m = momentoDe(id);
    const e = elegida(id);
    const opciones = d.comidas[id] ?? [];
    if (id === foco)
      return {
        clave: id,
        tipo: "ahora",
        cuerpo: (
          <Destacada m={m} opciones={opciones} titulo={e && platoDe(e, vos)} receta={opciones.length ? rutaReceta(participante, hoy, id, Math.max(0, opciones.findIndex((o) => o.nombre === e?.opcion))) : null} vos={vos} large={large} onRegistrar={abierta === id ? null : () => setAbierta(id)}>
            {abierta === id && <Registrar key={id} patientId={patientId} dia={hoy} momento={id} opciones={opciones} elegida={e} porcion={porcionDe(id)} vos={vos} large={large} nivel="h2" onCerrar={() => setAbierta(null)} />}
          </Destacada>
        ),
      };
    if (e) {
      const q = comoQuedo(id, e, porcionDe(id), vos);
      return {
        clave: id,
        tipo: "hecha",
        cuerpo: (
          <button id={`comida-${id}`} type="button" onClick={() => setAbierta(id)} className={`flex w-full items-center justify-between gap-3 rounded-fila border-0 bg-transparent px-3 text-left font-sans cursor-pointer hover:bg-white focus-visible:outline-2 focus-visible:outline-verde-profundo ${large ? "min-h-13 text-lectura" : "min-h-11 text-base"}`}>
            <span className="font-medium text-tinta-suave">{m.corto}</span>
            <span className={`font-semibold ${q.falta ? "text-verde-profundo underline decoration-dotted underline-offset-4" : "text-semaforo-verde-texto"}`}>{q.texto}</span>
            <span className="sr-only">, cambiar</span>
          </button>
        ),
      };
    }
    // Lo que ya pasó se registra; lo que viene abre cómo se hace.
    const registra = yaPaso(id) || id === toca || !opciones.length;
    const dentro = (
      <>
        <span className="shrink-0 max-[374px]:hidden"><IconoMomento momento={id} lado={46} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug text-verde-profundo">{m.corto}</span>
          {opciones[0] && <span className={`block font-medium leading-snug text-tinta ${large ? "text-lectura" : "text-base"}`}>{opciones[0].nombre}</span>}
        </span>
        {registra ? <span className="shrink-0 rounded-full border-[1.5px] border-verde-profundo bg-white px-3.5 py-2 text-base font-semibold text-verde-profundo">Registrar</span> : <Flecha />}
      </>
    );
    const fila = "flex min-h-19 w-full items-center gap-3 rounded-fila border-0 bg-transparent px-3 py-2 text-left font-sans no-underline cursor-pointer hover:bg-white focus-visible:outline-2 focus-visible:outline-verde-profundo";
    return {
      clave: id,
      tipo: "sigue",
      cuerpo: registra ? (
        <button id={`comida-${id}`} type="button" onClick={() => setAbierta(id)} className={fila}>{dentro}</button>
      ) : (
        <Link to={rutaReceta(participante, hoy, id, 0)} className={fila}>
          {dentro}
          <span className="sr-only">, cómo se hace</span>
        </Link>
      ),
    };
  });

  return (
    <>
      <CajaAvance
        hechas={momentos.length - n}
        total={momentos.length}
        titulo={sigue ? `Sigue ${sigue.articulo} ${sigue.corto.toLowerCase()}` : conMenu ? "¡Menú completo!" : "¡Todo anotado!"}
        detalle={n ? (n === 1 ? "Queda 1 comida" : `Quedan ${n} comidas`) : d.estado === "completo" ? `Falta cuánto ${vos ? "comiste" : "comió"}` : undefined}
        resumen={`${momentos.length - n} de ${momentos.length} comidas registradas`}
        large={large}
      />
      {!conMenu && (
        <p className="m-0 text-base leading-relaxed text-tinta-suave">
          {aviso}{" "}
          <Link to={rutaNutricion("cocina", participante)} className="font-semibold text-verde-profundo underline decoration-dotted underline-offset-4">
            Ver ideas
          </Link>
        </p>
      )}
      <Linea label="Las comidas de hoy" large={large} paradas={paradas} />
    </>
  );
}

// La comida destacada: el plato abre cómo se hace; el botón la registra.
function Destacada({ m, opciones, titulo, receta, vos, large, onRegistrar, children }: { m: (typeof MOMENTOS)[number]; opciones: OpcionMenu[]; titulo?: string; receta: string | null; vos: boolean; large: boolean; onRegistrar: (() => void) | null; children: React.ReactNode }) {
  const plato = titulo ?? opciones[0]?.nombre;
  const otras = titulo ? [] : opciones.slice(1);
  const segunda = otras[0]?.nombre;
  // «u olla de carne»: delante de «o» y «ho», la «o» cambia.
  const conector = segunda && /^h?[oó]/i.test(segunda) ? "u" : "o";
  const texto = (
    <>
      <span className="shrink-0 max-[340px]:hidden"><IconoMomento momento={m.id} lado={large ? 68 : 64} fondo="var(--color-seccion-fria)" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold leading-snug text-verde-profundo">{m.corto}</span>
        {(plato || onRegistrar) && <span className={`block font-semibold leading-snug text-tinta ${large ? "text-[21px]" : "text-[19px]"}`}>{plato ?? (vos ? "¿Qué comiste?" : "¿Qué comió?")}</span>}
        {segunda && <span className="mt-0.5 block text-base leading-snug text-tinta-suave">{otras.length === 1 ? `${conector} ${segunda[0].toLowerCase()}${segunda.slice(1)}` : `y ${otras.length} opciones más`}</span>}
      </span>
    </>
  );
  const fila = "flex items-center gap-3.5 text-tinta no-underline";
  return (
    <article className={`rounded-[22px] border border-verde-serenidad bg-white shadow-[0_18px_40px_-30px_rgba(31,51,56,0.55)] ring-[3px] ring-verde-serenidad/15 ${large ? "p-4.5" : "p-4"}`}>
      {receta ? (
        <Link to={receta} className={`${fila} rounded-fila focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo`}>
          {texto}
          <span className="sr-only">, cómo se hace</span>
          <Flecha />
        </Link>
      ) : (
        <div className={fila}>{texto}</div>
      )}
      {onRegistrar ? (
        <button id={`comida-${m.id}`} type="button" onClick={onRegistrar} className={`mt-4 w-full rounded-full border-0 bg-verde-profundo font-sans font-semibold text-white cursor-pointer hover:bg-tinta ${large ? "min-h-15 text-tarjeta" : "min-h-12 text-[17px]"}`}>
          Registrar<span className="sr-only"> {m.articulo} {m.label.toLowerCase()}</span>
        </button>
      ) : (
        <div className="se-abre mt-4">{children}</div>
      )}
    </article>
  );
}
