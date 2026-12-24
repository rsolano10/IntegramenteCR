import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { ClaraDice } from "../../components/clara/ClaraDice";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { comidaDeLaHora } from "../../components/familiar/ComidaHoy";
import { rutaNutricion } from "../../lib/areas";
import { fotoChica } from "../../lib/fotoChica";
import { COMIDAS, type Comida } from "../../lib/nutricion";
import { useMyPatient } from "../../lib/useMyPatient";
import { pedirNutricionIA, type RespuestaIA } from "../../lib/useNutricion";
import { useParaMi } from "../../lib/useParaMi";
import { FotoPlato } from "../familiar/Comida";

// «Mirar mi plato»: antes de comer, Clara dice qué ve, cómo está repartido y
// una sola sugerencia; al terminar, estima cuánto se comió. A la familia no se
// le muestran calorías (el estimado lo ve la nutricionista en la ficha).

type Plato = NonNullable<RespuestaIA["plato"]>;

export function MiPlato({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const [modo, setModo] = useState<"antes" | "despues">("antes");
  if (!paciente) return null;
  return (
    <div className="grid gap-5">
      <div>
        <BotonVolver respaldo={rutaNutricion("ayuda", participante)} className="mb-1" />
        <h1 className="m-0 font-serif text-[32px] font-normal leading-tight text-tinta sm:text-[38px]">Mirar mi plato</h1>
      </div>
      <div role="group" aria-label="Cuándo es la foto" className="grid grid-cols-2 gap-2">
        {([["antes", "Antes de comer"], ["despues", "Al terminar"]] as const).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={modo === k} onClick={() => setModo(k)} className={`min-h-14 rounded-2xl border-[1.5px] px-3 font-sans text-[17px] font-semibold cursor-pointer ${modo === k ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde bg-white text-tinta"}`}>
            {l}
          </button>
        ))}
      </div>
      {modo === "antes" ? (
        <PermisoCocina>
          <Antes patientId={paciente.id} />
        </PermisoCocina>
      ) : (
        <Despues patientId={paciente.id} vos={vos} />
      )}
    </div>
  );
}

