import { NIVELES_AYUDA, type Ayuda } from "../../lib/desempeno";
import { NIVELES_ESFUERZO, type Esfuerzo } from "../../lib/esfuerzo";
import { Suspense, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { ExtrasInteractiva } from "../../lib/actividades/contrato";
import { cuandoParar } from "../../lib/bloquesGerontogimnasia";
import { moduloLabelFamilia } from "../../lib/modulos";
import { LIBRE, cuidadosQueAplican, nombrePila, esDesafio, opcionDe, opcionesSegun, plantilla, puedeSeguir, valorLista, valorUno, type Escena, type Opcion, type PasoGuia } from "../../lib/sesiones";
import type { NombreIcono } from "../../lib/sesiones/iconos";
import { Icono } from "./Icono";
import { lecturaDisponible, leerEnVoz } from "../../lib/voz";
import { MaterialDeApoyo } from "../ui/ResourceDetailView";
import { Ceja, Marca, NivelTitulo, Nota, Pie, Titulo } from "./comun";
import { IconoActividad } from "../actividad/IconoActividad";
import { BloqueoGrupo, EnGrupo, LEER_CADA_PANTALLA, useSesion, useTam } from "./contexto";
import { Colores, DescansoEntre, Objetos, Orientacion, Reaccion, Reto } from "./EscenasGer";
import { Antes, Cartas, ManosLibres, Musica, Recuerdo } from "./EscenasCasa";
import { Alistarse, ComoNosFue, ConConsigna, Juntos } from "./TresPantallas";
import { DibujoMomento, MOMENTO } from "./Momentos";
import { MapaPartes } from "./Partes";
import { MovimientoEnBucle, VerMovimiento } from "./VideoMovimiento";
import { clipDe } from "../../lib/sesiones/clips";
import { PistaSubtitulos, conSubtitulos } from "../ui/PistaSubtitulos";
import { CalificacionFacil } from "../ui/CalificacionFacil";
import { esOpcional } from "../../lib/sesiones/preparar";
import { claraDeDificultad, dificultadDeClara } from "../../lib/actividades/nivelSugerido";

type De<T extends Escena["tipo"]> = Extract<Escena, { tipo: T }>;

// «Cuándo parar» compacto (aprobado por la clínica el 16 de noviembre de 2026):
// el texto completo se lee la primera vez y cada 30 días en este dispositivo;
// el resto de las veces, los dibujos y el texto a un toque.
const SEGURIDAD_COMPACTA = true;
const CLAVE_SEGURIDAD = "seguridad-completa-vista";
const TREINTA_DIAS = 30 * 24 * 60 * 60 * 1000;

function toca(): boolean {
  if (!SEGURIDAD_COMPACTA) return true;
  try {
    const visto = Number(localStorage.getItem(CLAVE_SEGURIDAD) ?? 0);
    if (Date.now() - visto < TREINTA_DIAS) return false;
    localStorage.setItem(CLAVE_SEGURIDAD, String(Date.now()));
    return true;
  } catch {
    // Sin almacenamiento, siempre completo.
    return true;
  }
}

// Círculo con el dibujo grande de una escena, en el color del módulo.
function Medallon({ icono, tam = "grande" }: { icono: NombreIcono; tam?: "grande" | "medio" }) {
  const { tema, large } = useSesion();
  const caja = tam === "grande" ? (large ? "w-48 h-48" : "w-40 h-40 sm:w-44 sm:h-44") : large ? "w-32 h-32" : "w-28 h-28";
  return (
    <div
      className={`${caja} shrink-0 rounded-full flex items-center justify-center shadow-[inset_0_-10px_24px_rgba(0,0,0,0.06)]`}
      style={{ background: `radial-gradient(circle at 35% 30%, #fff 0%, ${tema.claro} 75%)` }}
    >
      <Icono nombre={icono} className="w-[62%] h-[62%] text-tinta" relleno="#fff" />
    </div>
  );
}

// Grilla de tarjetas sin filas cojas: con 2 o 4 opciones, de a dos; si no,
// de a tres en pantallas anchas. La última fila queda centrada.
function Grilla({ n, children, className = "mt-5" }: { n: number; children: ReactNode[]; className?: string }) {
  const ancho = n === 2 || n === 4 ? "w-[calc(50%-5px)]" : "w-[calc(50%-5px)] sm:w-[calc(33.333%-7px)]";
  return (
    <div className={`${className} flex flex-wrap justify-center gap-2.5`}>
      {children.map((c, i) => (
        <div key={i} className={`${ancho} flex`}>
          {c}
        </div>
      ))}
    </div>
  );
}

// ─── Portada: «Así va a ser», siempre la primera pantalla ───
// Las tres partes de la actividad, qué pasa en cada una y dónde va el
// teléfono. El título y la invitación ya se vieron en el tablero (y la
// invitación vuelve en el umbral, al llamar a la persona).
export function Portada() {
  const { guion, datos, tema, leerSiempre, alternarLeer, large, participante, mapa } = useSesion();
  const t = useTam();
  return (
    <>
      <div className="flex flex-col pt-2 sm:pt-6">
        <div className="ses-sube flex items-center gap-3.5">
          <IconoActividad modulo={datos.modulo} lado={large ? 72 : 60} />
          <span className="min-w-0">
            {datos.modulo && (
              <span className={`block font-semibold ${t.ceja}`} style={{ color: tema.tinta }}>
                {moduloLabelFamilia[datos.modulo]}
              </span>
            )}
            <span className={`block font-serif leading-tight text-tinta ${large ? "text-[24px]" : "text-[21px]"}`}>{datos.titulo}</span>
          </span>
        </div>
        <div className="mt-6">
          <Titulo>Así va a ser</Titulo>
          <p className={`m-0 mt-1.5 leading-snug text-tinta-suave ${t.chico}`}>Tres partes, siempre en este orden.</p>
        </div>
        <div className="mt-4 w-full">
          <MapaPartes mapa={mapa} propia={participante} large={large} titulo={null} />
        </div>
        {guion.cuidado && (
          <p className={`m-0 mt-4 flex items-start gap-2.5 rounded-2xl bg-aviso px-4 py-3 leading-snug text-semaforo-amarillo-texto ${t.chico}`}>
            <svg className="shrink-0 mt-0.5" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 4l9 16H3z" />
              <path d="M12 10v4M12 17v.1" />
            </svg>
            {guion.cuidado}
          </p>
        )}
        {LEER_CADA_PANTALLA && lecturaDisponible && (
          <button
            type="button"
            role="switch"
            aria-checked={leerSiempre}
            onClick={alternarLeer}
            className={`mt-5 self-center inline-flex items-center gap-2.5 min-h-11 pl-3 pr-4 rounded-full border-[1.5px] font-semibold cursor-pointer transition-colors ${t.chico} ${
              leerSiempre ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta-suave"
            }`}
          >
            <span className={`relative w-9 h-5 rounded-full transition-colors ${leerSiempre ? "bg-verde-profundo" : "bg-borde-campo"}`} aria-hidden="true">
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-[left] ${leerSiempre ? "left-[18px]" : "left-0.5"}`} />
            </span>
            Leer cada pantalla en voz alta
          </button>
        )}
      </div>
      <Pie etiqueta="Empezar" solo />
    </>
  );
}

// ─── Seguridad (gerontogimnasia) ───
const SENALES: { icono: NombreIcono; texto: string }[] = [
  { icono: "dolor", texto: "Dolor nuevo" },
  { icono: "mareo", texto: "Mareo" },
  { icono: "equilibrio", texto: "Inestabilidad" },
  { icono: "cansancio", texto: "Fatiga inusual" },
  { icono: "aire", texto: "Falta de aire" },
  { icono: "confusion", texto: "Confusión o angustia" },
  { icono: "rechazo", texto: "Si no quiere seguir" },
];

export function Seguridad() {
  const { tema } = useSesion();
  const t = useTam();
  // La primera vez (y cada 30 días) las señales con dibujos; las demás, en
  // una línea, con los dibujos a un toque. Lo urgente, siempre.
  const [primera] = useState(toca);
  const [abierto, setAbierto] = useState(primera);
  const [completo, setCompleto] = useState(false);
  return (
    <>
      <Titulo>Cuándo parar</Titulo>
      {abierto ? (
        <>
          <Nota className="mt-2">Si aparece alguna de estas señales, paren.</Nota>
          <ul className="m-0 mt-5 p-0 list-none grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {SENALES.map((s, i) => (
              <li
                key={s.texto}
                className="ses-sube flex flex-col items-center gap-1.5 rounded-2xl bg-white border border-borde px-2 py-3 text-center"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <Icono nombre={s.icono} className="w-11 h-11 text-tinta" relleno={tema.relleno} />
                <span className={`font-semibold leading-tight text-tinta ${t.chico}`}>{s.texto}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className={`m-0 mt-2 leading-snug text-tinta ${t.cuerpo}`}>
            Paren si hay {SENALES.slice(0, -1).map((s) => s.texto.toLowerCase()).join(", ")}, o {SENALES[SENALES.length - 1].texto.toLowerCase()}.
          </p>
          <button type="button" onClick={() => setAbierto(true)} className="mt-2 self-start border-0 bg-transparent p-0 min-h-11 inline-flex items-center font-semibold text-verde-profundo underline decoration-dotted cursor-pointer">
            Ver las señales con dibujos
          </button>
        </>
      )}
      <div className={`mt-4 flex items-start gap-3 rounded-2xl bg-alerta border border-alerta-borde px-4 py-3.5 text-alerta-texto ${t.chico}`}>
        <Icono nombre="urgente" className="w-9 h-9 shrink-0" />
        <p className="m-0 leading-snug">
          <strong>Urgente:</strong> dolor en el pecho, desmayo, mucha falta de aire o un síntoma súbito. Pedí ayuda de inmediato.
        </p>
      </div>
      {completo ? (
        <p className={`m-0 mt-4 leading-relaxed text-tinta-suave ${t.chico}`}>{cuandoParar}</p>
      ) : (
        <button type="button" onClick={() => setCompleto(true)} className="mt-4 self-start border-0 bg-transparent p-0 min-h-11 inline-flex items-center font-semibold text-verde-profundo underline decoration-dotted cursor-pointer">
          Leer el texto completo
        </button>
      )}
      <Pie etiqueta="Entendido" />
    </>
  );
}

// ─── Preparar: tocar cada cosa cuando esté lista ───
// «Ya la hicieron antes»: ir directo al ejercicio.
function YaLaHicieron() {
  const { saltarAlTrabajo } = useSesion();
  const t = useTam();
  if (!saltarAlTrabajo) return null;
  return (
    <section className="ses-sube mb-5 rounded-[22px] border-[1.5px] border-verde-serenidad bg-verde-tenue px-4 py-4">
      <p className={`m-0 font-semibold text-verde-profundo ${t.cuerpo}`}>Ya la hicieron antes</p>
      <p className={`m-0 mt-1 text-tinta-suave ${t.chico}`}>Si ya tienen todo listo, pueden ir directo al ejercicio.</p>
      <button
        type="button"
        onClick={saltarAlTrabajo}
        className={`mt-3 min-h-12 px-5 rounded-full border-0 bg-verde-profundo text-white font-semibold cursor-pointer hover:bg-tinta ${t.chico}`}
      >
        Ir directo al ejercicio
      </button>
    </section>
  );
}

export function Preparar({ e }: { e: De<"preparar"> }) {
  const { tema, participante } = useSesion();
  const enGrupo = useContext(EnGrupo);
  const t = useTam();
  const [listos, setListos] = useState<boolean[]>(() => e.items.map(() => false));
  const opcional = e.items.map(esOpcional);
  const todos = listos.every(Boolean);
  // Lo necesario tiene que estar listo para seguir; lo opcional, no.
  const faltan = listos.filter((x, i) => !x && !opcional[i]).length;
  const hayOpcional = opcional.some(Boolean);
  const bloquear = useContext(BloqueoGrupo);
  useEffect(() => {
    bloquear?.(e.titulo, faltan > 0);
    return () => bloquear?.(e.titulo, false);
  }, [bloquear, e.titulo, faltan]);
  const regla = hayOpcional
    ? `Lo necesario, antes de empezar. Lo opcional, solo si ${participante ? "lo tenés" : "lo tienen"} a mano.`
    : "Todo es necesario antes de empezar.";
  return (
    <>
      {!enGrupo && <YaLaHicieron />}
      <Titulo>{e.titulo}</Titulo>
      <Nota className="mt-2">{e.nota ?? "Marcá cada cosa cuando esté lista."}</Nota>
      <ul className="m-0 mt-5 p-0 list-none rounded-[22px] bg-white border border-borde divide-y divide-borde-suave overflow-hidden">
        {e.items.map((it, i) => (
          <li key={it.texto}>
            <button
              type="button"
              role="checkbox"
              aria-checked={listos[i]}
              onClick={() => setListos((l) => l.map((v, k) => (k === i ? !v : v)))}
              className={`w-full flex items-center gap-3.5 px-4 py-3.5 min-h-[64px] border-0 text-left cursor-pointer transition-colors ${listos[i] ? "bg-verde-tenue" : "bg-white hover:bg-campo"}`}
            >
              <span
                className={`shrink-0 w-8 h-8 rounded-[10px] border-2 flex items-center justify-center transition-colors ${listos[i] ? "bg-verde-profundo border-verde-profundo text-white" : "bg-white border-borde-campo"}`}
                aria-hidden="true"
              >
                {listos[i] && (
                  <svg width="16" height="16" viewBox="0 0 12 12" fill="none" className="ses-marca">
                    <path d="M2.5 6.2l2.2 2.2 4.8-4.9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <Icono nombre={it.icono} className="w-10 h-10 shrink-0 text-tinta" relleno={tema.relleno} />
              <span className="flex-1 min-w-0">
                <span className={`block font-semibold leading-snug ${listos[i] ? "text-tinta-suave line-through decoration-tinta-tenue/60" : "text-tinta"} ${t.cuerpo}`}>{it.texto}</span>
                <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 font-semibold ${t.chico} ${opcional[i] ? "bg-campo text-tinta-suave" : "bg-fila-calida text-tinta"}`}>
                  {opcional[i] ? "Opcional" : "Necesario"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className={`m-0 mt-3 text-tinta-suave ${t.chico}`} aria-live="polite">
        {todos ? "¡Todo listo!" : faltan === 0 ? `Lo necesario está listo. ${regla}` : `${faltan === 1 ? "Falta 1 cosa necesaria" : `Faltan ${faltan} cosas necesarias`}. ${regla}`}
      </p>
      <Pie etiqueta="Siguiente" habilitado={faltan === 0} tono={faltan === 0 ? "principal" : "suave"} />
    </>
  );
}

// ─── Video ───
export function Video({ e }: { e: De<"video"> }) {
  const { datos, participante } = useSesion();
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      {datos.videoUrl ? (
        <video
          controls
          playsInline
          preload="metadata"
          poster={datos.posterUrl}
          src={datos.videoUrl}
          {...conSubtitulos(datos.videoUrl)}
          className="mt-5 w-full rounded-[24px] bg-tinta object-contain shadow-elevada"
          style={{ maxHeight: "58vh" }}
        >
          <PistaSubtitulos video={datos.videoUrl} />
        </video>
      ) : (
        <Nota className="mt-5">El video no está disponible ahora. {participante ? "Podés" : "Pueden"} seguir con las consignas.</Nota>
      )}
      <Pie etiqueta={participante ? "Ya lo vi" : "Ya lo vimos"} />
    </>
  );
}

// ─── Consigna: una instrucción, grande ───
export function Consigna({ e }: { e: De<"consigna"> }) {
  const { guion, respuestas } = useSesion();
  const t = useTam();
  const H = useContext(NivelTitulo);
  return (
    <>
      <div className="flex flex-col items-center text-center pt-2">
        {e.icono && (
          <div className="ses-sube">
            <Medallon icono={e.icono} />
          </div>
        )}
        {e.paso && (
          <div className="mt-6 flex items-center gap-1.5" role="img" aria-label={`Paso ${e.paso.n} de ${e.paso.de}`}>
            {Array.from({ length: e.paso.de }, (_, i) => (
              <span key={i} className={`h-2 rounded-full transition-all ${i + 1 === e.paso!.n ? "w-7 bg-tinta" : i + 1 < e.paso!.n ? "w-2 bg-tinta/50" : "w-2 bg-borde"}`} />
            ))}
          </div>
        )}
        <H className={`m-0 mt-4 mb-2 font-semibold text-tinta-tenue ${t.ceja}`}>{e.titulo}</H>
        <p className={`m-0 max-w-md font-serif leading-snug text-tinta ${t.grande}`}>{plantilla(e.texto, guion, respuestas)}</p>
        {e.nota && <Nota className="mt-3 max-w-md">{e.nota}</Nota>}
      </div>
      <Pie etiqueta={e.paso ? "Hecho" : "Siguiente"} />
    </>
  );
}

// ─── Decir: la frase para la persona, en grande ───
export function Decir({ e }: { e: De<"decir"> }) {
  const { guion, respuestas, participante, tema } = useSesion();
  const t = useTam();
  const frases = [e.frase, ...(e.otras ?? [])];
  const [i, setI] = useState(0);
  const [cuenta, setCuenta] = useState(0);
  const frase = plantilla(frases[i], guion, respuestas);
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      <div className="mt-5">
        <div className="relative rounded-[28px] rounded-tl-lg bg-white border border-borde px-6 py-6 shadow-elevada">
          {e.icono && (
            <span className="absolute -top-6 right-5 w-14 h-14 rounded-full bg-white border border-borde flex items-center justify-center" aria-hidden="true">
              <Icono nombre={e.icono} className="w-10 h-10 text-tinta" relleno={tema.relleno} />
            </span>
          )}
          {!participante && <p className={`m-0 mb-2 font-semibold ${t.ceja}`} style={{ color: tema.tinta }}>Decile</p>}
          <p key={i} className={`ses-sube m-0 font-serif leading-snug text-tinta ${t.grande}`}>
            {participante ? frase : `«${frase}»`}
          </p>
        </div>
      </div>
      {frases.length > 1 && (
        <button
          type="button"
          onClick={() => setI((k) => (k + 1) % frases.length)}
          className={`mt-4 self-start inline-flex items-center gap-2 min-h-11 px-4 rounded-full border-[1.5px] border-borde bg-white font-semibold text-tinta cursor-pointer hover:border-verde-serenidad ${t.chico}`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4" />
          </svg>
          Otra forma de preguntarle
        </button>
      )}
      {e.contar && (
        <section className="mt-5 rounded-[22px] bg-white border border-borde px-4 py-4">
          <p className={`m-0 font-semibold text-tinta ${t.cuerpo}`}>Para llevar la cuenta (opcional)</p>
          <p className={`m-0 mt-1 text-tinta-suave ${t.chico}`}>Cada vez que lo logre, tocá el botón. Es solo para festejar: no se guarda.</p>
          <div className="mt-3 flex items-center gap-4">
            <button
              type="button"
              onClick={() => setCuenta((n) => n + 1)}
              className={`min-h-14 px-5 inline-flex items-center gap-2 rounded-2xl border-0 bg-verde-profundo text-white font-semibold cursor-pointer hover:bg-tinta ${t.chico}`}
            >
              <Icono nombre="estrella" className="w-6 h-6" relleno="#f4c372" />
              {e.contar}
            </button>
            <span className={`text-tinta ${t.chico}`} aria-live="polite">
              {cuenta === 0 ? "Todavía ninguna" : (
                <>
                  Van <strong key={cuenta} className={`ses-marca inline-block font-serif font-normal ${t.grande}`}>{cuenta}</strong>
                </>
              )}
            </span>
          </div>
        </section>
      )}
      {!participante && e.nota && <Nota className="mt-4">{e.nota}</Nota>}
      <Pie etiqueta="Siguiente" />
    </>
  );
}

// Tarjeta de una opción (elegir, lista, ordenar).
function TarjetaOpcion({ o, elegida, onClick, numero, chica = false }: { o: Opcion; elegida: boolean; onClick: () => void; numero?: number; chica?: boolean }) {
  const { tema } = useSesion();
  const t = useTam();
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={onClick}
      className={`relative w-full flex flex-col items-center justify-center gap-2 rounded-[22px] border-2 px-3 text-center cursor-pointer transition-[background-color,border-color,transform] active:scale-[0.97] ${
        chica ? "py-3 min-h-[112px]" : "py-4 min-h-[132px]"
      } ${elegida ? "bg-verde-tenue border-verde-profundo shadow-[0_8px_20px_-14px_rgba(31,51,56,0.6)]" : "bg-white border-borde hover:border-verde-serenidad/60"}`}
    >
      <Icono nombre={o.icono} className={`${chica ? "w-11 h-11" : "w-14 h-14"} text-tinta`} relleno={tema.relleno} />
      <span className={`font-semibold leading-tight text-tinta ${t.chico}`}>{o.texto}</span>
      {numero !== undefined ? (
        <span className="ses-marca absolute top-2 left-2 w-8 h-8 inline-flex items-center justify-center rounded-full bg-tinta text-white font-bold text-base">{numero}</span>
      ) : (
        elegida && <Marca className="absolute top-2 right-2" />
      )}
    </button>
  );
}

// Campo para escribir una opción propia.
function CampoLibre({ etiqueta, valor, onCambio, onAgregar }: { etiqueta: string; valor: string; onCambio: (v: string) => void; onAgregar?: () => void }) {
  const t = useTam();
  return (
    <div className="flex gap-2">
      <input
        value={valor}
        onChange={(ev) => onCambio(ev.target.value)}
        onKeyDown={(ev) => ev.key === "Enter" && onAgregar?.()}
        placeholder={etiqueta}
        aria-label={etiqueta}
        className={`flex-1 min-w-0 min-h-[52px] rounded-2xl border-[1.5px] border-borde-campo bg-white px-4 font-sans text-tinta ${t.chico}`}
      />
      {onAgregar && (
        <button
          type="button"
          onClick={onAgregar}
          disabled={!valor.trim()}
          className={`shrink-0 min-h-[52px] px-5 rounded-2xl border-0 bg-verde-profundo text-white font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${t.chico}`}
        >
          Agregar
        </button>
      )}
    </div>
  );
}

// ─── Elegir una opción ───
export function Elegir({ e }: { e: De<"elegir"> }) {
  const { respuestas, responder } = useSesion();
  const elegido = valorUno(respuestas, e.clave);
  const claveTexto = `${e.clave}_texto`;
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      <Grilla n={e.opciones.length + (e.libre ? 1 : 0)}>
        {[
          ...e.opciones.map((o) => <TarjetaOpcion key={o.id} o={o} elegida={elegido === o.id} onClick={() => responder(e.clave, o.id)} />),
          ...(e.libre ? [<TarjetaOpcion key="otra" o={{ id: "otra", texto: e.libre, icono: "otra" }} elegida={elegido === "otra"} onClick={() => responder(e.clave, "otra")} />] : []),
        ]}
      </Grilla>
      {elegido === "otra" && (
        <div className="ses-sube mt-3">
          <CampoLibre etiqueta={e.libre ?? "Escribila acá"} valor={valorUno(respuestas, claveTexto) ?? ""} onCambio={(v) => responder(claveTexto, v)} />
        </div>
      )}
      <Pie etiqueta="Siguiente" habilitado={puedeSeguir(e, respuestas)} />
    </>
  );
}

