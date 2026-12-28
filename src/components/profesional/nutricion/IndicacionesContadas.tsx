import { useState } from "react";
import { usePerfilRecursos } from "../../../lib/usePerfilRecursos";
import { useRevisarIndicacion } from "../../../lib/useNutricionArea";
import { campo, seccion, titulo, type Aviso } from "./estilos";

// Lo que la familia contó en el cuestionario y falta confirmar. Mientras
// tanto la app ya lo respeta (SQL: nutricion_efectiva); acá la clínica decide
// si aplica. La presión alta y la diabetes de los antecedentes se muestran
// como dato: no marcan nada solas.

type Answers = Record<string, unknown>;
const lista = (x: unknown) => (Array.isArray(x) ? (x as string[]) : []);
const ALERGENOS: [string, string][] = [["pescado", "Pescado o mariscos"], ["frutos_secos", "Maní o frutos secos"], ["huevo", "Huevo"], ["leche", "Leche"]];
const SIGNOS: Record<string, string> = { tose: "tose al comer", atraganta: "se atraganta", alimento_no_pasa: "siente que no pasa bien", voz_cambia: "le cambia la voz" };
const CLAVES: Record<string, { nombre: string; mientras: string }> = {
  alergia: { nombre: "Alergia o intolerancia", mientras: "La IA no propone comidas." },
  renal: { nombre: "Alimentación renal", mientras: "La IA no propone comidas." },
  restriccion_liquidos: { nombre: "Restricción de líquidos", mientras: "La IA no propone comidas y no hay meta de agua." },
  textura: { nombre: "Dificultad para tragar o textura modificada", mientras: "La IA no propone comidas." },
  diabetes: { nombre: "Diabetes", mientras: "La IA ya la respeta." },
  baja_sal: { nombre: "Baja en sal", mientras: "La IA ya la respeta." },
  sin_gluten: { nombre: "Sin gluten", mientras: "La IA ya la respeta." },
};

