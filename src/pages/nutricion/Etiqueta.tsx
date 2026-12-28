import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { EtiquetaDibujo, Medidor } from "../../components/nutricion/EtiquetaDibujo";
import { rutaNutricion } from "../../lib/areas";
import { fotoChica } from "../../lib/fotoChica";
import {
  comparar,
  conCorreccion,
  conPotasio,
  fraseAzucar,
  fraseSodio,
  juzgarAzucar,
  juzgarSodio,
  leido,
  numero,
  par,
  primeroAzucar,
  soloLeer,
  type Nutriente,
  type PerfilEtiqueta,
  type ValoresEtiqueta,
} from "../../lib/etiqueta";
import { useMyPatient } from "../../lib/useMyPatient";
import { pedirNutricionIA } from "../../lib/useNutricion";
import { useBorrarEtiqueta, useCorregirEtiqueta, useEtiquetas, type EtiquetaLeida } from "../../lib/useNutricionArea";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";

// «Leer una etiqueta»: una foto de la tabla nutricional y dos respuestas, sal
// y azúcar. Lo principal es comparar dos productos, que es lo que se decide en
// el supermercado. El número leído se ve siempre y se puede corregir. El
// color sale de reglas fijas (_shared/etiqueta.ts), no de la IA.

const enlace = "min-h-11 border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer disabled:opacity-50";