// ─── Lista: tocar lo que va diciendo ───
export function Lista({ e }: { e: De<"lista"> }) {
  const { guion, respuestas, responder, participante, tema } = useSesion();
  const t = useTam();
  const elegidos = valorLista(respuestas, e.clave);
  const opciones = opcionesSegun(e.sugerencias, e.segun, respuestas);
  const [libre, setLibre] = useState("");
  // Primero que piense: las ideas, a un toque (el esfuerzo de recordar es
  // parte del ejercicio). En nutrición son opciones prácticas: a la vista.
  const { datos } = useSesion();
  const [verIdeas, setVerIdeas] = useState(datos.modulo === "nutricion" || elegidos.length > 0);
  const alternar = (id: string) => responder(e.clave, elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id]);
  const agregar = () => {
    const v = libre.trim();
    if (!v) return;
    responder(e.clave, [...elegidos, `${LIBRE}${v}`]);
    setLibre("");
  };
  return (
    <>
      <Titulo>{plantilla(e.titulo, guion, respuestas)}</Titulo>
      {!participante && e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      {/* Lo que ya va: la «bolsa» que se llena. */}
      <div className="mt-5 rounded-[22px] border-2 border-dashed border-borde-campo bg-campo px-4 py-3 min-h-[64px]" aria-live="polite">
        {elegidos.length === 0 ? (
          <p className={`m-0 py-2 text-tinta-tenue italic ${t.chico}`}>{verIdeas && opciones.length ? "Todavía nada. Tocá lo que diga." : opciones.length ? "Todavía nada. Escribí lo que diga o mostrá ideas." : "Todavía nada. Escribí lo que diga."}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {elegidos.map((v) => {
              const o = opcionDe(guion, e.clave, v, respuestas);
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => alternar(v)}
                  aria-label={`Quitar ${o?.texto ?? v}`}
                  className={`ses-marca inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white border border-borde pl-2 pr-3 py-1.5 font-semibold text-tinta cursor-pointer ${t.chico}`}
                >
                  {o && <Icono nombre={o.icono} className="w-6 h-6" relleno={tema.relleno} />}
                  {o?.texto ?? v}
                  <span aria-hidden="true" className="text-tinta-tenue">×</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {opciones.length > 0 && !verIdeas && (
        <button
          type="button"
          onClick={() => setVerIdeas(true)}
          className={`mt-4 self-start inline-flex items-center gap-2 min-h-12 px-5 rounded-full border-[1.5px] border-borde bg-white font-semibold text-tinta cursor-pointer hover:border-verde-serenidad ${t.chico}`}
        >
          <Icono nombre="luz" className="w-6 h-6" relleno="#f4c372" />
          {participante ? "Ver ideas" : "Mostrar ideas"}
        </button>
      )}
      {opciones.length > 0 && verIdeas && (
        <Grilla n={opciones.length} className="mt-4">
          {opciones.map((o) => (
            <TarjetaOpcion key={o.id} o={o} chica elegida={elegidos.includes(o.id)} onClick={() => alternar(o.id)} />
          ))}
        </Grilla>
      )}
      {e.libre && (
        <div className="mt-3">
          <CampoLibre etiqueta={e.libre} valor={libre} onCambio={setLibre} onAgregar={agregar} />
        </div>
      )}
      <Pie etiqueta="Siguiente" habilitado={puedeSeguir(e, respuestas)} />
    </>
  );
}

// ─── Ordenar: tocar en el orden en que lo haría ───
const ORDINAL = ["Primero", "Después", "Luego", "Más tarde", "Después", "Al final"];

export function Ordenar({ e }: { e: De<"ordenar"> }) {
  const { guion, respuestas, responder, participante } = useSesion();
  const t = useTam();
  const orden = valorLista(respuestas, e.clave);
  const items = e.desde
    ? valorLista(respuestas, e.desde)
        .map((v) => opcionDe(guion, e.desde!, v, respuestas))
        .filter((x): x is Opcion => !!x)
    : opcionesSegun(e.items, e.segun, respuestas);
  const tocar = (id: string) => responder(e.clave, orden.includes(id) ? orden.filter((x) => x !== id) : [...orden, id]);
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {!participante && e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      {orden.length > 0 && (
        <ol className="m-0 mt-5 p-0 list-none grid gap-1.5" aria-live="polite">
          {orden.map((id, i) => {
            const o = opcionDe(guion, e.clave, id, respuestas);
            return (
              <li key={id} className={`ses-sube flex items-center gap-3 ${t.cuerpo}`}>
                <span className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-full bg-tinta text-white font-bold text-base">{i + 1}</span>
                <span className="text-tinta-tenue">{ORDINAL[Math.min(i, ORDINAL.length - 1)]},</span>
                <span className="font-semibold text-tinta">{o?.texto.toLowerCase()}</span>
              </li>
            );
          })}
        </ol>
      )}
      <Grilla n={items.length}>
        {items.map((o) => {
          const n = orden.indexOf(o.id);
          return <TarjetaOpcion key={o.id} o={o} chica elegida={n >= 0} numero={n >= 0 ? n + 1 : undefined} onClick={() => tocar(o.id)} />;
        })}
      </Grilla>
      {orden.length > 0 && (
        <button
          type="button"
          onClick={() => responder(e.clave, [])}
          className={`mt-3 self-start border-0 bg-transparent p-0 min-h-11 inline-flex items-center font-semibold text-verde-profundo underline decoration-dotted cursor-pointer ${t.chico}`}
        >
          Empezar de nuevo
        </button>
      )}
      <Pie etiqueta="Siguiente" habilitado={puedeSeguir(e, respuestas)} />
    </>
  );
}

// ─── Leer: un texto breve para leerle despacio ───
export function Leer({ e }: { e: De<"leer"> }) {
  const { guion, respuestas, participante, tema } = useSesion();
  const t = useTam();
  const texto = plantilla(e.texto, guion, respuestas);
  // La palabra resaltada, en todas sus apariciones (sin distinguir mayúsculas).
  const partes = e.resaltar ? texto.split(new RegExp(`(${e.resaltar})`, "gi")) : [texto];
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {!participante && <Ceja><span className="block mt-4">{e.resaltar ? "Leele despacio" : "Leele despacio, con pausas"}</span></Ceja>}
      <div className="relative rounded-[28px] bg-white border border-borde px-6 py-6 shadow-elevada">
        {e.icono && (
          <span className="absolute -top-6 right-5 w-14 h-14 rounded-full bg-white border border-borde flex items-center justify-center" aria-hidden="true">
            <Icono nombre={e.icono} className="w-10 h-10 text-tinta" relleno={tema.relleno} />
          </span>
        )}
        <p className={`m-0 font-serif leading-relaxed text-tinta ${t.grande}`}>
          {partes.map((p, i) =>
            e.resaltar && p.toLowerCase() === e.resaltar.toLowerCase() ? (
              <mark key={i} className="rounded-md px-1 text-tinta" style={{ background: `${tema.fuerte}40` }}>
                {p}
              </mark>
            ) : (
              <span key={i}>{p}</span>
            ),
          )}
        </p>
      </div>
      {e.nota && <Nota className="mt-4">{e.nota}</Nota>}
      <Pie etiqueta="Siguiente" />
    </>
  );
}

// ─── Material de apoyo del recurso (tabla, tarjetas, temporizador) ───
export function Material({ e }: { e: De<"material"> }) {
  const { datos, large } = useSesion();
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      <div className="mt-5">{datos.extras ? <MaterialDeApoyo extras={datos.extras} large={large} /> : <Nota>El material no está disponible ahora.</Nota>}</div>
      <Pie etiqueta="Siguiente" />
    </>
  );
}

// ─── Ritmo: escuchar e imitar ───
const TONO: Record<string, number> = { x: 660, A: 784, B: 392 };

function sonar(ctx: AudioContext, frecuencia: number, cuando: number) {
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frecuencia;
  // Volumen bajo y golpe corto.
  vol.gain.setValueAtTime(0.0001, cuando);
  vol.gain.exponentialRampToValueAtTime(0.18, cuando + 0.01);
  vol.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.18);
  osc.connect(vol).connect(ctx.destination);
  osc.start(cuando);
  osc.stop(cuando + 0.2);
}

export function Ritmo({ e }: { e: De<"ritmo"> }) {
  const { tema, large } = useSesion();
  const t = useTam();
  const [i, setI] = useState(0);
  const [activo, setActivo] = useState<number | null>(null);
  const [toques, setToques] = useState(0);
  const [pulsando, setPulsando] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const golpes = e.patrones[i].split(" ");
  const audio = () => {
    if (!ctxRef.current) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new C();
    }
    return ctxRef.current;
  };
  useEffect(() => () => void ctxRef.current?.close(), []);

  // Escuchar el patrón: cada golpe medio segundo, y se ilumina al sonar.
  function escuchar() {
    const ctx = audio();
    const t0 = ctx.currentTime + 0.1;
    golpes.forEach((g, k) => {
      if (TONO[g]) sonar(ctx, TONO[g], t0 + k * 0.5);
      setTimeout(() => setActivo(k), 100 + k * 500);
    });
    setTimeout(() => setActivo(null), 100 + golpes.length * 500);
  }

  // Pulso parejo y lento (para decir una palabra cada tantos golpes).
  useEffect(() => {
    if (!pulsando) return;
    const ctx = audio();
    let k = 0;
    const id = setInterval(() => {
      sonar(ctx, TONO.x, ctx.currentTime + 0.01);
      setActivo(k % 4);
      k++;
    }, 900);
    return () => {
      clearInterval(id);
      setActivo(null);
    };
  }, [pulsando]);

  const color = (g: string) => (g === "B" ? "#3f6a70" : g === "A" ? "#c0664f" : tema.fuerte);
  const fichas = e.pulso ? ["x", "x", "x", "x"] : golpes;
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      <div className="mt-6 rounded-[26px] bg-white border border-borde px-5 py-6 flex flex-col items-center gap-5">
        <div className="flex items-center justify-center gap-3 min-h-[64px]" role="img" aria-label={e.pulso ? "Pulso" : `Ritmo: ${e.patrones[i]}`}>
          {fichas.map((g, k) =>
            g === "-" ? (
              <span key={k} className="w-6 h-1.5 rounded-full bg-borde" aria-hidden="true" />
            ) : (
              <span
                key={`${i}-${k}`}
                className={`inline-flex items-center justify-center rounded-full font-bold text-white transition-transform duration-150 ${large ? "w-16 h-16 text-[22px]" : "w-14 h-14 text-[19px]"} ${activo === k ? "scale-125" : ""}`}
                style={{ background: color(g), opacity: activo === null || activo === k ? 1 : 0.45 }}
              >
                {g === "x" ? "" : g}
              </span>
            ),
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {e.pulso ? (
            <button
              type="button"
              onClick={() => setPulsando((p) => !p)}
              className={`min-h-12 px-5 rounded-full border-0 font-semibold cursor-pointer ${pulsando ? "bg-tinta text-white" : "bg-verde-profundo text-white"} ${t.chico}`}
            >
              {pulsando ? "Detener el pulso" : "Empezar el pulso"}
            </button>
          ) : (
            <>
              <button type="button" onClick={escuchar} className={`min-h-12 px-5 rounded-full border-0 bg-verde-profundo text-white font-semibold cursor-pointer ${t.chico}`}>
                Escuchar el ritmo
              </button>
              {e.patrones.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setI((k) => (k + 1) % e.patrones.length);
                    setToques(0);
                  }}
                  className={`min-h-12 px-5 rounded-full border-[1.5px] border-borde bg-white text-tinta font-semibold cursor-pointer ${t.chico}`}
                >
                  Otro ritmo
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {!e.pulso && (
        <button
          type="button"
          onClick={() => {
            setToques((n) => n + 1);
            sonar(audio(), TONO.x, audio().currentTime + 0.01);
          }}
          className="mt-4 w-full min-h-[96px] rounded-[26px] border-2 border-dashed border-borde-campo bg-campo font-semibold text-tinta-suave cursor-pointer active:scale-[0.98] transition-transform"
        >
          <span className={t.cuerpo}>Tocá acá para imitarlo</span>
          {toques > 0 && (
            <span key={toques} className={`ses-marca block font-serif text-tinta ${t.grande}`} aria-live="polite">
              {toques}
            </span>
          )}
        </button>
      )}
      <Pie etiqueta="Siguiente" />
    </>
  );
}

// ─── Repeticiones: un anillo que se completa ───
function Anillo({ hechas, min, max, onTocar }: { hechas: number; min: number; max: number; onTocar: () => void }) {
  const { tema, large } = useSesion();
  const tam = large ? 260 : 232;
  const r = 100;
  const c = 2 * Math.PI * r;
  const hueco = 10;
  const tramo = c / max - hueco;
  return (
    <button
      type="button"
      onClick={onTocar}
      className="relative rounded-full border-0 bg-transparent p-0 cursor-pointer active:scale-[0.97] transition-transform"
      style={{ width: tam, height: tam }}
    >
      <svg viewBox="0 0 240 240" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="120" cy="120" r="84" fill="#fff" />
        {Array.from({ length: max }, (_, i) => (
          <circle
            key={i}
            cx="120"
            cy="120"
            r={r}
            fill="none"
            strokeWidth="18"
            strokeLinecap="round"
            stroke={i < hechas ? tema.fuerte : i < min ? "#e4dfc7" : "#efeada"}
            strokeDasharray={`${tramo} ${c - tramo}`}
            strokeDashoffset={-i * (tramo + hueco) - hueco / 2}
            style={{ transition: "stroke 300ms ease" }}
          />
        ))}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span key={hechas} className={`ses-marca font-serif leading-none text-tinta ${large ? "text-[84px]" : "text-[72px]"}`}>
          {hechas}
        </span>
        <span className="mt-1 text-base font-semibold text-tinta-tenue">{hechas === 0 ? "tocá acá" : hechas === 1 ? "vez" : "veces"}</span>
        <span className="sr-only">{hechas === 0 ? " para sumar una" : ". Tocá para sumar una"}</span>
      </span>
    </button>
  );
}

// Etiqueta del lado cuando el ejercicio se hace de los dos lados.
function Lado({ lado }: { lado: number }) {
  const { tema } = useSesion();
  const t = useTam();
  return (
    <span className={`ses-marca inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-semibold ${t.chico}`} style={{ background: `${tema.fuerte}26`, color: tema.tinta }}>
      {lado === 0 ? "Primer lado" : "Ahora, el otro lado"}
    </span>
  );
}

function IndicacionEquipo() {
  const { datos } = useSesion();
  const t = useTam();
  if (!datos.indicacionIndividual) return null;
  return (
    <p className={`m-0 mt-4 rounded-2xl bg-verde-tenue border border-verde-serenidad/40 px-4 py-3 text-tinta ${t.chico}`}>
      <strong>Indicación de su equipo:</strong> {datos.indicacionIndividual}
    </p>
  );
}

export function Repeticiones({ e }: { e: De<"repeticiones"> }) {
  const { datos, tema } = useSesion();
  const t = useTam();
  const [lado, setLado] = useState(0);
  const [hechas, setHechas] = useState(0);
  const [serie, setSerie] = useState(1);
  const series = e.series ?? 1;
  const tope = datos.indicacionIndividual ? 99 : e.max;
  const falta = e.lados && lado === 0;
  const recordatorio = e.recordatorios[hechas % e.recordatorios.length];
  const mensaje =
    hechas >= e.max
      ? falta
        ? "¡Listo este lado!"
        : serie < series
          ? `¡Serie ${serie} lista!`
          : "¡Serie completa!"
      : hechas >= e.min
        ? `Ya van ${hechas}. Pueden seguir hasta ${e.max} si se siente bien.`
        : recordatorio;
  const serieTerminada = !falta && hechas >= e.min;
  const terminado = serieTerminada && serie >= series;
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      <Nota className="mt-2">{e.nota}</Nota>
      <IndicacionEquipo />
      <GuiaMovimiento guia={e.guia} />
      <div className="mt-6 flex flex-col items-center">
        {(e.lados || series > 1) && (
          <div className="mb-4 flex items-center gap-3" key={`lado-${lado}-${serie}`}>
            {series > 1 && (
              <span className={`inline-flex items-center gap-2 font-semibold text-tinta-suave ${t.chico}`}>
                Serie {serie} de {series}
                <span className="inline-flex gap-1.5" aria-hidden="true">
                  {Array.from({ length: series }, (_, i) => (
                    <span key={i} className="w-3 h-3 rounded-full" style={{ background: i < serie - (serieTerminada ? 0 : 1) ? tema.fuerte : "#e4dfc7" }} />
                  ))}
                </span>
              </span>
            )}
            {e.lados && <Lado lado={lado} />}
          </div>
        )}
        <Anillo key={`anillo-${lado}-${serie}`} hechas={hechas} min={e.min} max={e.max} onTocar={() => setHechas((h) => Math.min(h + 1, tope))} />
        <p key={mensaje} className={`ses-sube m-0 mt-5 min-h-[2.8em] max-w-sm text-center font-semibold leading-snug text-tinta ${t.cuerpo}`} aria-live="polite">
          {mensaje}
        </p>
        {falta && hechas >= e.min && (
          <button
            type="button"
            onClick={() => {
              setLado(1);
              setHechas(0);
            }}
            className={`ses-sube min-h-12 px-6 rounded-full border-[1.5px] border-verde-profundo bg-verde-tenue text-verde-profundo font-semibold cursor-pointer ${t.chico}`}
          >
            Pasar al otro lado
          </button>
        )}
        {serieTerminada && serie < series && (
          <DescansoEntre
            segundos={e.descansoEntre ?? 45}
            siguiente={`Serie ${serie + 1}`}
            onSeguir={() => {
              setSerie((x) => x + 1);
              setLado(0);
              setHechas(0);
            }}
          />
        )}
        {/* Contar es opcional: sirve para el ritmo, no para cumplir. */}
        {hechas < e.min && (
          <button type="button" onClick={() => setHechas(e.min)} className={`mt-1 mb-1 min-h-11 px-4 rounded-full border-[1.5px] border-borde bg-white font-semibold text-tinta-suave cursor-pointer hover:border-verde-serenidad ${t.chico}`}>
            {e.lados ? (lado === 0 ? "Hicimos este lado" : "Hicimos el otro lado") : series > 1 ? "Hicimos la serie" : "Ya las hicimos"}
          </button>
        )}
        {hechas > 0 && !(falta && hechas >= e.min) && !(serieTerminada && serie < series) && (
          <button type="button" onClick={() => setHechas((h) => h - 1)} className={`mt-1 border-0 bg-transparent p-0 min-h-11 inline-flex items-center text-tinta-tenue underline decoration-dotted cursor-pointer ${t.chico}`}>
            Me equivoqué, restar una
          </button>
        )}
      </div>
      <GuiaMovimiento guia={e.guia} despues />
      <Pie etiqueta={terminado ? "Terminamos" : "Terminar acá"} tono={terminado ? "principal" : "suave"} />
    </>
  );
}

// ─── Tiempo: sostener una posición o hacer un recorrido ───
export function Tiempo({ e }: { e: De<"tiempo"> }) {
  const { tema, large } = useSesion();
  const t = useTam();
  const [lado, setLado] = useState(0);
  const [intento, setIntento] = useState(0); // intentos ya hechos en este lado
  const [corriendo, setCorriendo] = useState(false);
  const [seg, setSeg] = useState(0);
  const sostener = e.modo === "sostener";
  useEffect(() => {
    if (!corriendo) return;
    if (sostener && seg >= e.segundos) {
      setCorriendo(false);
      setIntento((i) => i + 1);
      return;
    }
    const id = setTimeout(() => setSeg((x) => x + 1), 1000);
    return () => clearTimeout(id);
  }, [corriendo, seg, sostener, e.segundos]);

  // La voz acompaña cada intento: al empezar, a la mitad del recorrido y al
  // terminar, para no tener que mirar la pantalla mientras se hace.
  useEffect(() => {
    if (!corriendo || !lecturaDisponible) return;
    if (seg === 0) leerEnVoz(sostener ? "Ahora. Sostené." : "¡Vamos!", () => {});
    else if (!sostener && e.minimo && seg === e.minimo) leerEnVoz("Ya pueden terminar cuando quieran.", () => {});
    else if (sostener && seg === e.segundos - 1) setTimeout(() => leerEnVoz("Listo. Bajá y descansá.", () => {}), 900);
  }, [corriendo, seg, sostener, e.minimo, e.segundos]);

  const ladosTotales = e.lados ? 2 : 1;
  const ladoListo = intento >= e.intentos;
  const todo = ladoListo && lado === ladosTotales - 1;
  const empezar = () => {
    setSeg(0);
    setCorriendo(true);
  };
  const parar = () => {
    setCorriendo(false);
    setIntento((i) => i + 1);
  };
  const frac = Math.min(1, seg / e.segundos);
  const tam = large ? 250 : 224;
  const c = 2 * Math.PI * 100;
  const centro = corriendo ? (sostener ? Math.max(0, e.segundos - seg) : seg) : null;
  const recordatorio = e.recordatorios[(intento + lado) % e.recordatorios.length];
  const mensaje = corriendo
    ? sostener
      ? recordatorio
      : e.minimo && seg >= e.minimo
        ? "Pueden terminar cuando quieran."
        : recordatorio
    : todo
      ? "¡Muy bien! Terminaron."
      : ladoListo
        ? "¡Listo este lado!"
        : intento > 0
          ? "Bien. Descansen un momento y sigan."
          : sostener
            ? `Tocá «Empezar» y sostengan ${e.segundos} segundos.`
            : "Tocá «Empezar» cuando arranquen.";

  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      <Nota className="mt-2">{e.nota}</Nota>
      <IndicacionEquipo />
      <GuiaMovimiento guia={e.guia} />
      <div className="mt-5 flex flex-col items-center">
        <div className="mb-3 flex items-center gap-3">
          {e.lados && <Lado key={lado} lado={lado} />}
          {e.intentos > 1 && (
            <span className="flex gap-1.5" role="img" aria-label={`Intento ${Math.min(intento + 1, e.intentos)} de ${e.intentos}`}>
              {Array.from({ length: e.intentos }, (_, i) => (
                <span key={i} className="w-3 h-3 rounded-full" style={{ background: i < intento ? tema.fuerte : "#e4dfc7" }} />
              ))}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={corriendo ? parar : ladoListo ? undefined : empezar}
          disabled={ladoListo && !corriendo}
          aria-label={corriendo ? (sostener ? `Quedan ${centro} segundos. Tocá para terminar antes` : "Llegamos") : "Empezar"}
          className="relative rounded-full border-0 bg-transparent p-0 cursor-pointer disabled:cursor-default"
          style={{ width: tam, height: tam }}
        >
          <svg viewBox="0 0 240 240" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle cx="120" cy="120" r="84" fill="#fff" />
            <circle cx="120" cy="120" r="100" fill="none" stroke="#efeada" strokeWidth="18" />
            <circle
              cx="120"
              cy="120"
              r="100"
              fill="none"
              stroke={tema.fuerte}
              strokeWidth="18"
              strokeLinecap="round"
              opacity={corriendo || ladoListo ? 1 : 0}
              strokeDasharray={`${c * (corriendo ? frac : ladoListo ? 1 : 0)} ${c}`}
              style={{ transition: "stroke-dasharray 1s linear" }}
            />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center">
            {centro !== null ? (
              <>
                <span className={`font-serif leading-none text-tinta ${large ? "text-[76px]" : "text-[66px]"}`}>{centro}</span>
                <span className="mt-1 text-base font-semibold text-tinta-tenue">{sostener ? "segundos" : "tocá al llegar"}</span>
              </>
            ) : ladoListo ? (
              <Marca className="w-16 h-16 [&_svg]:w-8 [&_svg]:h-8" />
            ) : (
              <span className={`font-semibold text-tinta ${large ? "text-[24px]" : "text-[21px]"}`}>Empezar</span>
            )}
          </span>
        </button>
        <p key={mensaje} className={`ses-sube m-0 mt-5 min-h-[2.8em] max-w-sm text-center font-semibold leading-snug text-tinta ${t.cuerpo}`} aria-live="polite">
          {mensaje}
        </p>
        {e.descansoEntre && !corriendo && intento > 0 && !ladoListo && (
          <DescansoEntre key={`d-${lado}-${intento}`} segundos={e.descansoEntre} siguiente="Empezar" onSeguir={empezar} />
        )}
        {ladoListo && !todo && (
          <button
            type="button"
            onClick={() => {
              setLado(1);
              setIntento(0);
              setSeg(0);
            }}
            className={`ses-sube min-h-12 px-6 rounded-full border-[1.5px] border-verde-profundo bg-verde-tenue text-verde-profundo font-semibold cursor-pointer ${t.chico}`}
          >
            Pasar al otro lado
          </button>
        )}
      </div>
      <GuiaMovimiento guia={e.guia} despues />
      <Pie etiqueta={todo ? "Terminamos" : "Terminar acá"} tono={todo ? "principal" : "suave"} />
    </>
  );
}

// ─── Descanso: un círculo que respira ───
export function Descanso({ e }: { e: De<"descanso"> }) {
  const { tema, large, siguiente } = useSesion();
  const t = useTam();
  const [restante, setRestante] = useState(e.segundos);
  useEffect(() => {
    // Con el teléfono en la mesa, al terminar sigue solo.
    if (restante <= 0 && e.momento === "mesa") {
      const id = setTimeout(siguiente, 1500);
      return () => clearTimeout(id);
    }
    if (restante <= 0) return;
    const id = setTimeout(() => setRestante((r) => r - 1), 1000);
    return () => clearTimeout(id);
  }, [restante, e.momento, siguiente]);
  // Ciclo de 10 s: 4 para tomar aire, 6 para soltarlo (igual que la animación).
  const fase = (e.segundos - restante) % 10 < 4 ? "Tomá aire…" : "Soltalo despacio…";
  const mmss = `${Math.floor(restante / 60)}:${String(restante % 60).padStart(2, "0")}`;
  const tam = large ? 240 : 210;
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      <Nota className="mt-2">{e.texto}</Nota>
      <div className="mt-8 flex flex-col items-center">
        <div className="relative flex items-center justify-center" style={{ width: tam, height: tam }}>
          <span className={`absolute inset-0 rounded-full opacity-35 ${restante > 0 ? "ses-respira" : ""}`} style={{ background: tema.claro }} aria-hidden="true" />
          <span
            className={`absolute inset-[14%] rounded-full ${restante > 0 ? "ses-respira" : ""}`}
            style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${tema.claro})`, animationDelay: "-0.3s" }}
            aria-hidden="true"
          />
          <span className={`relative font-serif text-tinta ${large ? "text-[46px]" : "text-[40px]"}`} aria-live="off">
            {restante > 0 ? mmss : "Listo"}
          </span>
        </div>
        <p className={`m-0 mt-6 font-semibold text-tinta-suave ${t.cuerpo}`} aria-live="polite">
          {restante > 0 ? fase : "Bien. Seguimos cuando quieran."}
        </p>
      </div>
      <Pie etiqueta={restante > 0 ? "Saltar el descanso" : "Siguiente"} tono={restante > 0 ? "suave" : "principal"} />
    </>
  );
}

// ─── ¿Cómo se siente? ───
export function Sentir({ e }: { e: De<"sentir"> }) {
  const { respuestas, responder, siguiente, abrirParar, tema } = useSesion();
  const t = useTam();
  const v = valorUno(respuestas, "sentir");
  const opciones: { id: string; texto: string; icono: NombreIcono }[] = [
    { id: "bien", texto: "Bien", icono: "bien" },
    { id: "cansado", texto: "Con cansancio", icono: "cansado" },
    { id: "molestia", texto: "Con molestia", icono: "molestia" },
  ];
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      <div className="mt-6 grid grid-cols-3 gap-2.5">
        {opciones.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={v === o.id}
            onClick={() => {
              responder("sentir", o.id);
              if (o.id === "bien") setTimeout(siguiente, 250);
              if (o.id === "molestia") abrirParar();
            }}
            className={`flex flex-col items-center gap-2 rounded-[22px] border-2 px-2 py-5 cursor-pointer transition-colors ${
              v === o.id ? "bg-verde-tenue border-verde-profundo" : "bg-white border-borde hover:border-verde-serenidad/60"
            }`}
          >
            <Icono nombre={o.icono} className="w-16 h-16 text-tinta" relleno={o.id === "molestia" ? "#f0c3b3" : tema.relleno} />
            <span className={`font-semibold leading-tight text-tinta ${t.chico}`}>{o.texto}</span>
          </button>
        ))}
      </div>
      {v === "cansado" && (
        <p className={`ses-sube m-0 mt-5 rounded-2xl bg-fila-fria px-4 py-3.5 leading-relaxed text-tinta ${t.cuerpo}`}>Bien hecho. Por hoy alcanza; descansen un rato.</p>
      )}
      {v === "molestia" && (
        <p className={`ses-sube m-0 mt-5 rounded-2xl bg-alerta px-4 py-3.5 leading-relaxed text-alerta-texto ${t.cuerpo}`}>Paren acá. Si la molestia sigue, contale a su equipo.</p>
      )}
      <Pie etiqueta="Siguiente" habilitado={!!v} />
    </>
  );
}

// ─── Repaso de lo que armaron juntos ───
export function Repaso({ e }: { e: De<"repaso"> }) {
  const { guion, respuestas, participante, tema } = useSesion();
  const t = useTam();
  const tipoDe = (clave: string) => guion.escenas.find((s) => "clave" in s && s.clave === clave)?.tipo;
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {!participante && e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      <div className="ses-sube mt-5 rounded-[26px] bg-white border border-borde px-5 py-5 shadow-elevada grid gap-5">
        {e.partes.map((p) => {
          const tipo = tipoDe(p.clave);
          if (tipo === "elegir") {
            const v = valorUno(respuestas, p.clave);
            const o = v ? opcionDe(guion, p.clave, v, respuestas) : null;
            if (!o) return null;
            return (
              <div key={p.clave} className="flex items-center gap-4">
                <span className="shrink-0 w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: tema.claro }}>
                  <Icono nombre={o.icono} className="w-11 h-11 text-tinta" relleno="#fff" />
                </span>
                <div>
                  <p className={`m-0 font-semibold text-tinta-tenue ${t.ceja}`}>{p.etiqueta}</p>
                  <p className={`m-0 font-serif text-tinta leading-tight first-letter:uppercase ${t.grande}`}>{o.dicho ?? o.texto}</p>
                </div>
              </div>
            );
          }
          const lista = valorLista(respuestas, p.clave)
            .map((v) => opcionDe(guion, p.clave, v, respuestas))
            .filter((o): o is Opcion => !!o);
          if (!lista.length) return null;
          return (
            <div key={p.clave}>
              <p className={`m-0 mb-2 font-semibold text-tinta-tenue ${t.ceja}`}>{p.etiqueta}</p>
              {tipo === "ordenar" ? (
                <ol className="m-0 p-0 list-none grid gap-2">
                  {lista.map((o, i) => (
                    <li key={o.id} className={`flex items-center gap-3 text-tinta ${t.cuerpo}`}>
                      <span className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-full bg-tinta text-white font-bold text-base">{i + 1}</span>
                      <Icono nombre={o.icono} className="w-8 h-8 shrink-0" relleno={tema.relleno} />
                      {o.texto}
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {lista.map((o) => (
                    <span key={o.id} className={`inline-flex items-center gap-1.5 rounded-full bg-campo border border-borde pl-2 pr-3 py-1.5 font-semibold text-tinta ${t.chico}`}>
                      <Icono nombre={o.icono} className="w-6 h-6" relleno={tema.relleno} />
                      {o.texto}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Pie etiqueta="Siguiente" />
    </>
  );
}

// ─── Misión de la semana ───
// `chica`: dentro de la última pantalla (al decir «Sí» se marca la de hoy).
export function Mision({ e, chica = false }: { e: De<"mision">; chica?: boolean }) {
  const { guion, respuestas, marcas, marcar, participante, tema, registro } = useSesion();
  const t = useTam();
  // El dibujo de lo elegido antes (la hoja), si hay.
  const icono = useMemo<NombreIcono>(() => {
    if (e.icono) return e.icono;
    for (const s of guion.escenas) {
      if (s.tipo !== "elegir") continue;
      const v = valorUno(respuestas, s.clave);
      const o = v ? opcionDe(guion, s.clave, v, respuestas) : null;
      if (o && o.icono !== "otra") return o.icono;
    }
    return "estrella";
  }, [guion, respuestas, e.icono]);
  const hechas = marcas.filter(Boolean).length;
  if (chica)
    return (
      <div className="flex flex-col">
        <h2 className={`m-0 font-semibold text-tinta ${t.cuerpo}`}>{plantilla(e.texto, guion, respuestas)}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {Array.from({ length: e.veces }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={!!marcas[i]}
              aria-label={`Vez ${i + 1}${marcas[i] ? ", hecha" : ""}`}
              onClick={() => marcar(i)}
              className={`relative w-[52px] h-[52px] rounded-full border-2 cursor-pointer ${marcas[i] ? "border-verde-profundo" : "border-dashed border-borde-campo bg-white hover:border-verde-serenidad"}`}
              style={marcas[i] ? { background: tema.claro } : undefined}
            >
              {marcas[i] ? <Icono nombre={icono} className="ses-marca absolute inset-[18%] text-tinta" relleno="#fff" /> : <span className={`font-semibold text-tinta-tenue ${t.chico}`}>{i + 1}</span>}
            </button>
          ))}
        </div>
        <p className={`m-0 mt-2 text-tinta-suave ${t.chico}`} aria-live="polite">
          {hechas === e.veces ? "¡Misión cumplida!" : registro ? `${hechas ? `Van ${hechas} de ${e.veces}. ` : ""}Al contar que ${participante ? "la hiciste" : "la hicieron"}, se marca la de hoy.` : `Van ${hechas} de ${e.veces}.`}
        </p>
      </div>
    );
  return (
    <>
      <Ceja>{e.titulo}</Ceja>
      <Titulo>{plantilla(e.texto, guion, respuestas)}</Titulo>
      <div className={`mt-7 flex flex-wrap justify-center ${e.veces > 3 ? "gap-2 sm:gap-3" : "gap-3 sm:gap-5"}`}>
        {Array.from({ length: e.veces }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={!!marcas[i]}
            aria-label={`Vez ${i + 1}${marcas[i] ? ", hecha" : ""}`}
            onClick={() => marcar(i)}
            className={`relative ${e.veces > 3 ? "w-[54px] h-[54px] sm:w-[76px] sm:h-[76px]" : "w-[92px] h-[92px] sm:w-[108px] sm:h-[108px]"} rounded-full cursor-pointer transition-[background-color,border-color] border-[3px] ${
              marcas[i] ? "border-verde-profundo" : "border-dashed border-borde-campo bg-white hover:border-verde-serenidad"
            }`}
            style={marcas[i] ? { background: `radial-gradient(circle, #fff 0 52%, ${tema.claro} 53%)` } : undefined}
          >
            {marcas[i] ? (
              <>
                <Icono nombre={icono} className="ses-marca absolute inset-[22%] text-tinta" relleno={tema.relleno} />
                <Marca className="absolute -top-1 -right-1" />
              </>
            ) : (
              <span className={`font-semibold text-tinta-tenue ${t.chico}`}>{i + 1}</span>
            )}
          </button>
        ))}
      </div>
      <p className={`m-0 mt-4 text-center font-semibold text-tinta ${t.cuerpo}`} aria-live="polite">
        {hechas === e.veces ? "¡Misión cumplida!" : hechas === 0 ? "Tocá un círculo cada vez que lo hagan." : `${hechas} de ${e.veces}`}
      </p>
      {!participante && e.nota && <Nota className="mt-4 text-center">{e.nota}</Nota>}
      <Pie etiqueta="Siguiente" />
    </>
  );
}

