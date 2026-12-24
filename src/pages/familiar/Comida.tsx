import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMyPatient } from "../../lib/useMyPatient";
import { nombrePila } from "../../lib/sesiones";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { CuantoComio, Vasos, comidaDeLaHora } from "../../components/familiar/ComidaHoy";
import { ClaraAvatar } from "../../components/clara/ClaraAvatar";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { fotoChica } from "../../lib/fotoChica";
import { rutaHerramienta } from "../../lib/herramientas";
import { useParaMi } from "../../lib/useParaMi";
import { COMIDAS, tocaMedir, type Comida as TipoComida } from "../../lib/nutricion";
import { hoyLocal, pedirNutricionIA, useNutricionPersona, useRegistrarIngesta, useRegistrarMedida } from "../../lib/useNutricion";

// «Comida y agua» (evaluación de nutrición, 2026-12-23): la pantalla para
// anotar. Se abre desde el recordatorio del teléfono o desde Herramientas.
// El agua y las comidas de hoy, las medidas del mes y qué mirar como
// cuidador. Las ideas de cocina, el menú y las compras están en La cocina
// de Clara. La familia nunca ve puntajes.

const seccion = "grid gap-3 rounded-3xl border border-borde bg-white p-5";
const h2 = "m-0 font-serif font-normal text-[22px] leading-tight text-tinta";
const campo = "min-h-12 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[17px] text-tinta";
const fecha = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "long" });

export function Comida({ participante = false }: { participante?: boolean }) {
  const { data: paciente, isPending } = useMyPatient();
  const nombre = nombrePila(paciente?.nombre);
  const paraMi = useParaMi();
  const vos = participante || paraMi;

  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [paciente?.id]);

  if (isPending) return <p className="m-0 text-base text-tinta-tenue">Cargando…</p>;
  if (!paciente) return null;

  return (
    <div className="grid gap-5">
      <div>
        <BotonVolver respaldo={participante ? "/app/participante/hoy" : "/app/hoy"} className="mb-1" />
        <h1 className="m-0 font-serif font-normal text-[30px] leading-tight text-tinta">Comida y agua{nombre && !vos ? ` de ${nombre}` : ""}</h1>
        <p className="m-0 mt-1 text-[17px] leading-relaxed text-tinta-suave">Un toque y listo. La nutricionista del programa lo ve para acompañarles mejor.</p>
      </div>

      <section className={seccion} aria-labelledby="agua">
        <h2 id="agua" className={h2}>Agua de hoy</h2>
        <p className="m-0 text-base text-tinta-suave">Un toque por cada vaso (agua, refresco natural, sopa o café cuentan). {vos ? "Poquito y seguido, sin esperar a tener sed." : "Ofrecé poquito y seguido, sin esperar a que pida."}</p>
        <Vasos patientId={paciente.id} large={participante} />
      </section>

      <ComidasDeHoy patientId={paciente.id} vos={vos} large={participante} />
      <Link to={rutaHerramienta("cocina", participante)} className="flex items-center gap-4 rounded-3xl border border-[#ecd9ae] bg-aviso px-5 py-4 text-tinta no-underline hover:border-mostaza-vital">
        <ClaraAvatar tam={40} />
        <span className="min-w-0 flex-1">
          <span className="block text-[18px] font-semibold">¿Qué hacemos de comer?</span>
          <span className="block text-base text-tinta-suave">Clara te da ideas con lo que hay en casa</span>
        </span>
        <span aria-hidden="true" className="text-[22px] text-verde-profundo">›</span>
      </Link>
      <Medidas patientId={paciente.id} nombre={vos ? null : nombre} />
      {!participante && <GuiaCuidador nombre={nombre} />}
    </div>
  );
}

