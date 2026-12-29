import { useState, type ReactNode } from "react";
import { BotonesCita } from "../../components/nutricion/BotonesCita";
import { FilaQueAbre, Gota, TRAZO, cajaLista, deMeta } from "../../components/nutricion/Fila";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { rutaNutricion } from "../../lib/areas";
import { sinCortarHora, textoCita } from "../../lib/cita";
import { aFecha } from "../../lib/menuNutricion";
import { fraseResumen } from "../../lib/tableroNutricion";
import { nombrePila } from "../../lib/sesiones";
import { useCuidados } from "../../lib/useCuidados";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal } from "../../lib/useNutricion";
import { useResumenesNutricion, type ResumenNutricion } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";

// «De tu nutricionista»: todo lo que indicó, en un solo lugar. Su frase en la
// portada; la alergia primero; los objetivos en dibujos; la próxima cita como
// la hoja de un calendario; al cocinar (con el botón para mandárselo a quien
// cocina) y en la mesa; y, plegado, el resumen de la consulta.
export function Indicaciones({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const nombre = nombrePila(paciente?.nombre);
  const c = useCuidados(paciente?.id);
  const { data: resumenes } = useResumenesNutricion(paciente?.id);
  const [copiado, setCopiado] = useState(false);
  if (!paciente) return null;
  const aprobados = (resumenes ?? []).filter((r) => r.estado === "aprobado");
  const texto = [`Indicaciones de alimentación${vos || !nombre ? "" : ` de ${nombre}`}`, c.alergias.length ? `Alergia: ${c.alergias.join(", ")}. No darle, ni como ingrediente.` : "", ...c.textura, c.indicaciones ?? ""].filter(Boolean).join("\n");
  async function enviar() {
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
      }
    } catch {
      // Se cerró el menú de compartir.
    }
  }
  const frase = fraseResumen(aprobados[0]?.contenido);
  const alCocinar = [...c.textura, ...(c.indicaciones ? [c.indicaciones] : [])];
  const enLaMesa = [...(c.nota ? [c.nota] : []), ...c.notas];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5.5">
      <div>
        <BotonVolver respaldo={rutaNutricion("mediciones", participante)} className="mb-1" />
        <header className="relative overflow-hidden rounded-[28px] px-5 py-6 text-white sm:px-7 sm:py-8" style={{ backgroundImage: "var(--caja-marca)" }}>
          <span aria-hidden="true" className="absolute -right-12 -top-14 h-48 w-48 rounded-[50%_14%_50%_50%] bg-white/[0.08]" />
          <span aria-hidden="true" className="absolute -bottom-16 left-1/3 h-36 w-36 rounded-full bg-mostaza-vital/15" />
          <div className="relative flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <h1 className={`m-0 font-normal ${frase ? "font-sans text-base font-semibold text-[#f9e3b6]" : "font-serif text-titulo leading-tight"}`}>De tu nutricionista</h1>
              {frase && <p className="m-0 mt-1.5 font-serif text-[27px] leading-tight sm:text-titulo">{frase}</p>}
              {frase && <p className="m-0 mt-2.5 text-base text-white/85">{fechaDe(aprobados[0])}</p>}
            </div>
            <Canasta />
          </div>
        </header>
      </div>

      {c.alergias.length > 0 && (
        <div className="flex items-center gap-4 rounded-caja bg-alerta px-4.5 py-4 text-lectura leading-snug text-alerta-texto">
          <Gota lado={52} colores={{ background: "#fff", color: "currentColor" }}><path d="M12 4 3.5 19h17L12 4ZM12 10v4M12 16.6h.01" /></Gota>
          <p className="m-0 min-w-0">
            <strong className="block text-tarjeta">Alergia: {c.alergias.join(", ")}</strong>
            {vos ? "No lo comas, ni como ingrediente." : "No darle, ni como ingrediente."}
          </p>
        </div>
      )}

      {c.metas.length > 0 && (
        <section aria-labelledby="objetivos">
          <h2 id="objetivos" className={titulo}>Objetivos</h2>
          <ul className={`m-0 mt-3 grid list-none grid-cols-2 gap-3 p-0 max-[339px]:grid-cols-1 ${c.metas.length > 2 ? "sm:grid-cols-3" : ""}`}>
            {c.metas.map((m) => (
              <li key={m} className="grid content-start gap-3 rounded-caja bg-white p-4 text-lectura font-semibold leading-snug text-tinta ring-1 ring-borde max-sm:last:odd:col-span-full max-sm:last:odd:flex max-sm:last:odd:items-center">
                <Gota lado={54} colores={deMeta(m).colores}>{deMeta(m).trazo}</Gota>
                {m}
              </li>
            ))}
          </ul>
        </section>
      )}

      {c.cita && (
        <section aria-labelledby="cita" className="flex items-center gap-4.5 rounded-caja bg-white p-4.5 ring-1 ring-borde">
          <HojaCita iso={c.cita.fecha} />
          <div className="min-w-0">
            <h2 id="cita" className="m-0 font-sans text-base font-semibold text-verde-profundo">Próxima cita</h2>
            <p className="m-0 mb-2.5 text-lectura font-semibold leading-snug text-tinta">{sinCortarHora(textoCita(c.cita, hoyLocal()))}</p>
            <BotonesCita cita={c.cita} nombre={paciente.nombre} />
          </div>
        </section>
      )}

      {(alCocinar.length > 0 || c.paraCocinar) && (
        <Parte id="cocinar" nombre="Al cocinar" trazo={TRAZO.olla} colores={{ background: "#f8dfd2", color: "#8a3f2b" }} lineas={alCocinar}>
          {c.paraCocinar && (
            <Button fullWidth onClick={() => void enviar()}>
              <span className="inline-flex items-center gap-2.5">
                {!copiado && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 15V4M8 7.5 12 3.5l4 4M6 11H4.5v9.5h15V11H18" />
                  </svg>
                )}
                {copiado ? "✓ Copiado" : "Enviar a quien cocina"}
              </span>
            </Button>
          )}
        </Parte>
      )}
      <span role="status" className="sr-only">{copiado ? "Indicaciones copiadas" : ""}</span>

      {enLaMesa.length > 0 && <Parte id="mesa" nombre="En la mesa" trazo={TRAZO.mesa} colores={{ background: "#e6efdd", color: "#3f6238" }} lineas={enLaMesa} />}

      {!c.hay && !frase && !c.cita && <p className="m-0 text-lectura leading-relaxed text-tinta-suave">Todavía no hay indicaciones.</p>}

      {aprobados.length > 0 && (
        <ul className={cajaLista}>
          <FilaQueAbre titulo="Resumen de la consulta" detalle={fechaDe(aprobados[0])} icono={TRAZO.hoja}>
            <Resumen r={aprobados[0]} />
            {!participante && aprobados.length > 1 && (
              <details className="mt-3">
                <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-verde-profundo">Anteriores</summary>
                <div className="mt-2 grid gap-5">
                  {aprobados.slice(1).map((r) => (
                    <div key={r.id} className="grid gap-2">
                      <p className="m-0 text-base font-semibold text-tinta-suave">{fechaDe(r)}</p>
                      <Resumen r={r} />
                    </div>
                  ))}
                </div>
              </details>
            )}
          </FilaQueAbre>
        </ul>
      )}
    </div>
  );
}

