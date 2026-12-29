import { useState } from "react";
import { avisoBreve } from "../../lib/avisoBreve";
import { leerPeso } from "../../lib/nutricion";
import { useRegistrarMedida } from "../../lib/useNutricion";

// El peso del mes, en el mismo aviso de la campana: un número y listo.
export function PesoDelMes({ patientId, pregunta }: { patientId: string; pregunta: string }) {
  const registrar = useRegistrarMedida();
  const [peso, setPeso] = useState("");
  const [mal, setMal] = useState(false);
  return (
    <form
      className="mt-2 grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const p = leerPeso(peso);
        setMal(p == null);
        if (p != null) registrar.mutate({ patientId, peso: p, pantorrilla: null }, { onSuccess: () => avisoBreve("Peso anotado.") });
      }}
    >
      <div className="flex items-center gap-2">
        <input aria-label={`${pregunta} En kilos`} aria-invalid={mal || undefined} aria-describedby={mal ? "peso-mal" : undefined} inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="62,5" className="min-h-12 w-24 rounded-campo border-[1.5px] border-borde-control bg-white px-3 font-sans text-lectura text-tinta" />
        <span aria-hidden="true" className="text-base text-tinta-suave">kg</span>
        <button type="submit" disabled={registrar.isPending} className="min-h-12 cursor-pointer rounded-full border-0 bg-verde-profundo px-5 font-sans text-base font-semibold text-white hover:bg-tinta disabled:opacity-60">
          Anotar
        </button>
      </div>
      {mal && <p id="peso-mal" role="alert" className="m-0 text-base text-alerta-texto">Revisá el número: va en kilos.</p>}
      {registrar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
    </form>
  );
}
