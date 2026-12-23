import { useEffect, useMemo, useRef, useState } from "react";
import { useMyPatient } from "../../lib/useMyPatient";
import { nombrePila } from "../../lib/sesiones";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { CuantoComio, Vasos, comidaDeLaHora } from "../../components/familiar/ComidaHoy";
import { CONSENTIMIENTOS, usePermiso, useRegistrarConsentimientos, type RolCuenta } from "../../lib/consentimientos";
import { useSession } from "../../lib/useSession";
import { COMIDAS, listaCompras, tocaMedir, type Comida as TipoComida } from "../../lib/nutricion";
import { hoyLocal, pedirNutricionIA, useMenusSemana, useNutricionPersona, useRecetasIA, useRegistrarIngesta, useRegistrarMedida, type RecetaIA } from "../../lib/useNutricion";
import { useQueryClient } from "@tanstack/react-query";

// «Comida y agua» (evaluación de nutrición, 2026-12-23): agua y comidas de
// hoy, las medidas del mes, ideas con lo que hay en la refri (IA, con
// permiso), el menú que aprobó la nutricionista, la lista de compras y qué
// mirar como cuidador. La familia nunca ve puntajes.

const seccion = "grid gap-3 rounded-3xl border border-borde bg-white p-5";
const h2 = "m-0 font-serif font-normal text-[22px] leading-tight text-tinta";
const campo = "min-h-12 rounded-xl border-[1.5px] border-borde-campo bg-white px-3 font-sans text-[17px] text-tinta";
const fecha = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "long" });

// Una foto achicada (lado mayor 1024 px, JPEG) para mandarla a la IA.
async function fotoChica(file: File): Promise<{ mime: string; base64: string }> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1024 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.8);
  return { mime: "image/jpeg", base64: url.slice(url.indexOf(",") + 1) };
}

// La lista de compras vive en este teléfono (no es un dato de salud).
const CLAVE_LISTA = (pid: string) => `lista-compras:${pid}`;
interface ListaLocal {
  recetas: { titulo: string; ingredientes: string[] }[];
  hechos: string[];
}
function useListaLocal(pid: string | undefined) {
  const [l, setL] = useState<ListaLocal>({ recetas: [], hechos: [] });
  useEffect(() => {
    if (!pid) return;
    try {
      setL(JSON.parse(localStorage.getItem(CLAVE_LISTA(pid)) ?? "") as ListaLocal);
    } catch {
      setL({ recetas: [], hechos: [] });
    }
  }, [pid]);
  const guardar = (n: ListaLocal) => {
    setL(n);
    if (pid) localStorage.setItem(CLAVE_LISTA(pid), JSON.stringify(n));
  };
  return [l, guardar] as const;
}

export function Comida({ participante = false }: { participante?: boolean }) {
  const { data: paciente, isPending } = useMyPatient();
  const nombre = nombrePila(paciente?.nombre);
  const [lista, setLista] = useListaLocal(paciente?.id);

  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [paciente?.id]);

  if (isPending) return <p className="m-0 text-base text-tinta-tenue">Cargando…</p>;
  if (!paciente) return null;

  const sumarALista = (r: { titulo: string; ingredientes: string[] }) =>
    setLista({ ...lista, recetas: [...lista.recetas.filter((x) => x.titulo !== r.titulo), r] });

  return (
    <div className="grid gap-5">
      <div>
        <BotonVolver respaldo={participante ? "/app/participante/hoy" : "/app/hoy"} className="mb-1" />
        <h1 className="m-0 font-serif font-normal text-[26px] leading-tight text-tinta">Comida y agua{nombre ? ` de ${nombre}` : ""}</h1>
        <p className="m-0 mt-1 text-base text-tinta-suave">Lo que anoten acá lo ve la nutricionista del programa para acompañarles mejor.</p>
      </div>

      <section className={seccion} aria-labelledby="agua">
        <h2 id="agua" className={h2}>Agua de hoy</h2>
        <p className="m-0 text-base text-tinta-suave">Un toque por cada vaso (agua, refresco natural, sopa o café cuentan). Ofrecé poquito y seguido, sin esperar a que pida.</p>
        <Vasos patientId={paciente.id} />
      </section>

      <ComidasDeHoy patientId={paciente.id} />
      <Medidas patientId={paciente.id} nombre={nombre} />
      <Refri patientId={paciente.id} nombre={nombre} onSumarALista={sumarALista} />
      <Menu patientId={paciente.id} onSumarALista={sumarALista} />
      <ListaCompras lista={lista} onCambiar={setLista} />
      <GuiaCuidador nombre={nombre} />
    </div>
  );
}