export function IndicacionesContadas({ patientId, answers, onAviso }: { patientId: string; answers: Answers | null; onAviso?: Aviso }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const revisar = useRevisarIndicacion();
  const a = answers ?? {};
  const pend = perfil?.porConfirmar ?? [];
  const nut = perfil?.nutricion;
  const ant = lista(a.antecedentes_medicos);
  const datos = perfil
    ? [
        ant.includes("presion_alta") && !nut?.sodio && !pend.includes("baja_sal") && !nut?.revisadas?.baja_sal && { clave: "baja_sal", texto: "Tiene presión alta en sus antecedentes y no está marcada la dieta baja en sal.", boton: "Marcar baja en sal" },
        ant.includes("diabetes") && !nut?.diabetes && !pend.includes("diabetes") && !nut?.revisadas?.diabetes && { clave: "diabetes", texto: "Tiene diabetes en sus antecedentes y no está marcada en su alimentación.", boton: "Marcar diabetes" },
      ].flatMap((x) => (x ? [x] : []))
    : [];
  if (!pend.length && !datos.length) return null;
  const decidir = (clave: string, aplica: boolean, alergias?: string[]) =>
    revisar.mutate({ patientId, clave, aplica, alergias }, { onSuccess: () => onAviso?.(aplica ? "Indicación confirmada." : "Listo: no se aplica."), onError: (e) => onAviso?.((e as Error).message, true) });
  return (
    <section className={seccion} aria-labelledby="contadas">
      <div>
        <h3 id="contadas" className={titulo}>Lo que contó la familia</h3>
        {pend.length > 0 && <p className="m-0 mt-0.5 text-[14px] text-tinta-suave">Viene del cuestionario y falta tu confirmación. Mientras tanto se aplica lo más prudente.</p>}
      </div>
      <ul className="m-0 grid list-none gap-2.5 p-0">
        {pend.map((k) =>
          k === "alergia" ? (
            <Alergia key={k} contadas={lista(a.alergias_alimentarias)} otra={String(a.alergias_alimentarias_otra ?? "")} ocupado={revisar.isPending} onDecidir={(si, al) => decidir(k, si, al)} />
          ) : (
            <Fila key={k} nombre={CLAVES[k]?.nombre ?? k} detalle={k === "textura" ? lista(a.dificultades_alimentacion).flatMap((x) => (SIGNOS[x] ? [SIGNOS[x]] : [])).join(", ") : ""} mientras={CLAVES[k]?.mientras ?? ""} nota={k === "textura" ? "Al confirmar, cargá la textura en Planificar → Perfil para recursos." : ""}>
              <Botones ocupado={revisar.isPending} nombre={CLAVES[k]?.nombre ?? k} onSi={() => decidir(k, true)} onNo={() => decidir(k, false)} />
            </Fila>
          ),
        )}
        {datos.map((d) => (
          <li key={d.clave} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-borde px-4 py-3 text-[14.5px] text-tinta">
            <span className="min-w-0 flex-1 basis-[240px]">{d.texto} Vos decidís si aplica.</span>
            <Botones ocupado={revisar.isPending} nombre={d.boton} si={d.boton} onSi={() => decidir(d.clave, true)} onNo={() => decidir(d.clave, false)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Fila({ nombre, detalle, mientras, nota, children }: { nombre: string; detalle: string; mientras: string; nota?: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-aviso px-4 py-3 text-[14.5px]">
      <span className="min-w-0 flex-1 basis-[240px] text-tinta">
        <strong className="font-semibold">{nombre}</strong>
        {detalle ? `: ${detalle}` : ""}
        <span className="block text-aviso-texto">Mientras tanto: {mientras} {nota}</span>
      </span>
      {children}
    </li>
  );
}
const btn = "inline-flex min-h-10 items-center rounded-full border-[1.5px] px-4 font-sans text-[14px] font-semibold cursor-pointer disabled:opacity-50";
function Botones({ ocupado, nombre, si = "Confirmar", desactivarSi = false, onSi, onNo }: { ocupado: boolean; nombre: string; si?: string; desactivarSi?: boolean; onSi: () => void; onNo: () => void }) {
  return (
    <span className="flex flex-wrap gap-2">
      <button type="button" disabled={ocupado || desactivarSi} aria-label={si === "Confirmar" ? `Confirmar: ${nombre}` : undefined} onClick={onSi} className={`${btn} border-verde-profundo bg-verde-profundo text-white`}>{si}</button>
      <button type="button" disabled={ocupado} aria-label={`No aplica: ${nombre}`} onClick={onNo} className={`${btn} border-borde-control bg-white text-tinta`}>No aplica</button>
    </span>
  );
}

function Alergia({ contadas, otra, ocupado, onDecidir }: { contadas: string[]; otra: string; ocupado: boolean; onDecidir: (aplica: boolean, alergias?: string[]) => void }) {
  const [sel, setSel] = useState(() => contadas.filter((x) => ALERGENOS.some(([k]) => k === x)));
  const [texto, setTexto] = useState(otra);
  const todas = [...sel, ...texto.split(",").map((x) => x.trim()).filter((x) => x.length >= 3)];
  return (
    <li className="grid gap-3 rounded-2xl bg-aviso px-4 py-3 text-[14.5px] text-tinta">
      <span>
        <strong className="font-semibold">{CLAVES.alergia.nombre}</strong>
        {contadas.length || otra ? "" : ": no dijeron a qué"}
        <span className="block text-aviso-texto">Mientras tanto: {CLAVES.alergia.mientras}</span>
      </span>
      <fieldset className="m-0 flex flex-wrap gap-x-5 gap-y-2 border-0 p-0">
        <legend className="mb-1 p-0 text-[14px] font-semibold">¿A qué?</legend>
        {ALERGENOS.map(([k, l]) => (
          <label key={k} className="flex min-h-8 cursor-pointer items-center gap-2">
            <input type="checkbox" checked={sel.includes(k)} onChange={(e) => setSel(e.target.checked ? [...sel, k] : sel.filter((x) => x !== k))} />
            {l}
          </label>
        ))}
      </fieldset>
      <label className="grid gap-1 text-[14px] font-semibold">
        Otros alimentos, separados por coma
        <input value={texto} maxLength={200} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: fresa, kiwi" className={`${campo} max-w-[420px]`} />
      </label>
      <Botones ocupado={ocupado} nombre={CLAVES.alergia.nombre} desactivarSi={!todas.length} onSi={() => onDecidir(true, todas)} onNo={() => onDecidir(false)} />
    </li>
  );
}