function ComidasDeHoy({ patientId, vos, large }: { patientId: string; vos: boolean; large: boolean }) {
  const { data } = useNutricionPersona(patientId);
  // La cena casi siempre pasa después del recordatorio: hasta el mediodía
  // se puede anotar la de anoche, si quedó pendiente.
  const ayer = hoyLocal(new Date(Date.now() - 86_400_000));
  const [faltabaCena, setFaltabaCena] = useState<boolean | null>(null);
  useEffect(() => {
    if (data && faltabaCena === null) setFaltabaCena(!data.ingesta.some((i) => i.fecha === ayer && i.comida === "cena"));
  }, [data, faltabaCena, ayer]);
  const ahora = comidaDeLaHora();
  const orden: TipoComida[] = ["desayuno", "almuerzo", "cena"];
  const hasta = orden.slice(0, orden.indexOf(ahora) + 1).reverse();
  const [foto, setFoto] = useState<TipoComida | null>(null);
  return (
    <section className={seccion} aria-labelledby="comidas">
      <h2 id="comidas" className={h2}>Comidas de hoy</h2>
      <p className="m-0 text-base text-tinta-suave">Tocá cuánto {vos ? "comiste" : "comió"}. Si es menos de la mitad varios días seguidos, la nutricionista se va a fijar.</p>
      {hasta.map((c) => (
        <div key={c} className="grid gap-2 border-t border-borde pt-3 first:border-0 first:pt-0">
          <CuantoComio patientId={patientId} comida={c} vos={vos} large={large} />
          <button type="button" onClick={() => setFoto(foto === c ? null : c)} className="justify-self-start border-0 bg-transparent p-0 font-sans text-[15px] font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer">
            {foto === c ? "Cerrar la foto" : "O sacá una foto del plato"}
          </button>
          {foto === c && <FotoPlato patientId={patientId} comida={c} onListo={() => setFoto(null)} />}
        </div>
      ))}
      {ahora !== "cena" && faltabaCena && (
        <div className="border-t border-borde pt-3">
          <CuantoComio patientId={patientId} comida="cena" fecha={ayer} vos={vos} large={large} />
        </div>
      )}
    </section>
  );
}

function FotoPlato({ patientId, comida, onListo }: { patientId: string; comida: TipoComida; onListo: () => void }) {
  const registrar = useRegistrarIngesta();
  const [estado, setEstado] = useState<{ cargando?: boolean; aviso?: string; porcion?: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  async function elegir(f: File | undefined) {
    if (!f) return;
    setEstado({ cargando: true });
    const r = await pedirNutricionIA({ accion: "plato", patientId, foto: await fotoChica(f) });
    if (r.estado === "ok" && typeof r.porcion === "number") setEstado({ porcion: r.porcion });
    else setEstado({ aviso: r.aviso ?? "No pudimos ver la foto. Tocá cuánto comió arriba." });
  }
  const label = COMIDAS.find((c) => c.id === comida)!.label.toLowerCase();
  return (
    <PermisoCocina>
      <div className="grid gap-2 rounded-2xl bg-campo px-4 py-3">
        <p className="m-0 text-[15px] text-tinta-suave">Sacá la foto del plato cuando termine de comer. La foto no se guarda.</p>
        <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => void elegir(e.target.files?.[0])} aria-label={`Foto del plato del ${label}`} />
        <Button dense variant="secondary" onClick={() => input.current?.click()} disabled={estado?.cargando}>
          {estado?.cargando ? "Mirando la foto…" : "Sacar la foto"}
        </Button>
        {estado?.aviso && <p className="m-0 text-[15px] text-aviso-texto">{estado.aviso}</p>}
        {estado?.porcion != null && (
          <div className="grid gap-2">
            <p className="m-0 text-base text-tinta">
              Parece que comió <strong>{estado.porcion === 0 ? "casi nada" : estado.porcion === 100 ? "todo" : `${estado.porcion === 25 ? "un cuarto" : estado.porcion === 50 ? "la mitad" : "casi todo"}`}</strong>. ¿Es así?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button dense onClick={() => registrar.mutate({ patientId, fecha: hoyLocal(), comida, porcion: estado.porcion!, origen: "foto" }, { onSuccess: onListo })}>
                Sí, anotarlo
              </Button>
              <Button dense variant="secondary" onClick={onListo}>
                No, lo marco yo
              </Button>
            </div>
          </div>
        )}
      </div>
    </PermisoCocina>
  );
}

