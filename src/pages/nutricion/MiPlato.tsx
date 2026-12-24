import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { ClaraAvatar } from "../../components/clara/ClaraAvatar";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { PARTES, PlatoServido, fraccion } from "../../components/nutricion/Plato";
import { rutaNutricion } from "../../lib/areas";
import { fotoChica } from "../../lib/fotoChica";
import { useMyPatient } from "../../lib/useMyPatient";
import { pedirNutricionIA, type RespuestaIA } from "../../lib/useNutricion";

// «Mirar mi plato»: antes de comer, una foto; Clara dice qué ve, cómo está
// repartido (el mismo plato dibujado se llena) y una sola idea, según el
// perfil de la persona. No se muestran calorías (el estimado lo ve la
// nutricionista en la ficha).

type Plato = NonNullable<RespuestaIA["plato"]>;

export function MiPlato({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  if (!paciente) return null;
  return (
    <div className="grid gap-4">
      <div>
        <BotonVolver respaldo={rutaNutricion("ayuda", participante)} />
        <h1 className="m-0 mt-1 text-center font-sans text-[20px] font-bold leading-tight text-tinta">Mirar mi plato</h1>
      </div>
      <PermisoCocina>
        <Mirar patientId={paciente.id} />
      </PermisoCocina>
    </div>
  );
}

function Mirar({ patientId }: { patientId: string }) {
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
  const total = plato ? PARTES.reduce((s, x) => s + (plato.partes[x.k] ?? 0), 0) : 0;
  return (
    <div className="grid gap-5">
      <div className="mx-auto w-full max-w-[400px]">
        <PlatoServido partes={plato?.partes} mirando={cargando} />
      </div>

      {!plato && (
        <p role="status" className="m-0 mx-auto max-w-[420px] text-center font-serif text-[24px] leading-snug text-tinta">
          {cargando ? "Estoy mirando el plato…" : aviso || "Mostrame el plato servido, desde arriba y con buena luz."}
        </p>
      )}

      {plato && (
        <section aria-label="Lo que vio Clara" className="se-abre grid gap-5">
          {plato.alergias.length > 0 && (
            <p role="alert" className="m-0 rounded-2xl bg-alerta px-4 py-3 text-[17px] font-semibold text-alerta-texto">
              Ojo: puede tener {plato.alergias.join(", ")}, y hay una alergia anotada. No lo sirvas sin confirmarlo.
            </p>
          )}
          {total > 0 && (
            <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0 text-center">
              {PARTES.map((x) => (
                <li key={x.k} className="grid content-start justify-items-center gap-1">
                  <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full" style={{ background: x.color }} />
                  <span className="text-base leading-tight text-tinta-suave">{x.label}</span>
                  <span className="font-serif text-[20px] leading-tight text-tinta">{fraccion(plato.partes[x.k] / total)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-start gap-3 border-t border-borde pt-5">
            <span className="mt-0.5 shrink-0"><ClaraAvatar tam={40} /></span>
            <div className="grid min-w-0 gap-2">
              <span className="sr-only">Clara dice:</span>
              {plato.sugerencia && <p className="m-0 font-serif text-[24px] leading-snug text-tinta">{plato.sugerencia}</p>}
              {plato.lo_bueno && <p className="m-0 text-[17px] leading-relaxed text-tinta">{plato.lo_bueno}</p>}
              {plato.aviso && <p className="m-0 text-[17px] leading-relaxed text-tinta">{plato.aviso}</p>}
              <p className="m-0 text-base leading-relaxed text-tinta-suave">Veo {plato.alimentos.join(", ")}.</p>
            </div>
          </div>
        </section>
      )}

      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Foto del plato servido" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void mirar(f); }} />
      <Button fullWidth variant={plato ? "secondary" : "primary"} onClick={() => input.current?.click()} disabled={cargando}>
        {cargando ? "Mirando…" : plato ? "Mirar otro plato" : "Sacar la foto"}
      </Button>
      <p className="m-0 text-center text-base leading-relaxed text-tinta-suave">La foto no se guarda. Clara puede equivocarse: no la uses para saber si algo tiene un ingrediente que da alergia.</p>
    </div>
  );
}
