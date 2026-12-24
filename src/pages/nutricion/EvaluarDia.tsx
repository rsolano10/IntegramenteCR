import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { PlatoPorcion } from "../../components/nutricion/Plato";
import { rutaNutricion } from "../../lib/areas";
import { avisoBreve } from "../../lib/avisoBreve";
import { MOMENTOS, NO_COMIO, aFecha, sumarDias } from "../../lib/menuNutricion";
import { PORCIONES, metaVasos, type Comida } from "../../lib/nutricion";
import { nombrePila } from "../../lib/sesiones";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useNutricionPersona, useRegistrarIngesta, useSumarVasos } from "../../lib/useNutricion";
import { useElecciones } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";

// «Evaluar el día»: cuánto se comió de cada comida del menú y los vasos de
// agua. Se llega desde Mi menú, la campana o el aviso del teléfono, y solo
// con el menú del día completo. Cada toque se guarda.
export function EvaluarDia({ participante = false }: { participante?: boolean }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const hoy = hoyLocal();
  const pedida = params.get("fecha") ?? "";
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? pedida : hoy;
  const diaMenu = useDiaMenu(paciente?.id);
  const { data: persona } = useNutricionPersona(paciente?.id);
  const { data: elecciones } = useElecciones(paciente?.id);
  const registrar = useRegistrarIngesta();
  const [faltan, setFaltan] = useState<string[]>([]);
  const menu = rutaNutricion("menu", participante);

  if (!paciente || !diaMenu || !persona) return <p className="m-0 text-base text-tinta-suave">Cargando…</p>;
  const d = diaMenu(fecha);
  if (fecha > hoy || fecha < sumarDias(hoy, -7) || (d.estado !== "completo" && d.estado !== "evaluado")) return <Navigate to={menu} replace />;

  const cuando = fecha === hoy ? "hoy" : fecha === sumarDias(hoy, -1) ? "ayer" : `el ${aFecha(fecha).toLocaleDateString("es-CR", { weekday: "long" })}`;
  const porcionDe = (c: Comida) => persona.ingesta.find((i) => i.fecha === fecha && i.comida === c)?.porcion ?? null;
  const que = (c: Comida) => elecciones?.find((e) => e.fecha === fecha && e.momento === c)?.opcion;
  const sinMarcar = d.aEvaluar.filter((c) => porcionDe(c) == null);

  function terminar() {
    if (sinMarcar.length) {
      setFaltan(sinMarcar);
      document.getElementById(`comida-${sinMarcar[0]}`)?.scrollIntoView({ block: "center" });
      return;
    }
    // Lo que no se comió queda como «casi nada», para la nutricionista.
    for (const e of elecciones ?? [])
      if (e.fecha === fecha && e.opcion === NO_COMIO && MOMENTOS.find((m) => m.id === e.momento)?.principal && porcionDe(e.momento as Comida) == null)
        registrar.mutate({ patientId: paciente!.id, fecha, comida: e.momento as Comida, porcion: 0 });
    avisoBreve("Día evaluado. ¡Gracias!");
    navigate(menu, { replace: true });
  }

  return (
    <div className="grid gap-8">
      <div>
        <BotonVolver respaldo={menu} className="mb-2" />
        <h1 className="m-0 font-serif text-[34px] font-normal leading-[1.1] text-tinta sm:text-[40px]">{vos ? `¿Cómo comiste ${cuando}?` : `¿Cómo comió ${nombrePila(paciente.nombre) ?? ""} ${cuando}?`}</h1>
        <p className="m-0 mt-2 text-[17px] leading-relaxed text-tinta-suave">Tocá el plato que más se parezca. La nutricionista lo ve para ajustar el menú.</p>
      </div>

      {d.aEvaluar.map((c) => (
        <Porcion
          key={c}
          comida={c}
          plato={que(c)}
          valor={porcionDe(c)}
          falta={faltan.includes(c) && porcionDe(c) == null}
          onElegir={(porcion) => registrar.mutate({ patientId: paciente.id, fecha, comida: c, porcion })}
        />
      ))}
      {registrar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}

      <Agua patientId={paciente.id} fecha={fecha} vasos={persona.agua.find((a) => a.fecha === fecha)?.vasos ?? 0} vos={vos} />

      <Button fullWidth onClick={terminar}>
        Listo
      </Button>
    </div>
  );
}