const titulo = "m-0 font-serif text-seccion font-normal leading-tight text-tinta";

// Una lista de indicaciones, con su dibujo.
function Parte({ id, nombre, trazo, colores, lineas, children }: { id: string; nombre: string; trazo: ReactNode; colores: { background: string; color: string }; lineas: string[]; children?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-4 rounded-caja bg-white p-4.5 ring-1 ring-borde">
      <div className="flex items-center gap-3.5">
        <Gota lado={54} colores={colores}>{trazo}</Gota>
        <h2 id={id} className={titulo}>{nombre}</h2>
      </div>
      {lineas.length > 0 && (
        <ul className="m-0 grid list-none gap-3 p-0 text-lectura leading-snug text-tinta">
          {lineas.map((x) => (
            <li key={x} className="flex gap-3">
              <span aria-hidden="true" className="mt-1.5 h-3 w-3 shrink-0 rounded-[22%_50%_50%_50%]" style={{ background: colores.color }} />
              <span className="min-w-0 whitespace-pre-line">{x}</span>
            </li>
          ))}
        </ul>
      )}
      {children}
    </section>
  );
}

// El día de la cita, como la hoja de un calendario.
function HojaCita({ iso }: { iso: string }) {
  const parte = (o: Intl.DateTimeFormatOptions) => aFecha(iso).toLocaleDateString("es-CR", o).replace(".", "");
  return (
    <div aria-hidden="true" className="w-17 shrink-0 self-start overflow-hidden rounded-2xl bg-fila-fria text-center ring-1 ring-borde">
      <span className="block bg-verde-profundo py-1 text-base font-semibold leading-tight text-white first-letter:uppercase">{parte({ month: "short" }).slice(0, 3)}</span>
      <span className="block pb-1.5 pt-1 font-serif text-[32px] leading-none text-tinta">{parte({ day: "numeric" })}</span>
    </div>
  );
}

// Una canasta con fruta y verdura, para la portada.
function Canasta() {
  return (
    <span aria-hidden="true" className="inline-flex h-24 w-24 shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] bg-[#fdf6e3] max-[374px]:h-19 max-[374px]:w-19 sm:h-30 sm:w-30">
      <svg viewBox="0 0 100 100" className="h-[84%] w-[84%]" fill="none" stroke="#1f3338" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M31 50c-4-14 2-26 8-30 5 5 8 18 3 30" fill="#a9c49f" />
        <path d="M37 26v22" stroke="#4d7245" strokeWidth="2.2" />
        <circle cx="54" cy="41" r="13" fill="#c0664f" />
        <path d="M54 29c0-4 2-7 5-9" />
        <path d="M58 24c4-4 9-4 12-2-2 5-8 6-12 2Z" fill="#a9c49f" />
        <circle cx="70" cy="45" r="9.5" fill="#e8b857" />
        <path d="M18 51h64l-7 27a6 6 0 0 1-6 4H31a6 6 0 0 1-6-4Z" fill="#d9a75a" />
        <path d="M22 62h56M26 72h48M40 52l3 29M60 52l-3 29" stroke="#7a5418" strokeWidth="2.2" />
      </svg>
    </span>
  );
}

const fechaDe = (r: ResumenNutricion) => new Date(r.aprobado_en ?? r.created_at).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
function Resumen({ r }: { r: ResumenNutricion }): ReactNode {
  const partes = [["Hoy", r.contenido.estado], ["Lo que cambió", r.contenido.cambios], ["Lo que sigue", r.contenido.siguiente]].filter(([, t]) => t?.trim());
  return (
    <>
      <dl className="m-0 grid gap-3">
        {partes.map(([k, t]) => (
          <div key={k}>
            <dt className="text-base font-semibold text-verde-profundo">{k}</dt>
            <dd className="m-0 mt-0.5 whitespace-pre-line text-lectura leading-relaxed text-tinta">{t}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 mt-3 text-base text-tinta-suave">{r.con_ia ? "Con IA, aprobado por tu nutricionista." : "Escrito por tu nutricionista."}</p>
    </>
  );
}