function Antes({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [plato, setPlato] = useState<Plato | null>(null);
  async function mirar(f: File | undefined) {
    if (!f) return;
    setCargando(true);
    setAviso("");
    setPlato(null);
    try {
      const r = await pedirNutricionIA({ accion: "plato_antes", patientId, foto: await fotoChica(f) });
      if (r.estado === "ok" && r.plato) {
        setPlato(r.plato);
        void qc.invalidateQueries({ queryKey: ["platos-ia"] });
      } else setAviso(r.aviso ?? "No pude mirar la foto. Probá de nuevo.");
    } catch {
      setAviso("No pude abrir esa foto. Probá con otra.");
    } finally {
      setCargando(false);
    }
  }
  return (
    <div className="grid gap-4">
      <ClaraDice pensando={cargando}>
        <span role="status">{cargando ? "Estoy mirando el plato…" : aviso || (plato ? "Esto es lo que veo:" : "Mostrame el plato servido, desde arriba y con buena luz. Te digo cómo está y una idea para mejorarlo.")}</span>
      </ClaraDice>
      {plato && <Resultado p={plato} />}
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Foto del plato servido" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void mirar(f); }} />
      <Button fullWidth variant={plato ? "secondary" : "primary"} onClick={() => input.current?.click()} disabled={cargando}>
        {cargando ? "Mirando…" : plato ? "Mirar otro plato" : "Sacar la foto"}
      </Button>
      <p className="m-0 text-base leading-relaxed text-tinta-suave">La foto no se guarda. Clara es una IA y puede equivocarse: no la uses para saber si algo tiene un ingrediente que da alergia.</p>
    </div>
  );
}

const PARTES = [
  { k: "verduras", label: "Verduras y frutas", color: "#8fb083" },
  { k: "proteina", label: "Proteína", color: "#c0664f" },
  { k: "harinas", label: "Harinas y granos", color: "#e8b857" },
] as const;

function Resultado({ p }: { p: Plato }) {
  const total = PARTES.reduce((s, x) => s + (p.partes[x.k] ?? 0), 0);
  let acum = 0;
  const arco = (parte: number) => {
    const a0 = (acum / total) * 2 * Math.PI;
    acum += parte;
    const a1 = Math.min((acum / total) * 2 * Math.PI, a0 + 2 * Math.PI - 0.001);
    const pt = (a: number) => `${60 + 44 * Math.sin(a)} ${60 - 44 * Math.cos(a)}`;
    return `M60 60 L${pt(a0)} A44 44 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(a1)} Z`;
  };
  return (
    <section aria-label="Lo que vio Clara" className="grid gap-4 rounded-[28px] border border-borde bg-white p-5 sm:p-6">
      {p.alergias.length > 0 && (
        <p role="alert" className="m-0 rounded-2xl bg-alerta px-4 py-3 text-[17px] font-semibold text-alerta-texto">
          Ojo: puede tener {p.alergias.join(", ")}, y hay una alergia anotada. No lo sirvas sin confirmarlo.
        </p>
      )}
      <p className="m-0 text-[18px] font-semibold leading-snug text-tinta">{p.alimentos.join(", ")}</p>
      {total > 0 && (
        <div className="flex flex-wrap items-center gap-5">
          <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="57" fill="#fff" stroke="var(--color-borde-control)" strokeWidth="2" />
            {PARTES.filter((x) => p.partes[x.k] > 0).map((x) => (
              <path key={x.k} d={arco(p.partes[x.k])} fill={x.color} stroke="#fff" strokeWidth="2" />
            ))}
          </svg>
          <ul className="m-0 grid list-none gap-1.5 p-0 text-[17px] text-tinta">
            {PARTES.map((x) => (
              <li key={x.k} className="flex items-center gap-2.5">
                <span aria-hidden="true" className="h-4 w-4 rounded-full" style={{ background: x.color }} />
                {x.label}: {fraccion(p.partes[x.k] / total)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {p.lo_bueno && <Linea titulo="Lo bueno" texto={p.lo_bueno} />}
      {p.sugerencia && <Linea titulo="Una idea" texto={p.sugerencia} />}
      {p.aviso && <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-[17px] leading-relaxed text-aviso-texto">{p.aviso}</p>}
    </section>
  );
}
// En palabras: es un cálculo a ojo, no un porcentaje exacto.
function fraccion(x: number) {
  if (x < 0.05) return "nada";
  if (x < 0.18) return "poquito";
  if (x < 0.3) return "un cuarto";
  if (x < 0.42) return "un tercio";
  if (x < 0.56) return "la mitad";
  if (x < 0.7) return "más de la mitad";
  if (x < 0.9) return "casi todo";
  return "todo";
}
function Linea({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div>
      <h2 className="m-0 font-sans text-base font-bold text-verde-profundo">{titulo}</h2>
      <p className="m-0 mt-0.5 text-[17px] leading-relaxed text-tinta">{texto}</p>
    </div>
  );
}

function Despues({ patientId, vos }: { patientId: string; vos: boolean }) {
  const [comida, setComida] = useState<Comida>(comidaDeLaHora());
  const [listo, setListo] = useState(false);
  return (
    <div className="grid gap-4 rounded-[28px] border border-borde bg-white p-5">
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 p-0 text-[17px] font-semibold text-tinta">¿Qué comida fue?</legend>
        <div className="flex flex-wrap gap-2">
          {COMIDAS.map((c) => (
            <button key={c.id} type="button" aria-pressed={comida === c.id} onClick={() => { setComida(c.id); setListo(false); }} className={`min-h-12 rounded-full border-[1.5px] px-5 font-sans text-base font-semibold cursor-pointer ${comida === c.id ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde bg-white text-tinta"}`}>
              {c.label}
            </button>
          ))}
        </div>
      </fieldset>
      {listo ? <p role="status" className="m-0 rounded-2xl bg-fila-fria px-4 py-3 text-[17px] font-semibold text-tinta">Listo. Si algo no quedó bien, se cambia en Mi menú.</p> : <FotoPlato key={comida} patientId={patientId} comida={comida} vos={vos} onListo={() => setListo(true)} />}
    </div>
  );
}