export function Etiqueta({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  if (!paciente) return null;
  return (
    <div className="grid gap-5">
      <div>
        <BotonVolver respaldo={rutaNutricion("ayuda", participante)} />
        <h1 className="m-0 mt-1 text-center font-sans text-[20px] font-bold leading-tight text-tinta">Leer una etiqueta</h1>
      </div>
      <PermisoCocina>
        <Leer key={paciente.id} patientId={paciente.id} />
      </PermisoCocina>
    </div>
  );
}

function Leer({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const { data: perfil, isPending, isError } = usePerfilRecursos(patientId);
  const f = perfil?.nutricion;
  const { data: anteriores } = useEtiquetas(patientId);
  const tabla = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLInputElement>(null);
  const titulo = useRef<HTMLDivElement>(null);
  // Lo nuevo se lee desde el principio, sin quedar detrás del encabezado.
  const alPrincipio = () =>
    requestAnimationFrame(() => {
      titulo.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  const [vista, setVista] = useState<EtiquetaLeida | null>(null);
  // El primero, cuando se está comparando.
  const [primero, setPrimero] = useState<EtiquetaLeida | null>(null);
  const [cargando, setCargando] = useState<"tabla" | "ingredientes" | null>(null);
  const [aviso, setAviso] = useState("");

  async function leer(file: File | undefined, que: "tabla" | "ingredientes") {
    if (!file || (que === "ingredientes" && !vista)) return;
    setCargando(que);
    setAviso("");
    try {
      const foto = await fotoChica(file, 2048);
      const r = await pedirNutricionIA(que === "tabla" ? { accion: "etiqueta", patientId, foto } : { accion: "etiqueta_ingredientes", patientId, etiquetaId: vista!.id, foto });
      if (r.estado === "ok" && r.etiqueta) {
        setVista(r.etiqueta);
        void qc.invalidateQueries({ queryKey: ["etiquetas", patientId] });
        alPrincipio();
      } else setAviso(r.aviso ?? "No pude leer la foto. Probá de nuevo.");
    } catch {
      setAviso("No pude abrir esa foto. Probá con otra.");
    } finally {
      setCargando(null);
    }
  }
  // Sin saber sus indicaciones no se opina de un producto.
  if (isPending) return <p className="m-0 text-base text-tinta-suave">Cargando…</p>;
  if (isError) return <p role="alert" className="m-0 text-[17px] text-alerta-texto">No pudimos revisar sus indicaciones. Revisá tu conexión y probá de nuevo.</p>;

  const guardados = (anteriores ?? []).filter((x) => x.id !== vista?.id && x.id !== primero?.id);
  const abrir = (x: EtiquetaLeida) => {
    setAviso("");
    setVista(x);
    alPrincipio();
  };
  const esperandoSegundo = !!primero && !vista;

  return (
    <div className="grid gap-6">
      {!vista && (
        <div className="grid gap-4">
          <EtiquetaDibujo mirando={cargando === "tabla"} className="mx-auto max-w-[340px]" />
          <p role="status" className="m-0 mx-auto max-w-[440px] text-center font-serif text-[24px] leading-snug text-tinta">
            {cargando ? "Estoy leyendo los números…" : aviso || (esperandoSegundo ? "Ahora mostrame el otro producto." : "Mostrame el cuadro de los números. Casi siempre está atrás del paquete.")}
          </p>
          {esperandoSegundo && <p className="m-0 text-center text-base text-tinta-suave">El primero: {primero.producto ?? "sin nombre"}.</p>}
        </div>
      )}

      {vista && (
        <div ref={titulo} tabIndex={-1} className="se-abre grid gap-6 focus:outline-none">
          {primero ? (
            <Comparar a={primero} b={vista} f={f} onVer={(x) => { setPrimero(null); abrir(x); }} />
          ) : (
            <Resultado key={vista.id} e={vista} f={f} onCambio={setVista} leyendo={cargando === "ingredientes"} onIngredientes={() => lista.current?.click()} />
          )}
          {(cargando || aviso) && (
            <p role="status" className="m-0 text-center font-serif text-[21px] leading-snug text-tinta">{cargando ? "Estoy leyendo…" : aviso}</p>
          )}
        </div>
      )}

      <input ref={tabla} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Foto de la tabla nutricional" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; void leer(x, "tabla"); }} />
      <input ref={lista} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Foto de los ingredientes" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; void leer(x, "ingredientes"); }} />

      <div className="grid gap-3">
        {!vista ? (
          <Button fullWidth onClick={() => tabla.current?.click()} disabled={!!cargando}>{cargando ? "Leyendo…" : "Sacar la foto"}</Button>
        ) : (
          <>
            {!primero && (
              <Button fullWidth disabled={!!cargando} onClick={() => { setPrimero(vista); setVista(null); setAviso(""); }}>
                Comparar con otro
              </Button>
            )}
            <Button fullWidth variant={primero ? "primary" : "secondary"} disabled={!!cargando} onClick={() => { setPrimero(null); setVista(null); setAviso(""); }}>
              Leer otra etiqueta
            </Button>
          </>
        )}
        {esperandoSegundo && (
          <button type="button" className={`${enlace} justify-self-center`} disabled={!!cargando} onClick={() => { setVista(primero); setPrimero(null); setAviso(""); }}>
            Cancelar la comparación
          </button>
        )}
      </div>

      {!cargando && (!vista || !primero) && guardados.length > 0 && <Anteriores patientId={patientId} lista={guardados.slice(0, 6)} f={f} comparando={esperandoSegundo} onAbrir={abrir} />}

      <p className="m-0 text-center text-base leading-relaxed text-tinta-suave">La foto no se guarda; los números los ve también la nutricionista. No la uses para saber si algo tiene un ingrediente que da alergia.</p>
    </div>
  );
}

function Resultado({ e, f, onCambio, leyendo, onIngredientes }: { e: EtiquetaLeida; f?: PerfilEtiqueta | null; onCambio: (e: EtiquetaLeida) => void; leyendo: boolean; onIngredientes: () => void }) {
  const v = e.valores;
  const s = juzgarSodio(v);
  const a = juzgarAzucar(v);
  const nAzucar: Nutriente = v.datos.azucar_anadida_g ? "azucar_anadida_g" : "azucar_total_g";
  const partes = [
    <Parte key="sal" titulo={fraseSodio(s, f).titulo} consejo={fraseSodio(s, f).consejo} nivel={s.nivel}>
      <Numero e={e} n="sodio_mg" onCambio={onCambio} pedirPorcion={s.motivo === "falta_porcion"} />
    </Parte>,
    <Parte key="azucar" titulo={fraseAzucar(a, f).titulo} consejo={fraseAzucar(a, f).consejo} nivel={a.nivel}>
      <Numero e={e} n={nAzucar} onCambio={onCambio} pedirPorcion={a.motivo === "falta_porcion" && s.motivo !== "falta_porcion"} />
      {a.motivo === "faltan_ingredientes" && (
        <Button dense variant="secondary" className="justify-self-start" onClick={onIngredientes} disabled={leyendo}>
          {leyendo ? "Leyendo…" : "Sacar foto de los ingredientes"}
        </Button>
      )}
      {f?.diabetes && (
        <div className="grid gap-1 border-t border-borde pt-3">
          <Numero e={e} n="carbohidratos_g" onCambio={onCambio} />
          <p className="m-0 text-[17px] leading-relaxed text-tinta">Aunque diga «sin azúcar», los carbohidratos también suben el azúcar en la sangre.</p>
        </div>
      )}
    </Parte>,
  ];
  if (primeroAzucar(f)) partes.reverse();
  return (
    <section aria-label="Lo que dice la etiqueta" className="grid gap-5">
      {e.producto && <p className="m-0 text-[17px] font-semibold text-verde-profundo">{e.producto}</p>}
      {soloLeer(f) && <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-[17px] leading-relaxed text-tinta">Por su alimentación para los riñones, la sal y el azúcar no alcanzan para saber si le conviene. Preguntale a la nutricionista antes de llevarlo.</p>}
      {conPotasio(v, e.producto) && <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-[17px] leading-relaxed text-tinta">Puede tener sal de potasio. Con un problema de los riñones o medicinas para la presión, consultá antes de usarlo.</p>}
      <div className="grid gap-5 [&>*+*]:border-t [&>*+*]:border-borde [&>*+*]:pt-5">{partes}</div>
    </section>
  );
}

function Parte({ titulo, consejo, nivel, children }: { titulo: string; consejo: string | null; nivel: "poca" | "algo" | "mucha" | null; children: ReactNode }) {
  return (
    <div className="grid gap-2.5">
      <div className="grid gap-2">
        {nivel && <Medidor nivel={nivel} />}
        <h2 className="m-0 font-serif text-[32px] font-normal leading-[1.1] text-tinta">{titulo}</h2>
      </div>
      {consejo && <p className="m-0 text-[18px] leading-relaxed text-tinta">{consejo}</p>}
      {children}
    </div>
  );
}

// El número como está en la etiqueta, para compararlo con el paquete en la
// mano y corregirlo si se leyó mal.
function Numero({ e, n, onCambio, pedirPorcion = false }: { e: EtiquetaLeida; n: Nutriente; onCambio: (e: EtiquetaLeida) => void; pedirPorcion?: boolean }) {
  const corregir = useCorregirEtiqueta();
  const [editar, setEditar] = useState(false);
  const [texto, setTexto] = useState("");
  const dato = leido(e.valores, n);
  const guardar = (valores: ValoresEtiqueta) =>
    corregir.mutate(
      { id: e.id, patientId: e.patient_id, valores, producto: e.producto },
      { onSuccess: () => { setEditar(false); setTexto(""); onCambio({ ...e, valores, corregida: true }); } },
    );
  const enviar = (ev: FormEvent) => {
    ev.preventDefault();
    const x = Number(texto.trim().replace(",", "."));
    if (!texto.trim() || !Number.isFinite(x) || x < 0) return;
    if (pedirPorcion) {
      if (x > 0) guardar({ ...e.valores, porcion: { cantidad: x, unidad: e.valores.bebida ? "ml" : "g" } });
    } else guardar(conCorreccion(e.valores, n, x));
  };
  const unidad = e.valores.bebida ? "mililitros" : "gramos";
  return (
    <div className="grid gap-2">
      <p className="m-0 flex flex-wrap items-center gap-x-4 text-[17px] leading-relaxed text-tinta-suave">
        <span>{dato ? `Leí ${dato.texto}.` : n === "sodio_mg" ? "La etiqueta no dice cuánto sodio tiene." : n === "carbohidratos_g" ? "No pude leer los carbohidratos." : "La etiqueta no dice cuánta azúcar tiene."}</span>
        {dato && !editar && !pedirPorcion && (
          <button type="button" className={enlace} onClick={() => setEditar(true)}>
            No dice eso
          </button>
        )}
      </p>
      {(editar || pedirPorcion) && (
        <form onSubmit={enviar} className="se-abre grid gap-2">
          <label className="grid gap-1.5 text-base font-semibold text-tinta">
            {pedirPorcion ? `¿De cuántos ${unidad} es la porción?` : `¿Cuánto dice, ${dato!.base}? (${dato!.unidad})`}
            <input inputMode="decimal" value={texto} onChange={(x) => setTexto(x.target.value)} className="min-h-12 w-full max-w-[220px] rounded-2xl border-[1.5px] border-borde-control bg-white px-4 font-sans text-[18px] font-normal text-tinta" />
          </label>
          <div className="flex items-center gap-5">
            <button type="submit" disabled={!texto.trim() || corregir.isPending} className="min-h-12 rounded-full border-0 bg-verde-profundo px-6 font-sans text-base font-semibold text-white cursor-pointer disabled:opacity-50">
              {corregir.isPending ? "Guardando…" : "Guardar"}
            </button>
            {!pedirPorcion && <button type="button" className={enlace} onClick={() => setEditar(false)}>Cancelar</button>}
          </div>
          {corregir.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
        </form>
      )}
    </div>
  );
}

function Comparar({ a, b, f, onVer }: { a: EtiquetaLeida; b: EtiquetaLeida; f?: PerfilEtiqueta | null; onVer: (e: EtiquetaLeida) => void }) {
  const c = comparar(a.valores, b.valores, f);
  const lee = soloLeer(f);
  const nombre = { a: a.producto ?? "El primero", b: b.producto ?? "El segundo" };
  const que = { sal: "sal", azucar: "azúcar" };
  const filas = (["sodio_mg", "azucar_anadida_g", "azucar_total_g"] as const)
    .map((n) => ({ n, p: par(a.valores, b.valores, n) }))
    .filter((x) => x.p);
  const gana = lee ? null : c.gana;
  const titulo = lee
    ? "Preguntale a la nutricionista cuál llevar"
    : gana
      ? `Llevá el ${gana === "a" ? "primero" : "segundo"}`
      : c.motivo === "parecidos"
        ? "Son casi iguales"
        : "No los puedo comparar";
  const frase = lee
    ? "Por su alimentación para los riñones, la sal y el azúcar no alcanzan para decidir."
    : gana
      ? `Tiene menos ${que[c.por!]}.${c.ojo ? ` Eso sí: tiene más ${que[c.ojo]} que el otro.` : ""}`
      : c.motivo === "parecidos"
        ? "En sal y azúcar da lo mismo: llevá el que más les guste."
        : `A una de las etiquetas le falta ${primeroAzucar(f) ? "el azúcar" : "el sodio"} o el tamaño de la porción.`;
  const ROTULO = { sodio_mg: "Sodio (mg)", azucar_anadida_g: "Azúcar añadida (g)", azucar_total_g: "Azúcar total (g)" };
  return (
    <section aria-labelledby="gana" className="grid gap-5">
      <div className="grid gap-2">
        <h2 id="gana" className="m-0 font-serif text-[34px] font-normal leading-[1.1] text-tinta">{titulo}</h2>
        {gana && (gana === "a" ? a : b).producto && <p className="m-0 text-[19px] font-semibold text-verde-profundo">{(gana === "a" ? a : b).producto}</p>}
        <p className="m-0 text-[18px] leading-relaxed text-tinta">{frase}</p>
      </div>
      <table className="w-full table-fixed border-collapse text-[17px] text-tinta">
        <caption className="pb-2 text-left text-base text-tinta-suave">Cuánto tienen por cada 100 {a.valores.bebida && b.valores.bebida ? "ml" : "g"}</caption>
        <thead>
          <tr className="border-b border-borde align-bottom">
            <td className="w-[34%]" />
            {(["a", "b"] as const).map((k) => (
              <th key={k} scope="col" className={`break-words px-2 pb-2 text-left text-base leading-snug ${gana === k ? "font-bold" : "font-semibold text-tinta-suave"}`}>
                {nombre[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map(({ n, p }) => (
            <tr key={n} className="border-b border-borde">
              <th scope="row" className="py-3 pr-2 text-left text-base font-semibold leading-snug">{ROTULO[n]}</th>
              <td className="px-2 font-serif text-[24px]">{numero(p!.a)}</td>
              <td className="px-2 font-serif text-[24px]">{numero(p!.b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="m-0 flex flex-wrap gap-x-6">
        <button type="button" className={enlace} onClick={() => onVer(a)}>Ver el primero</button>
        <button type="button" className={enlace} onClick={() => onVer(b)}>Ver el segundo</button>
      </p>
    </section>
  );
}

function Anteriores({ patientId, lista, f, comparando, onAbrir }: { patientId: string; lista: EtiquetaLeida[]; f?: PerfilEtiqueta | null; comparando: boolean; onAbrir: (e: EtiquetaLeida) => void }) {
  const borrar = useBorrarEtiqueta(patientId);
  return (
    <section aria-labelledby="leidas" className="grid gap-1">
      <h2 id="leidas" className="m-0 font-serif text-[25px] font-normal leading-tight text-tinta">{comparando ? "O elegí uno que ya leíste" : "Las que ya leíste"}</h2>
      <ul className="m-0 grid list-none divide-y divide-borde p-0">
        {lista.map((x) => {
          const azucar = primeroAzucar(f);
          const j = azucar ? juzgarAzucar(x.valores) : juzgarSodio(x.valores);
          const fecha = new Date(x.created_at).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
          return (
            <li key={x.id} className="flex items-center gap-2">
              <button type="button" onClick={() => onAbrir(x)} className="flex min-h-[64px] min-w-0 flex-1 items-center justify-between gap-3 border-0 bg-transparent p-0 py-2 text-left font-sans text-tinta cursor-pointer">
                <span className="min-w-0">
                  <span className="block text-[17px] font-semibold leading-snug">{x.producto ?? "Producto sin nombre"}</span>
                  <span className="block text-base text-tinta-suave">{(azucar ? fraseAzucar(j, f) : fraseSodio(j, f)).titulo} · {fecha}</span>
                </span>
                {j.nivel && <Medidor nivel={j.nivel} tam={16} />}
              </button>
              {!comparando && (
                <button type="button" aria-label={`Quitar ${x.producto ?? "producto sin nombre"}, del ${fecha}`} disabled={borrar.isPending} onClick={() => borrar.mutate(x.id)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-transparent text-tinta-suave cursor-pointer hover:bg-seccion-fria">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="m4 4 10 10M14 4 4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {borrar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo quitar. Probá de nuevo.</p>}
    </section>
  );
}