// ─── Cuidados ───
export function Cuidados({ e }: { e: De<"cuidados"> }) {
  const { tema, datos, participante } = useSesion();
  const t = useTam();
  // Con el perfil de nutrición cargado, solo lo que le aplica a la persona.
  const conPerfil = datos.modulo === "nutricion" && !!datos.nutricion;
  const items = conPerfil ? cuidadosQueAplican(e.items, datos.nutricion) : e.items;
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {(conPerfil || e.nota) && <Nota className="mt-2">{conPerfil ? (participante ? "Por lo que tu equipo sabe de vos:" : `Por lo que su equipo sabe de ${nombrePila(datos.nombre) ?? "la persona que acompañás"}:`) : e.nota}</Nota>}
      <ul className="m-0 mt-5 p-0 list-none grid gap-2.5">
        {items.map((it, i) => (
          <li key={it.texto} className="ses-sube flex items-center gap-4 rounded-[22px] bg-white border border-borde px-4 py-4" style={{ animationDelay: `${i * 70}ms` }}>
            <Icono nombre={it.icono} className="w-12 h-12 shrink-0 text-tinta" relleno={tema.relleno} />
            <p className={`m-0 leading-snug text-tinta ${t.cuerpo}`}>{it.texto}</p>
          </li>
        ))}
      </ul>
      <Pie etiqueta="Entendido" />
    </>
  );
}

