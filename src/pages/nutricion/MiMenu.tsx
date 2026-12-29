import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { FichaFecha } from "../../components/hoy/FichaFecha";
import { CajaAvance } from "../../components/ui/CajaAvance";
import { Linea, type Parada } from "../../components/hoy/Linea";
import { BroteEnMenu } from "../../components/nutricion/Brote";
import { Fila, Flecha, TRAZO, cajaLista } from "../../components/nutricion/Fila";
import { FONDO_MOMENTO, IconoMomento } from "../../components/nutricion/IconoMomento";
import { comoQuedo, platoDe, useComidasDelDia } from "../../components/nutricion/Registrar";
import { Button } from "../../components/ui/Button";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { avisoBreve } from "../../lib/avisoBreve";
import { MOMENTOS, menuPara, type DiaMenu, type Momento } from "../../lib/menuNutricion";
import { nombrePila } from "../../lib/sesiones";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana } from "../../lib/useNutricion";
import { useFaltaTema } from "../../lib/usePreguntasCortas";
import { useParaMi } from "../../lib/useParaMi";
import { useRacha } from "../../lib/useRacha";

// «Mi menú»: el día de hoy, como Hoy. La fecha, el avance y las comidas en
// una línea: con visto lo registrado, destacada la que sigue y lo que falta.
// Una sola regla: tocar una comida abre su página, y ahí se ve y se registra.
// Los otros días están en La semana. Nunca se muestran calorías.

// Cómo estaba la racha al salir a registrar una comida, para festejar al volver.
const rachaAntes = new Map<string, boolean>();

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
  const vale = useMemo(() => menuPara((menus ?? []).filter((m) => m.estado === "aprobado"), hoy), [menus, hoy]);

  // Lo primero que se anota en el día: Brote salta.
  const [festeja, setFesteja] = useState(0);
  const claveRacha = `${paciente?.id}|${hoy}`;
  useEffect(() => {
    if (!racha) return;
    if (rachaAntes.get(claveRacha) === false && racha.hoy) {
      setFesteja((n) => n + 1);
      avisoBreve(racha.dias === 1 ? "¡Brote despertó!" : `¡${racha.dias} días seguidos!`);
    }
    rachaAntes.set(claveRacha, racha.hoy);
  }, [racha, claveRacha]);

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

      <div data-tour="ver-semana">
        <Button variant="secondary" fullWidth className="!border-verde-profundo !text-verde-profundo" to={rutaNutricion("semana", participante)}>
          Ver la semana
        </Button>
      </div>

      {!participante && faltanGustos && (
        <ul className={cajaLista}>
          <Fila to={rutaNutricion("gustos", false)} titulo={vos ? "Tus gustos" : "Sus gustos"} detalle="Para armar mejor el menú" icono={TRAZO.gustos} />
        </ul>
      )}
    </div>
  );
}

function DiaDeHoy({ patientId, hoy, d, vos, participante, aviso }: { patientId: string; hoy: string; d: DiaMenu; vos: boolean; participante: boolean; aviso: string }) {
  const large = participante;
  const { momentos, elegida, porcionDe, libres, toca, yaPaso } = useComidasDelDia(patientId, hoy, hoy, d);
  const conMenu = d.asignadas.length > 0;
  const n = libres.length;
  const sigue = toca && momentoDe(toca);
  const enlace = "flex w-full items-center gap-3 rounded-fila px-3 text-tinta no-underline hover:bg-white focus-visible:outline-2 focus-visible:outline-verde-profundo";

  const paradas: Parada[] = momentos.map((id) => {
    const m = momentoDe(id);
    const e = elegida(id);
    const opciones = d.comidas[id] ?? [];
    const to = rutaReceta(participante, hoy, id);
    if (id === toca) return { clave: id, tipo: "ahora", cuerpo: <Destacada m={m} opciones={opciones.map((o) => o.nombre)} to={to} vos={vos} large={large} /> };
    if (e) {
      const q = comoQuedo(id, e, porcionDe(id), vos);
      return {
        clave: id,
        tipo: "hecha",
        cuerpo: (
          <Link to={to} className={`${enlace} ${large ? "min-h-13 text-lectura" : "min-h-11 text-base"}`}>
            <span className="min-w-0 flex-1 font-medium text-tinta-suave">{m.corto}</span>
            <span className={`font-semibold ${q.falta ? "text-verde-profundo" : "text-semaforo-verde-texto"}`}>{q.texto}</span>
            <span className="sr-only">, {platoDe(e, vos)}</span>
            <Flecha />
          </Link>
        ),
      };
    }
    return {
      clave: id,
      tipo: "sigue",
      cuerpo: (
        <Link to={to} className={`${enlace} min-h-19 py-2`}>
          <span className="shrink-0 max-[374px]:hidden"><IconoMomento momento={id} lado={46} fondo={FONDO_MOMENTO[id]} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold leading-snug text-verde-profundo">{m.corto}</span>
            <span className={`block font-medium leading-snug ${large ? "text-lectura" : "text-base"}`}>{opciones[0]?.nombre ?? (yaPaso(id) ? "Sin registrar" : "")}</span>
          </span>
          <Flecha />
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

// La comida que sigue, con un solo botón: abre su página, donde se ve cómo se
// hace y se registra.
function Destacada({ m, opciones, to, vos, large }: { m: (typeof MOMENTOS)[number]; opciones: string[]; to: string; vos: boolean; large: boolean }) {
  const [plato, segunda] = opciones;
  // «u olla de carne»: delante de «o» y «ho», la «o» cambia.
  const conector = segunda && /^h?[oó]/i.test(segunda) ? "u" : "o";
  return (
    <article className={`rounded-[22px] border border-verde-serenidad bg-white shadow-[0_18px_40px_-30px_rgba(31,51,56,0.55)] ring-[3px] ring-verde-serenidad/15 ${large ? "p-4.5" : "p-4"}`}>
      <div className="flex items-center gap-3.5 text-tinta">
        <span className="shrink-0 max-[340px]:hidden"><IconoMomento momento={m.id} lado={large ? 68 : 64} fondo={FONDO_MOMENTO[m.id]} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 font-sans text-base font-semibold leading-snug text-verde-profundo">{m.corto}</h2>
          <p className={`m-0 font-semibold leading-snug ${large ? "text-[21px]" : "text-[19px]"}`}>{plato ?? (vos ? "¿Qué comiste?" : "¿Qué comió?")}</p>
          {segunda && <p className="m-0 mt-0.5 text-base leading-snug text-tinta-suave">{opciones.length === 2 ? `${conector} ${segunda[0].toLowerCase()}${segunda.slice(1)}` : `y ${opciones.length - 1} opciones más`}</p>}
        </div>
      </div>
      <Link to={to} data-tour="comida-sigue" className={`mt-4 flex w-full items-center justify-center rounded-full bg-verde-profundo font-semibold text-white no-underline hover:bg-tinta ${large ? "min-h-15 text-tarjeta" : "min-h-12 text-[17px]"}`}>
        {plato ? "Ver y registrar" : "Registrar"}
        <span className="sr-only"> {m.articulo} {m.label.toLowerCase()}</span>
      </Link>
    </article>
  );
}
