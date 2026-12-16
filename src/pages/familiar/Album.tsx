import { useState } from "react";
import { Link } from "react-router-dom";
import { useMyPatient } from "../../lib/useMyPatient";
import { useAudioRecuerdo, useBorrarRecuerdo, useRecuerdos, type Recuerdo } from "../../lib/recuerdos";
import { nombrePila } from "../../lib/sesiones";
import { BotonVolver } from "../../components/ui/BotonVolver";

// El álbum: lo que la persona contó en las actividades (escrito o con su
// voz), de lo más nuevo a lo más viejo. Solo lo ve la familia.
export function Album() {
  const { data: myPatient, isPending: cargandoPaciente } = useMyPatient();
  const { data, isPending } = useRecuerdos(myPatient?.id);
  const borrar = useBorrarRecuerdo(myPatient?.id);
  const cargando = cargandoPaciente || (!!myPatient && isPending);
  const lista = data ?? [];
  const nombre = nombrePila(myPatient?.nombre);

  const porMes = new Map<string, Recuerdo[]>();
  for (const r of lista) {
    const mes = new Date(r.created_at).toLocaleDateString("es-CR", { month: "long", year: "numeric" });
    porMes.set(mes, [...(porMes.get(mes) ?? []), r]);
  }

  return (
    <div>
      <BotonVolver respaldo="/app/plan" className="mb-1" />
      <h1 className="font-serif font-normal text-[26px] leading-tight m-0 text-tinta">{nombre ? `El álbum de ${nombre}` : "El álbum"}</h1>
      <p className="m-0 mt-1 mb-6 text-base text-tinta-suave">
        {cargando ? "Cargando…" : lista.length ? "Lo que contó en las actividades. Solo lo ve la familia." : "Todavía no hay nada guardado."}
      </p>
      {!cargando && !lista.length && (
        <p className="m-0 rounded-2xl bg-white border border-borde px-4 py-4 text-base leading-snug text-tinta">
          Al final de las actividades para conversar, pueden guardar algo que contó: escrito o con su voz. Va a aparecer acá.{" "}
          <Link to="/app/plan" className="font-semibold text-verde-profundo">
            Ver Mi semana
          </Link>
        </p>
      )}
      <div className="grid gap-6">
        {[...porMes.entries()].map(([mes, rs]) => (
          <section key={mes} aria-label={mes}>
            <h2 className="m-0 mb-2.5 text-[14px] tracking-[0.14em] uppercase font-semibold text-tinta-suave first-letter:uppercase">{mes}</h2>
            <ul className="m-0 p-0 list-none grid gap-3">
              {rs.map((r) => (
                <TarjetaRecuerdo key={r.id} r={r} onBorrar={() => borrar(r)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function TarjetaRecuerdo({ r, onBorrar }: { r: Recuerdo; onBorrar: () => Promise<void> }) {
  const { data: audio } = useAudioRecuerdo(r.audio_path);
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState(false);
  const fecha = new Date(r.created_at).toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" });
  return (
    <li className="rounded-[22px] bg-white border border-borde px-4 py-4">
      <p className="m-0 text-[14px] text-tinta-suave first-letter:uppercase">{fecha}</p>
      <p className="m-0 mt-0.5 font-semibold text-[17px] text-tinta">{r.titulo}</p>
      {r.salieron.length > 0 && (
        <ul className="m-0 mt-3 p-0 list-none flex flex-wrap gap-2" aria-label="De qué hablaron">
          {r.salieron.map((x) => (
            <li key={x} className="rounded-2xl bg-campo px-3 py-1 font-serif text-[16px] text-tinta">
              {x}
            </li>
          ))}
        </ul>
      )}
      {r.texto && <p className="m-0 mt-3 font-serif italic text-[19px] leading-snug text-tinta">«{r.texto}»</p>}
      {r.audio_path && (
        <div className="mt-3">
          <p className="m-0 mb-1.5 text-[15px] font-semibold text-tinta">Con su voz</p>
          {audio ? <audio controls preload="none" src={audio} className="w-full" /> : <p className="m-0 text-[15px] text-tinta-suave">Cargando…</p>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {confirmar ? (
          <>
            <span className="text-[15px] text-tinta">¿Lo borramos del álbum?</span>
            <button
              type="button"
              onClick={() => onBorrar().catch(() => setError(true))}
              className="min-h-11 px-4 rounded-full border-0 bg-alerta text-alerta-texto font-semibold cursor-pointer"
            >
              Sí, borrar
            </button>
            <button type="button" onClick={() => setConfirmar(false)} className="min-h-11 px-4 rounded-full border-[1.5px] border-borde bg-white text-tinta font-semibold cursor-pointer">
              No
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmar(true)} className="min-h-11 px-1 border-0 bg-transparent text-[15px] text-tinta-suave underline decoration-dotted cursor-pointer">
            Borrar
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="m-0 mt-2 text-[15px] text-alerta-texto">
          No se pudo borrar. Probá de nuevo.
        </p>
      )}
    </li>
  );
}