function Medidas({ patientId, nombre }: { patientId: string; nombre: string | null }) {
  const { data } = useNutricionPersona(patientId);
  const registrar = useRegistrarMedida();
  const [peso, setPeso] = useState("");
  const [pant, setPant] = useState("");
  const [listo, setListo] = useState(false);
  const [guia, setGuia] = useState(false);
  const medidas = data?.medidas ?? [];
  const toca = tocaMedir(medidas, hoyLocal());
  const ult = medidas[0];
  const n = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : null);
  const p = n(peso);
  const c = n(pant);
  const fueraDeRango = (p != null && (!(p >= 25) || p > 250)) || (c != null && (!(c >= 15) || c > 60));

  return (
    <section id="medidas" className={seccion} aria-labelledby="medidas-t">
      <h2 id="medidas-t" className={h2}>Medidas del mes</h2>
      <p className="m-0 text-base text-tinta-suave">
        Una vez al mes, el peso y la medida de la pantorrilla{nombre ? ` de ${nombre}` : ""}. Así la nutricionista ve a tiempo si está bajando de peso.
        {ult ? ` La última vez fue el ${fecha(ult.fecha)}.` : ""}
      </p>
      {listo ? (
        <p className="m-0 rounded-2xl bg-verde-tenue px-4 py-3 text-base font-semibold text-tinta" role="status">¡Listo! Quedaron anotadas.</p>
      ) : !toca ? (
        <p className="m-0 text-base text-tinta">Este mes ya están anotadas. Volvé a medir el mes que viene.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-base font-semibold text-tinta">
              Peso en kilos
              <input inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="Ej.: 62,5" className={campo} />
            </label>
            <label className="grid gap-1 text-base font-semibold text-tinta">
              Pantorrilla en centímetros
              <input inputMode="decimal" value={pant} onChange={(e) => setPant(e.target.value)} placeholder="Ej.: 32" className={campo} />
            </label>
          </div>
          <button type="button" onClick={() => setGuia(!guia)} aria-expanded={guia} className="justify-self-start border-0 bg-transparent p-0 font-sans text-[15px] font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer">
            Cómo medir
          </button>
          {guia && (
            <ol className="m-0 grid gap-1.5 rounded-2xl bg-campo py-3 pl-9 pr-4 text-[15px] leading-snug text-tinta">
              <li>Pesala en la mañana, antes de desayunar, con ropa liviana y sin zapatos. Usá siempre la misma pesa.</li>
              <li>Para la pantorrilla, que se siente con el pie apoyado en el suelo y la pierna relajada, en ángulo recto.</li>
              <li>Con una cinta de costura, rodeá la parte más ancha de la pantorrilla izquierda, sin apretar.</li>
              <li>Medí dos veces y anotá la más grande.</li>
            </ol>
          )}
          {fueraDeRango && <p className="m-0 text-[15px] text-aviso-texto">Revisá los números: el peso va entre 25 y 250 kilos y la pantorrilla entre 15 y 60 centímetros.</p>}
          {registrar.isError && <p className="m-0 text-[15px] text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
          <Button onClick={() => registrar.mutate({ patientId, peso: p, pantorrilla: c }, { onSuccess: () => setListo(true) })} disabled={registrar.isPending || fueraDeRango || (p == null && c == null)}>
            {registrar.isPending ? "Guardando…" : "Anotar"}
          </Button>
        </>
      )}
    </section>
  );
}

// Guía para quien cuida: señales de alarma (punto 21).
function GuiaCuidador({ nombre }: { nombre: string | null }) {
  const quien = nombre ?? "la persona que acompañás";
  const bloques: { titulo: string; items: string[]; urgente?: string }[] = [
    {
      titulo: "Al tragar",
      items: ["Tose o se atraganta mientras come o toma algo.", "La voz le suena mojada o ronca después de comer.", "Guarda comida en la boca o tarda mucho en tragar.", "Le dan fiebres o infecciones del pecho seguidas."],
      urgente: "Si se atraganta y no puede respirar, toser ni hablar, llamá al 9-1-1.",
    },
    {
      titulo: "Falta de agua",
      items: ["Boca y labios muy secos.", "Orina poco o muy oscura.", "Está más confundido, mareado o débil que de costumbre.", "Hace mucho calor o tiene diarrea o vómitos."],
    },
    {
      titulo: "Poco apetito o pérdida de peso",
      items: ["Deja la mitad del plato o más varios días seguidos.", "La ropa le queda floja o bajó de peso sin proponérselo.", "Se salta comidas o se le olvida comer.", "Le duele la boca o le molestan los dientes o la prótesis."],
    },
  ];
  return (
    <section className={seccion} aria-labelledby="guia">
      <h2 id="guia" className={h2}>Qué mirar como cuidador</h2>
      <p className="m-0 text-base text-tinta-suave">Si notás algo de esto en {quien}, contale al equipo por WhatsApp o en la próxima consulta.</p>
      {bloques.map((b) => (
        <details key={b.titulo} className="rounded-2xl bg-campo px-4 py-3">
          <summary className="min-h-8 cursor-pointer text-[17px] font-semibold text-tinta">{b.titulo}</summary>
          <ul className="m-0 mt-2 grid gap-1 pl-5 text-base text-tinta">
            {b.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {b.urgente && <p className="m-0 mt-2 font-semibold text-alerta-texto">{b.urgente}</p>}
        </details>
      ))}
    </section>
  );
}