function ComidasDeHoy({ patientId }: { patientId: string }) {
  const ahora = comidaDeLaHora();
  const orden: TipoComida[] = ["desayuno", "almuerzo", "cena"];
  const hasta = orden.slice(0, orden.indexOf(ahora) + 1).reverse();
  const [foto, setFoto] = useState<TipoComida | null>(null);
  return (
    <section className={seccion} aria-labelledby="comidas">
      <h2 id="comidas" className={h2}>Comidas de hoy</h2>
      <p className="m-0 text-base text-tinta-suave">Tocá cuánto quedó en el plato. Si comió menos de la mitad varios días seguidos, la nutricionista se va a fijar.</p>
      {hasta.map((c) => (
        <div key={c} className="grid gap-2 border-t border-borde pt-3 first:border-0 first:pt-0">
          <CuantoComio patientId={patientId} comida={c} />
          <button type="button" onClick={() => setFoto(foto === c ? null : c)} className="justify-self-start border-0 bg-transparent p-0 font-sans text-[15px] font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer">
            {foto === c ? "Cerrar la foto" : "O sacá una foto del plato"}
          </button>
          {foto === c && <FotoPlato patientId={patientId} comida={c} onListo={() => setFoto(null)} />}
        </div>
      ))}
    </section>
  );
}