// ─── Cierre: festejo y un dato para llevarse ───
const COLORES_PETALO = ["#58979d", "#f4c372", "#ede8d0", "#c0664f", "#6a969c"];

function Petalos() {
  const petalos = useRef(
    Array.from({ length: 16 }, (_, i) => {
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 120 + Math.random() * 90;
      return {
        dx: `${Math.cos(ang) * dist}px`,
        dy: `${Math.sin(ang) * dist - 40}px`,
        rot: `${Math.random() * 360}deg`,
        color: COLORES_PETALO[i % COLORES_PETALO.length],
        delay: `${Math.random() * 180}ms`,
      };
    }),
  ).current;
  return (
    <div className="pointer-events-none absolute left-1/2 top-[88px] w-0 h-0" aria-hidden="true">
      {petalos.map((p, i) => (
        <span
          key={i}
          className="ses-petalo absolute w-4 h-4 -ml-2 -mt-2 opacity-0"
          style={{ background: p.color, borderRadius: "50% 50% 50% 0", animationDelay: p.delay, "--dx": p.dx, "--dy": p.dy, "--rot": p.rot } as CSSProperties}
        />
      ))}
    </div>
  );
}

function Dato({ texto }: { texto: string }) {
  // Compacto: una línea que se abre al tocarla (lo principal del cierre es
  // contar cómo salió; el dato es un extra).
  const t = useTam();
  const [abierto, setAbierto] = useState(false);
  return abierto ? (
    <div className="ses-sube w-full rounded-[22px] bg-white border border-borde px-4 py-4 text-left">
      <span className={`block mb-1.5 font-semibold text-tinta-tenue ${t.ceja}`}>¿Sabías que…?</span>
      <span className={`block leading-relaxed text-tinta ${t.chico}`}>{texto}</span>
    </div>
  ) : (
    <button
      type="button"
      onClick={() => setAbierto(true)}
      className={`w-full min-h-12 flex items-center gap-3 rounded-[18px] bg-beige-serenidad border border-borde px-4 py-2.5 text-left font-semibold text-tinta cursor-pointer ${t.chico}`}
    >
      <Icono nombre="luz" className="w-8 h-8 shrink-0 text-tinta" relleno="#f4c372" />
      ¿Sabías que…? Tocá para ver un dato
    </button>
  );
}

