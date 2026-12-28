import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { AguaDelDia, ElegirPorcion } from "../../components/nutricion/Registro";
import { rutaNutricion } from "../../lib/areas";
import { avisoBreve } from "../../lib/avisoBreve";
import { MOMENTOS, NO_COMIO, aFecha, sumarDias } from "../../lib/menuNutricion";
import { type Comida } from "../../lib/nutricion";
import { nombrePila } from "../../lib/sesiones";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useNutricionPersona, useRegistrarIngesta } from "../../lib/useNutricion";
import { useElecciones } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";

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

      <AguaDelDia patientId={paciente.id} fecha={fecha} vasos={persona.agua.find((a) => a.fecha === fecha)?.vasos ?? 0} vos={vos} large={participante} />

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
      <ElegirPorcion valor={valor} onElegir={onElegir} />
      {falta && <p id={`falta-${comida}`} role="alert" className="m-0 mt-2 text-base font-semibold text-alerta-texto">Falta marcar {m.articulo} {m.label.toLowerCase()}.</p>}
    </fieldset>
  );
}