function PermisoCocina({ children }: { children: React.ReactNode }) {
  const { permitido, cargando } = usePermiso("ia_cocina");
  const session = useSession();
  const rol = (session.status === "authed" ? session.profile.role : "familiar") as RolCuenta;
  const registrar = useRegistrarConsentimientos();
  const [ver, setVer] = useState(false);
  const def = CONSENTIMIENTOS.find((c) => c.tipo === "ia_cocina")!;
  if (cargando) return null;
  if (permitido) return <>{children}</>;
  return (
    <div className="grid gap-2 rounded-2xl bg-campo px-4 py-3">
      <p className="m-0 text-base text-tinta">{def.resumen}</p>
      {ver ? (
        <p className="m-0 text-[15px] leading-relaxed text-tinta-suave">{def.texto(rol)}</p>
      ) : (
        <button type="button" onClick={() => setVer(true)} className="justify-self-start border-0 bg-transparent p-0 font-sans text-[15px] font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer">
          Qué datos usa y dónde se procesan
        </button>
      )}
      <Button dense onClick={() => registrar.mutate({ rol, decisiones: { ia_cocina: true } })} disabled={registrar.isPending}>
        {registrar.isPending ? "Guardando…" : "Activar las ideas con IA"}
      </Button>
      {registrar.isError && <p className="m-0 text-[15px] text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
    </div>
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

function Refri({ patientId, nombre, onSumarALista }: { patientId: string; nombre: string | null; onSumarALista: (r: { titulo: string; ingredientes: string[] }) => void }) {
  const qc = useQueryClient();
  const { data: pedidos } = useRecetasIA(patientId);
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<{ cargando?: boolean; aviso?: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const ultimo = (pedidos ?? []).find((p) => p.estado === "mostrada");

  async function pedir(foto?: File) {
    const ingredientes = texto.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    if (!foto && !ingredientes.length) return;
    setEstado({ cargando: true });
    const r = await pedirNutricionIA({ accion: "refri", patientId, ingredientes, foto: foto ? await fotoChica(foto) : undefined });
    setEstado(r.estado === "ok" ? null : { aviso: r.aviso ?? "No pudimos preparar ideas. Probá de nuevo en un rato." });
    if (r.estado === "ok") setTexto("");
    void qc.invalidateQueries({ queryKey: ["recetas-ia", patientId] });
  }

  return (
    <section className={seccion} aria-labelledby="refri">
      <h2 id="refri" className={h2}>¿Qué hay en la refri?</h2>
      <p className="m-0 text-base text-tinta-suave">Contanos qué tienen o sacale una foto a la refri, y te damos ideas de comidas{nombre ? ` para ${nombre}` : ""}, cuidando sus indicaciones.</p>
      <PermisoCocina>
        <label className="grid gap-1 text-base font-semibold text-tinta">
          Lo que tienen en casa
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} placeholder="Ej.: huevos, ayote, arroz, queso tierno, plátano maduro" className={`${campo} py-2`} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button dense onClick={() => void pedir()} disabled={estado?.cargando || !texto.trim()}>
            {estado?.cargando ? "Pensando ideas…" : "Darme ideas"}
          </Button>
          <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => void pedir(e.target.files?.[0])} aria-label="Foto de la refri" />
          <Button dense variant="secondary" onClick={() => input.current?.click()} disabled={estado?.cargando}>
            Con una foto
          </Button>
        </div>
        {estado?.aviso && <p className="m-0 text-[15px] text-aviso-texto" role="status">{estado.aviso}</p>}
        {ultimo && (
          <div className="grid gap-3">
            <p className="m-0 text-[14px] text-tinta-tenue">
              Ideas del {fecha(ultimo.created_at)}
              {ultimo.revision === "bien" ? " · revisadas por la nutricionista" : ""}
            </p>
            {ultimo.revision === "corregir" && ultimo.comentario && (
              <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-[15px] text-aviso-texto">
                <strong>La nutricionista dice:</strong> {ultimo.comentario}
              </p>
            )}
            {ultimo.recetas.map((r, i) => (
              <TarjetaReceta key={i} r={r} onSumarALista={onSumarALista} />
            ))}
          </div>
        )}
      </PermisoCocina>
    </section>
  );
}

function TarjetaReceta({ r, onSumarALista }: { r: RecetaIA; onSumarALista: (r: { titulo: string; ingredientes: string[] }) => void }) {
  const [abierta, setAbierta] = useState(false);
  const [sumada, setSumada] = useState(false);
  return (
    <article className="grid gap-2 rounded-2xl border border-borde px-4 py-3">
      <h3 className="m-0 text-[18px] font-semibold text-tinta">{r.titulo}</h3>
      <p className="m-0 text-[15px] text-tinta-suave">{r.porque}</p>
      {abierta && (
        <div className="grid gap-2 text-base text-tinta">
          <div>
            <p className="m-0 font-semibold">Alistarse</p>
            <ul className="m-0 pl-5">{r.alistarse.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
          <div>
            <p className="m-0 font-semibold">Manos a la obra</p>
            <ol className="m-0 pl-5">{r.pasos.map((x, i) => <li key={i}>{x}</li>)}</ol>
          </div>
          {r.textura && <p className="m-0 rounded-xl bg-campo px-3 py-2 text-[15px]"><strong>Para su textura:</strong> {r.textura}</p>}
          <div>
            <p className="m-0 font-semibold">Cómo nos fue</p>
            <p className="m-0">{r.como_nos_fue}</p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setAbierta(!abierta)} aria-expanded={abierta} className="min-h-11 border-0 bg-transparent p-0 font-sans text-[15px] font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer">
          {abierta ? "Cerrar" : "Ver la receta"}
        </button>
        <button
          type="button"
          disabled={sumada}
          onClick={() => {
            onSumarALista({ titulo: r.titulo, ingredientes: r.ingredientes });
            setSumada(true);
          }}
          className="min-h-11 border-0 bg-transparent p-0 font-sans text-[15px] font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer disabled:no-underline disabled:text-tinta-tenue"
        >
          {sumada ? "En la lista de compras" : "Sumar a la lista de compras"}
        </button>
      </div>
    </article>
  );
}

function Menu({ patientId, onSumarALista }: { patientId: string; onSumarALista: (r: { titulo: string; ingredientes: string[] }) => void }) {
  const { data } = useMenusSemana(patientId);
  const m = (data ?? []).find((x) => x.estado === "aprobado");
  if (!m) return null;
  const compras = (m.contenido as { compras?: string[] }).compras ?? [];
  return (
    <section className={seccion} aria-labelledby="menu">
      <h2 id="menu" className={h2}>Menú de la semana</h2>
      <p className="m-0 text-base text-tinta-suave">Lo preparó la nutricionista para la semana del {fecha(m.semana)}. Es una guía: cambiá lo que necesiten.</p>
      {m.nota && <p className="m-0 rounded-2xl bg-campo px-4 py-3 text-base text-tinta">«{m.nota}»</p>}
      <ul className="m-0 grid list-none gap-2 p-0">
        {m.contenido.dias.map((d, i) => (
          <li key={i} className="rounded-2xl border border-borde px-4 py-3 text-base text-tinta">
            <p className="m-0 font-semibold">{d.dia}</p>
            <p className="m-0"><span className="text-tinta-tenue">Desayuno:</span> {d.desayuno}</p>
            <p className="m-0"><span className="text-tinta-tenue">Almuerzo:</span> {d.almuerzo}</p>
            <p className="m-0"><span className="text-tinta-tenue">Cena:</span> {d.cena}</p>
          </li>
        ))}
      </ul>
      {compras.length > 0 && (
        <Button dense variant="secondary" onClick={() => onSumarALista({ titulo: "Menú de la semana", ingredientes: compras })}>
          Sumar las compras del menú a la lista
        </Button>
      )}
    </section>
  );
}

function ListaCompras({ lista, onCambiar }: { lista: ListaLocal; onCambiar: (l: ListaLocal) => void }) {
  const items = useMemo(() => listaCompras(lista.recetas), [lista.recetas]);
  if (!items.length) return null;
  const marcar = (item: string) => onCambiar({ ...lista, hechos: lista.hechos.includes(item) ? lista.hechos.filter((x) => x !== item) : [...lista.hechos, item] });
  return (
    <section className={seccion} aria-labelledby="compras">
      <h2 id="compras" className={h2}>Lista de compras</h2>
      <ul className="m-0 grid list-none gap-1 p-0">
        {items.map((it) => (
          <li key={it.item}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-tinta">
              <input type="checkbox" checked={lista.hechos.includes(it.item)} onChange={() => marcar(it.item)} className="h-5 w-5 accent-[#3f6a70]" />
              <span className={lista.hechos.includes(it.item) ? "text-tinta-tenue line-through" : ""}>{it.item}</span>
              <span className="text-[13px] text-tinta-tenue">· {it.para.join(", ")}</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onCambiar({ recetas: [], hechos: [] })} className="justify-self-start border-0 bg-transparent p-0 font-sans text-[15px] font-semibold text-tinta-tenue underline decoration-dotted underline-offset-4 cursor-pointer">
        Vaciar la lista
      </button>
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