// Una pregunta de la última pantalla, con opciones grandes.
function Pregunta<T extends string>({
  titulo,
  ayuda,
  opciones,
  valor,
  onElegir,
  enDos = false,
}: {
  titulo: string;
  // Cuatro opciones: en dos columnas.
  enDos?: boolean;
  ayuda?: string;
  opciones: { id: T; texto: string }[];
  valor: T | null;
  onElegir: (v: T) => void;
}) {
  const t = useTam();
  return (
    <fieldset className="m-0 p-0 border-0 grid gap-2">
      {/* Títulos y ayuda con las líneas parejas (sin una palabra sola abajo). */}
      <legend className={`w-full p-0 mb-1 font-semibold text-tinta [text-wrap:balance] ${t.cuerpo}`}>{titulo}</legend>
      {ayuda && <p className={`m-0 -mt-1 mb-1 text-tinta-tenue [text-wrap:pretty] ${t.chico}`}>{ayuda}</p>}
      {/* Las opciones toman el ancho de su texto, sin cortarlo («Más o menos»). */}
      <div className={enDos ? "grid grid-cols-2 gap-2" : "flex flex-wrap gap-2"} role="radiogroup" aria-label={titulo}>
        {opciones.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={valor === o.id}
            onClick={() => onElegir(o.id)}
            className={`flex-1 min-h-14 px-3 rounded-2xl border-2 font-semibold leading-tight ${enDos ? "" : "whitespace-nowrap"} cursor-pointer transition-colors ${t.chico} ${
              valor === o.id ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta"
            }`}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// Por qué no salió o qué ayuda hizo falta: opcional, con un toque.
const RAZONES_NO = ["Se cansó", "No entendió", "No tenía ganas", "Se sintió mal"];
const RAZONES_NO_PROPIA = ["Me cansé", "No entendí", "No tenía ganas", "Me sentí mal"];
const AYUDAS = ["Recordarle los pasos", "Ayuda para empezar", "Acompañarle de cerca", "La hicimos más corta"];
const AYUDAS_PROPIA = ["Me recordaron los pasos", "Ayuda para empezar", "Me acompañaron", "La hice más corta"];

// El cierre: el festejo y, si se registra, una sola pregunta con tres
// botones grandes. «Sí» guarda al tocarlo; «En parte» y «Hoy no» abren
// motivos opcionales (sin texto obligatorio) y «Guardar». En ejercicio,
// antes, cómo se siente (seguridad). «¿Qué tan fácil fue?» solo a veces
// (preguntarFacil), opcional.
// `extras`: lo que va antes de la pregunta (lo que armaron, el álbum, la
// misión), cuando todo el cierre es una sola pantalla.
export function Cierre({ e, extras = null, compacto = false }: { e: De<"cierre">; extras?: ReactNode; compacto?: boolean }) {
  const { datos, terminar, registro, participante, large, paradaAntes, respuestas, responder, guion, preguntarFacil } = useSesion();
  const tieneJuego = guion.escenas.some((x) => x.tipo === "juego");
  const sentir = valorUno(respuestas, "sentir") as "bien" | "cansado" | "molestia" | null;
  const t = useTam();
  const [v, setV] = useState<"partial" | "no" | null>(null);
  // Vida diaria: cuánta ayuda hizo falta (opcional), para ver el cambio.
  const deVidaDiaria = registro && datos.modulo === "vida_diaria";
  const [ayuda, setAyuda] = useState<Ayuda | null>(null);
  // Ejercicio: si podía conversar mientras se movía (opcional).
  const [esfuerzo, setEsfuerzo] = useState<Esfuerzo | null>(null);
  const [motivos, setMotivos] = useState<string[]>([]);
  // Al elegir «En parte» o «Hoy no», los motivos quedan a la vista.
  const motivosRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (v) motivosRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [v]);
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(false);
  const clara = valorUno(respuestas, "_clara") as "si" | "masomenos" | "no" | null;
  const solo = participante || datos.modulo === "bienvenida";
  const ceja = paradaAntes ? "Por hoy, hasta acá" : solo ? "¡Llegaste al final!" : "¡Llegaron al final!";

  async function guardar(r: "done" | "partial" | "no" | null) {
    setGuardando(true);
    setError(false);
    const comentario = [...motivos, texto.trim()].filter(Boolean).join(". ");
    try {
      await terminar(registro && r ? { v: r, comentario: r === "done" ? undefined : comentario || undefined, ...(ayuda && r !== "no" ? { ayuda } : {}), ...(esfuerzo && r !== "no" ? { esfuerzo } : {}) } : undefined);
    } catch {
      setGuardando(false);
      setError(true);
    }
  }

  // En Vida diaria la ayuda ya se preguntó arriba: acá, qué pasó.
  const porQue = v === "no" || deVidaDiaria;
  const opcionesMotivo = porQue ? (participante ? RAZONES_NO_PROPIA : RAZONES_NO) : participante ? AYUDAS_PROPIA : AYUDAS;
  const boton = (activo: boolean) =>
    `w-full min-h-[60px] px-5 rounded-2xl border-2 font-semibold cursor-pointer transition-colors disabled:opacity-60 ${t.cuerpo} ${
      activo ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta hover:border-verde-serenidad"
    }`;

  return (
    <>
      <div className="relative flex flex-col items-center text-center pt-4">
        {!paradaAntes && <Petalos />}
        <div className={`ses-sube ${compacto ? "w-[84px] h-[84px]" : "w-[120px] h-[120px]"} rounded-full bg-white border border-borde flex items-center justify-center shadow-elevada`}>
          <Icono nombre={paradaAntes ? "corazon" : "estrella"} className={`${compacto ? "w-11 h-11" : "w-16 h-16"} text-tinta`} relleno="#f4c372" />
        </div>
        <Ceja como="h1">
          <span className={`block ${compacto ? "mt-3" : "mt-5"}`}>{ceja}</span>
        </Ceja>
        <p className={`m-0 max-w-md font-serif italic leading-snug text-verde-profundo ${t.grande}`}>{paradaAntes ? "Parar a tiempo también es cuidarse." : e.texto}</p>
      </div>

      <section className={`${compacto ? "mt-6 gap-6" : "mt-7 gap-5"} w-full grid text-left`}>
        {extras}
        {/* Ejercicio físico: cómo quedó el cuerpo (seguridad). */}
        {guion.ejercicio && (
          <>
            <Pregunta
              titulo={participante ? "¿Cómo te sentís ahora?" : "¿Cómo se siente ahora?"}
              opciones={[
                { id: "bien", texto: "Bien" },
                { id: "cansado", texto: "Con cansancio" },
                { id: "molestia", texto: "Con molestia" },
              ]}
              valor={sentir}
              onElegir={(x) => responder("sentir", x)}
            />
            {sentir === "cansado" && <p className={`ses-sube m-0 -mt-2 rounded-2xl bg-fila-fria px-4 py-3 leading-relaxed text-tinta ${t.chico}`}>Bien hecho. Por hoy alcanza; descansen un rato.</p>}
            {sentir === "molestia" && (
              <p className={`ses-sube m-0 -mt-2 rounded-2xl bg-alerta px-4 py-3 leading-relaxed text-alerta-texto ${t.chico}`}>Que descanse. Si la molestia sigue, contale a su equipo.</p>
            )}
            {registro && (
              <Pregunta
                titulo={participante ? "¿Podías conversar mientras te movías? (opcional)" : "¿Podía conversar mientras se movía? (opcional)"}
                opciones={NIVELES_ESFUERZO.map((n) => ({ id: n.valor, texto: n.texto }))}
                valor={esfuerzo}
                onElegir={(x) => setEsfuerzo(esfuerzo === x ? null : x)}
              />
            )}
            {esfuerzo === "no_podia" && (
              <p className={`ses-sube m-0 -mt-2 rounded-2xl bg-fila-fria px-4 py-3 leading-relaxed text-tinta ${t.chico}`}>
                {participante ? "Fue mucho esfuerzo. La próxima vez, andá más despacio y con más pausas." : "Fue mucho esfuerzo. La próxima vez, vayan más despacio y con más pausas."}
              </p>
            )}
          </>
        )}
        {/* Una sola calificación por actividad: en los juegos ya se
            preguntó en su cierre; en las extras (sin registro) no se pregunta. */}
        {preguntarFacil && registro && !tieneJuego && !deVidaDiaria && (
          <CalificacionFacil
            valor={clara ? dificultadDeClara[clara] : null}
            deVos={participante}
            large={large}
            onElegir={(d) => responder("_clara", d ? claraDeDificultad[d] : "")}
          />
        )}

        {deVidaDiaria && (
          <Pregunta
            titulo={participante ? "¿Cuánta ayuda necesitaste? (opcional)" : "¿Cuánta ayuda necesitó? (opcional)"}
            opciones={NIVELES_AYUDA.map((n) => ({ id: n.valor, texto: participante ? n.deVos : n.familia }))}
            valor={ayuda}
            onElegir={(x) => setAyuda(ayuda === x ? null : x)}
            enDos
          />
        )}

        {registro ? (
          <fieldset className="m-0 p-0 border-0 grid gap-2.5">
            <legend className={`w-full p-0 mb-1 font-semibold text-tinta [text-wrap:balance] ${t.cuerpo}`}>
              {participante ? "¿Pudiste hacer la actividad?" : "¿Pudieron hacer la actividad?"}
            </legend>
            <button
              type="button"
              disabled={guardando}
              onClick={() => guardar("done")}
              className={v ? boton(false) : `${boton(false)} !border-verde-profundo !bg-verde-profundo !text-white hover:!bg-tinta`}
            >
              {guardando && v === null ? "Guardando…" : participante ? "Sí, la hice" : "Sí, la hicimos"}
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" aria-pressed={v === "partial"} disabled={guardando} onClick={() => { setV("partial"); setMotivos([]); }} className={boton(v === "partial")}>
                En parte
              </button>
              <button type="button" aria-pressed={v === "no"} disabled={guardando} onClick={() => { setV("no"); setMotivos([]); }} className={boton(v === "no")}>
                Hoy no
              </button>
            </div>
            {v && (
              <div ref={motivosRef} className="ses-sube mt-2 grid gap-3 rounded-[22px] bg-white border border-borde px-4 py-4 scroll-mb-32">
                <p className={`m-0 font-semibold text-tinta ${t.chico}`}>
                  {!porQue ? (participante ? "¿Qué ayuda necesitaste? (opcional)" : "¿Qué ayuda necesitó? (opcional)") : "¿Por qué? (opcional)"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {opcionesMotivo.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={motivos.includes(r)}
                      onClick={() => setMotivos((xs) => (xs.includes(r) ? xs.filter((x) => x !== r) : [...xs, r]))}
                      className={`min-h-11 px-4 rounded-full border-[1.5px] font-semibold cursor-pointer ${t.chico} ${motivos.includes(r) ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde bg-white text-tinta-suave"}`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <textarea aria-label="Algo más que quieras contar (opcional)"
                  value={texto}
                  onChange={(ev) => setTexto(ev.target.value)}
                  rows={2}
                  placeholder="Si querés, contá algo más."
                  className={`w-full rounded-2xl border-[1.5px] border-borde-campo bg-campo px-4 py-3 font-sans leading-relaxed text-tinta resize-y ${t.chico}`}
                />
                {v === "no" && <p className={`m-0 text-tinta-tenue ${t.chico}`}>No pasa nada: queda registrado sin penalizar.</p>}
              </div>
            )}
          </fieldset>
        ) : null /* Que no se registra se dice al empezar (tablero), no al final. */}
        {error && <p className="m-0 text-base text-alerta-texto">No pudimos guardar. Revisá la conexión y probá de nuevo.</p>}
        {/* El dato, al final y opcional: primero se cuenta cómo salió. */}
        {!paradaAntes && e.dato && datos.sabiasQue && <Dato texto={datos.sabiasQue} />}
      </section>
      {(!registro || v) && <Pie etiqueta={guardando ? "Guardando…" : registro ? "Guardar y terminar" : "Terminar"} onClick={() => guardar(registro ? v : null)} habilitado={!guardando} solo />}
    </>
  );
}

// ─── Así se hace: las consignas juntas, en una pantalla ───
export function Pasos({ e }: { e: De<"pasos"> }) {
  const { tema, respuestas } = useSesion();
  const t = useTam();
  const pasos = e.pasos.filter((p) => !p.si || p.si.es.includes(valorUno(respuestas, p.si.clave) ?? ""));
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      <ol className="m-0 mt-5 p-0 list-none grid gap-3">
        {pasos.map((p, i) => (
          <li key={p.titulo} className="ses-sube flex items-center gap-4 rounded-[24px] bg-white border border-borde px-4 py-3.5" style={{ animationDelay: `${i * 90}ms` }}>
            <span className="relative shrink-0 w-[76px] h-[76px] rounded-full flex items-center justify-center" style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${tema.claro})` }}>
              <Icono nombre={p.icono} className="w-12 h-12 text-tinta" relleno={tema.relleno} />
              <span className="absolute -top-1 -left-1 w-7 h-7 rounded-full bg-verde-profundo text-white text-base font-semibold flex items-center justify-center">{i + 1}</span>
            </span>
            <span className="min-w-0">
              <span className={`block font-semibold text-tinta ${t.cuerpo}`}>{p.titulo}</span>
              <span className={`block leading-snug text-tinta-suave ${t.chico}`}>{p.texto}</span>
            </span>
          </li>
        ))}
      </ol>
      <Pie etiqueta={e.parte === "durante" ? "Listo" : "Empezar"} />
    </>
  );
}

// Mientras se hace: el video en bucle, sin sonido, si sus segundos están
// marcados (lib/sesiones/clips.ts); si no, los dibujos del movimiento.
// Con el video marcado, va debajo de lo que hay que tocar (`despues`): el
// movimiento ya lo vieron al alistarse.
export function GuiaMovimiento({ guia, despues = false }: { guia?: PasoGuia[]; despues?: boolean }) {
  const { tema, datos, respuestas, guion } = useSesion();
  const t = useTam();
  const [video, setVideo] = useState(false);
  const pasos = (guia ?? []).filter((p) => !p.si || p.si.es.includes(valorUno(respuestas, p.si.clave) ?? ""));
  const clip = clipDe(guion.codigo, datos.videoUrl, respuestas);
  if (clip) return despues ? <MovimientoEnBucle clip={clip} /> : null;
  if (despues) return null;
  const conVideo = !!datos.videoUrl && clip === undefined;
  if (pasos.length === 0 && !conVideo) return null;
  return (
    <div className="mt-4">
      {pasos.length > 0 && (
        <ol className="m-0 p-0 list-none flex justify-center gap-2" aria-label="Cómo se hace">
          {pasos.map((p, i) => (
            <li key={p.titulo} className="flex-1 max-w-[110px] flex flex-col items-center gap-1 text-center">
              <span className="relative w-14 h-14 rounded-full flex items-center justify-center bg-white border border-borde">
                <Icono nombre={p.icono} className="w-9 h-9 text-tinta" relleno={tema.relleno} />
                <span className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-verde-profundo text-white text-[14px] font-semibold flex items-center justify-center">{i + 1}</span>
              </span>
              <span className="text-base leading-tight font-semibold text-tinta-suave">{p.titulo}</span>
            </li>
          ))}
        </ol>
      )}
      {conVideo && (
        <div className="mt-3 flex flex-col items-center">
          {video ? (
            <video src={datos.videoUrl!} poster={datos.posterUrl} autoPlay loop muted playsInline className="w-full max-w-[280px] rounded-2xl bg-tinta" style={{ maxHeight: 220 }} />
          ) : null}
          <button type="button" onClick={() => setVideo((v) => !v)} className={`mt-2 border-0 bg-transparent p-0 min-h-11 inline-flex items-center font-semibold text-verde-profundo underline decoration-dotted cursor-pointer ${t.chico}`}>
            {video ? "Ocultar el video" : "Ver el movimiento"}
          </button>
        </div>
      )}
    </div>
  );
}

// Antes de un desafío (doble tarea): se ofrece, no se impone.
function OfertaDesafio() {
  const { responder, participante } = useSesion();
  const t = useTam();
  return (
    <>
      <Ceja>Opcional</Ceja>
      <Titulo>¿Quieren sumarle un reto?</Titulo>
      <Nota className="mt-2">
        {participante ? "Un reto para la mente mientras te movés. Solo si te sentís firme." : "Un reto para la mente mientras se mueve. Solo si ya domina el ejercicio y se siente firme."}
      </Nota>
      <div className="mt-6 grid gap-2.5">
        <button
          type="button"
          onClick={() => responder("_reto", "si")}
          className={`min-h-16 rounded-[22px] border-0 bg-verde-profundo text-white font-semibold cursor-pointer hover:bg-tinta ${t.cuerpo}`}
        >
          Sí, sumemos un reto
        </button>
        <button
          type="button"
          onClick={() => responder("_reto", "no")}
          className={`min-h-16 rounded-[22px] border-[1.5px] border-borde bg-white text-tinta font-semibold cursor-pointer hover:border-verde-serenidad ${t.cuerpo}`}
        >
          Ahora no, terminar el ejercicio
        </button>
      </div>
    </>
  );
}

// Alistarse, en una sola pantalla, para los ejercicios con video: cómo se
// hace, qué tener a mano y cuándo parar. «Empezar» va directo al ejercicio.
function Preparacion({ e }: { e: De<"grupo"> }) {
  const { guion, datos, respuestas, participante } = useSesion();
  const t = useTam();
  const clip = clipDe(guion.codigo, datos.videoUrl, respuestas);
  const video = e.partes.find((p) => p.tipo === "video");
  const pasos = e.partes.find((p): p is De<"pasos"> => p.tipo === "pasos");
  const elegir = e.partes.filter((p) => p.tipo === "elegir");
  const lugar = e.partes.filter((p) => p.tipo === "cuidados" || p.tipo === "antes" || p.tipo === "preparar");
  const otras = e.partes.filter((p) => !["elegir", "video", "pasos", "cuidados", "antes", "preparar"].includes(p.tipo));
  const trabajo = guion.escenas.find((x): x is De<"manosLibres"> => x.tipo === "manosLibres");
  const falta = elegir.some((x) => !puedeSeguir(x, respuestas));
  const quien = nombrePila(datos.nombre) ?? "la persona que acompañás";
  const bloque = "mt-8 pt-6 border-t border-borde-suave flex flex-col";
  return (
    <>
      <EnGrupo.Provider value={true}>
        <Titulo>{pasos?.titulo ?? "Así se hace"}</Titulo>
        {elegir.map((x, i) => (
          <NivelTitulo.Provider key={`e${i}`} value="h2">
            <div className="mt-5 flex flex-col">
              <VistaEscena e={x} />
            </div>
          </NivelTitulo.Provider>
        ))}
        {clip && (
          <div className="mt-4">
            <VerMovimiento clip={clip} textos={trabajo?.fases.map((f) => f.texto) ?? []} />
            {clip.aviso && <p className={`m-0 mt-3 rounded-2xl bg-aviso px-4 py-3 leading-snug font-medium text-aviso-texto ${t.chico}`}>{clip.aviso}</p>}
          </div>
        )}
        {/* Un video sin segundos marcados (subieron otro) se ve entero. */}
        {clip === undefined && video && <VistaEscena e={{ ...video, titulo: "El video" } as Escena} />}
        {pasos && !falta && <PasosEnFila e={pasos} />}
        <NivelTitulo.Provider value="h2">
          {[...lugar, ...otras].map((x, i) => (
            <div key={i} className={bloque}>
              <VistaEscena e={x} />
            </div>
          ))}
        </NivelTitulo.Provider>
      </EnGrupo.Provider>
      {datos.indicacionIndividual && (
        <p className={`m-0 mt-6 rounded-2xl bg-verde-tenue border border-verde-serenidad/40 px-4 py-3 text-tinta ${t.chico}`}>
          <strong>Indicación de {participante ? "tu" : "su"} equipo:</strong> {datos.indicacionIndividual}
        </p>
      )}
      {!participante && !falta && <p className={`m-0 mt-6 text-center font-semibold text-tinta ${t.cuerpo}`}>Llamá a {quien} y, cuando estén en posición, empiecen.</p>}
      <Pie etiqueta={falta ? "Elegí una forma" : "Empezar"} habilitado={!falta} />
    </>
  );
}

// Las indicaciones con su dibujo, en renglones cortos.
function PasosEnFila({ e }: { e: De<"pasos"> }) {
  const { tema, respuestas } = useSesion();
  const t = useTam();
  const pasos = e.pasos.filter((p) => !p.si || p.si.es.includes(valorUno(respuestas, p.si.clave) ?? ""));
  if (!pasos.length) return null;
  return (
    <ol className="m-0 mt-5 p-0 list-none grid gap-3">
      {pasos.map((p) => (
        <li key={p.titulo} className={`flex items-center gap-3.5 leading-snug text-tinta ${t.cuerpo}`}>
          <Icono nombre={p.icono} className="w-11 h-11 shrink-0 text-tinta" relleno={tema.relleno} />
          {p.texto}
        </li>
      ))}
    </ol>
  );
}

// Varias pantallas cortas juntas (ver agruparEscenas): cada parte como
// siempre, una debajo de la otra, y un solo botón al final.
function Grupo({ e }: { e: De<"grupo"> }) {
  const { participante } = useSesion();
  const conVideo = e.partes.some((p) => p.tipo === "video");
  const conPreparar = e.partes.some((p) => p.tipo === "preparar");
  const ultima = e.partes[e.partes.length - 1];
  // El formato nuevo (con momentos) usa siempre «Siguiente».
  const nuevo = e.partes.some((p) => p.momento);
  const etiqueta = nuevo ? "Siguiente" : ultima.tipo === "consigna" ? (ultima.paso ? "Hecho" : "Siguiente") : conVideo ? (participante ? "Ya lo vi" : "Ya lo vimos") : "Siguiente";
  const [bloqueadas, setBloqueadas] = useState<string[]>([]);
  const bloquear = useCallback(
    (parte: string, bloquea: boolean) => setBloqueadas((xs) => (bloquea ? (xs.includes(parte) ? xs : [...xs, parte]) : xs.filter((x) => x !== parte))),
    [],
  );
  return (
    <BloqueoGrupo.Provider value={bloquear}>
      {conPreparar && <YaLaHicieron />}
      <EnGrupo.Provider value={true}>
        {e.partes.map((p, i) => (
          <div key={i} className={`flex flex-col ${i > 0 ? "mt-9 pt-7 border-t border-borde-suave" : ""}`}>
            <NivelTitulo.Provider value={i > 0 ? "h2" : "h1"}>
              <VistaEscena e={p} />
            </NivelTitulo.Provider>
          </div>
        ))}
      </EnGrupo.Provider>
      <Pie etiqueta={etiqueta} habilitado={bloqueadas.length === 0} />
    </BloqueoGrupo.Provider>
  );
}

// ─── El umbral: de «antes» a «durante», el momento de llamar a la persona ───
function Umbral({ e }: { e: De<"umbral"> }) {
  const { mapa, participante, guion, datos } = useSesion();
  const t = useTam();
  const durante = mapa[1];
  const quien = nombrePila(datos.nombre) ?? "la persona que acompañás";
  const m = MOMENTO[durante.momento];
  // Si lo que sigue también es solo de la familia (cocinar), no hay a quién
  // llamar todavía: «manos a la obra».
  const llamar = !participante && mapa[0].momento === "vos" && durante.momento !== "vos";
  return (
    <>
      <div className="flex-1 flex flex-col items-center justify-center text-center">
        <span className="w-28 h-28 rounded-full flex items-center justify-center" style={{ background: m.fondo, color: m.tinta }}>
          <DibujoMomento m={durante.momento} className="w-14 h-14" />
        </span>
        <Ceja>{llamar ? "Todo listo" : "Parte 2 de 3"}</Ceja>
        <Titulo>{llamar ? `Ahora sí: llamá a ${quien}` : durante.momento === "vos" ? "Ahora sí, manos a la obra" : e.titulo}</Titulo>
        <p className={`m-0 mt-3 max-w-sm font-semibold ${t.cuerpo}`} style={{ color: m.tinta }}>
          {participante ? m.propia : m.etiqueta}
        </p>
        <p className={`m-0 mt-2 max-w-sm leading-relaxed text-tinta-suave ${t.cuerpo}`}>{durante.texto}</p>
        {/* La frase para invitar a la persona, solo si es con ella. */}
        {guion.invitacion && durante.momento !== "vos" && <p className={`m-0 mt-5 max-w-sm font-serif italic leading-snug text-tinta ${t.grande}`}>«{guion.invitacion}»</p>}
      </div>
      <Pie etiqueta="Empezar" />
    </>
  );
}

export function VistaEscena({ e }: { e: Escena }) {
  const { respuestas } = useSesion();
  if (esDesafio(e) && !valorUno(respuestas, "_reto")) return <OfertaDesafio />;
  switch (e.tipo) {
    case "grupo":
      if (e.preparacion) return <Preparacion e={e} />;
      if (e.forma === "alistarse") return <Alistarse e={e} />;
      if (e.forma === "juntos") return <Juntos e={e} />;
      if (e.forma === "trabajo") return <ConConsigna e={e} />;
      if (e.forma === "cierre") return <ComoNosFue e={e} />;
      return <Grupo e={e} />;
    case "pasos":
      return <Pasos e={e} />;
    case "seguridad":
      return <Seguridad />;
    case "preparar":
      return <Preparar e={e} />;
    case "video":
      return <Video e={e} />;
    case "consigna":
      return <Consigna e={e} />;
    case "decir":
      return <Decir e={e} />;
    case "elegir":
      return <Elegir e={e} />;
    case "lista":
      return <Lista e={e} />;
    case "ordenar":
      return <Ordenar e={e} />;
    case "repeticiones":
      return <Repeticiones e={e} />;
    case "tiempo":
      return <Tiempo e={e} />;
    case "ritmo":
      return <Ritmo e={e} />;
    case "leer":
      return <Leer e={e} />;
    case "material":
      return <Material e={e} />;
    case "descanso":
      return <Descanso e={e} />;
    case "sentir":
      return <Sentir e={e} />;
    case "repaso":
      return <Repaso e={e} />;
    case "mision":
      return <Mision e={e} />;
    case "cuidados":
      return <Cuidados e={e} />;
    case "cierre":
      return <Cierre e={e} />;
    case "reto":
      return <Reto e={e} />;
    case "colores":
      return <Colores e={e} />;
    case "orientacion":
      return <Orientacion e={e} />;
    case "objetos":
      return <Objetos e={e} />;
    case "reaccion":
      return <Reaccion e={e} />;
    case "juego":
      return <EscenaJuego />;
    case "antes":
      return <Antes e={e} />;
    case "manosLibres":
      return <ManosLibres e={e} />;
    case "cartas":
      return <Cartas e={e} />;
    case "musica":
      return <Musica e={e} />;
    case "recuerdo":
      return <Recuerdo e={e} />;
    case "umbral":
      return <Umbral e={e} />;
  }
}

// El juego dentro de la sesión: arranca directo, con todo dentro de su
// cuadro; «Siguiente» se habilita recién al terminar los ejercicios. Lo que
// responden en «¿Cómo le resultó?» queda en _dificultad (sugiere el nivel).
const JuegoInteractivo = lazy(() => import("../actividades/interactivas/Marco"));

function EscenaJuego() {
  const { datos, large, responder, registro, participante } = useSesion();
  const [terminado, setTerminado] = useState(false);
  const extras = datos.extras?.modo === "interactiva" ? (datos.extras as unknown as ExtrasInteractiva) : null;
  return (
    <>
      <div className="pt-1">
        {extras ? (
          <Suspense fallback={<div className="min-h-[320px] rounded-[28px] bg-beige-serenidad/60" aria-busy="true" />}>
            <JuegoInteractivo
              extras={extras}
              size={large ? "large" : "compact"}
              enSesion={{
                onTerminado: () => setTerminado(true),
                onReiniciar: () => setTerminado(false),
                onDificultad: (d) => responder("_dificultad", d ?? ""),
                calificar: registro,
                deVos: participante,
              }}
            />
          </Suspense>
        ) : (
          <p className="m-0 text-[17px] text-tinta-suave">Este juego no está disponible por ahora.</p>
        )}
      </div>
      <Pie etiqueta="Siguiente" habilitado={terminado} compacto />
    </>
  );
}