function Porcion({ comida, plato, valor, falta, onElegir }: { comida: Comida; plato?: string; valor: number | null; falta: boolean; onElegir: (p: number) => void }) {
  const m = MOMENTOS.find((x) => x.id === comida)!;
  return (
    <fieldset id={`comida-${comida}`} aria-describedby={falta ? `falta-${comida}` : undefined} className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-3 p-0">
        <span className="block text-base font-semibold text-verde-profundo">{m.label}</span>
        {plato && <span className="mt-0.5 block font-serif text-[22px] leading-tight text-tinta">{plato}</span>}
      </legend>
      <div className="grid grid-cols-5 gap-1">
        {PORCIONES.map((p) => {
          const si = valor === p.valor;
          return (
            <button key={p.valor} type="button" aria-pressed={si} onClick={() => onElegir(p.valor)} className={`grid content-start justify-items-center gap-2 rounded-[22px] border-2 px-0.5 pb-2.5 pt-3 font-sans text-[15px] leading-tight text-tinta cursor-pointer ${si ? "border-verde-profundo bg-seccion-fria font-bold" : "border-transparent bg-transparent font-semibold hover:bg-fila-fria"}`}>
              <PlatoPorcion valor={p.valor} tam={52} />
              {p.label}
            </button>
          );
        })}
      </div>
      {falta && <p id={`falta-${comida}`} role="alert" className="m-0 mt-2 text-base font-semibold text-alerta-texto">Falta marcar {m.articulo} {m.label.toLowerCase()}.</p>}
    </fieldset>
  );
}

function Agua({ patientId, fecha, vasos, vos }: { patientId: string; fecha: string; vasos: number; vos: boolean }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const sumar = useSumarVasos();
  const meta = metaVasos(perfil?.nutricion);
  const poner = (n: number) => n !== vasos && sumar.mutate({ patientId, fecha, delta: n - vasos });
  const cuantos = Math.min(30, Math.max(8, vasos + (vasos >= 8 ? 1 : 0)));
  return (
    <section aria-labelledby="agua" className="grid gap-3 border-t border-borde pt-7">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="agua" className="m-0 font-sans text-base font-semibold text-verde-profundo">Agua</h2>
          <p className="m-0 mt-0.5 font-serif text-[22px] leading-tight text-tinta">¿Cuántos vasos {vos ? "tomaste" : "tomó"}?</p>
        </div>
        <p aria-live="polite" className="m-0 shrink-0 font-serif text-[34px] leading-none text-tinta">
          {vasos}
          <span className="font-sans text-base text-tinta-suave"> {vasos === 1 ? "vaso" : "vasos"}</span>
        </p>
      </div>
      <div className="grid grid-cols-8 gap-0.5 sm:max-w-[480px]">
        {Array.from({ length: cuantos }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" aria-label={`${n} ${n === 1 ? "vaso" : "vasos"}`} aria-pressed={n === vasos} disabled={sumar.isPending} onClick={() => poner(n === vasos ? n - 1 : n)} className="flex min-h-[56px] items-center justify-center rounded-xl border-0 bg-transparent p-0 cursor-pointer hover:bg-fila-fria">
            <svg width="32" height="42" viewBox="0 0 32 42" aria-hidden="true">
              <path d="M4 3h24l-3 36H7L4 3Z" fill="#fff" stroke={n <= vasos ? "#3f6a70" : "#948d76"} strokeWidth="2" strokeLinejoin="round" />
              {n <= vasos && <path d="M5.7 11h20.6L24 37.2H8L5.7 11Z" fill="#6a969c" />}
            </svg>
          </button>
        ))}
      </div>
      <p className="m-0 text-base leading-relaxed text-tinta-suave">{meta ? "Cuentan el agua, el fresco natural, la sopa y el café." : "Hay una cantidad de líquidos indicada: seguí lo que dijo su médico."}</p>
      {sumar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
    </section>
  );
}
