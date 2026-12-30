import { useEffect, useMemo, useRef, useState } from "react";
import type { Escena } from "../../lib/sesiones";
import { plantilla, valorLista, valorUno } from "../../lib/sesiones";
import { lineaManosLibres, lineaMusica, numeroEnPalabras, vocesDe, type Tramo } from "../../lib/sesiones/manosLibres";
import { Musica as MotorMusica, campanita } from "../../lib/musica";
import { detenerVoz, lecturaDisponible, leerEnVoz, precargarVoz } from "../../lib/voz";
import { useMantenerPantalla } from "../../lib/useMantenerPantalla";
import { Icono } from "./Icono";
import { Nota, Pie, Titulo } from "./comun";
import { useSesion, useTam } from "./contexto";
import { DibujoMomento } from "./Momentos";
import { Repeticiones } from "./Escenas";
import { Grabadora, type NotaDeVoz } from "./Grabadora";
import { esMazoDePreguntas } from "../../lib/sesiones/tresPantallas";
import { hayRecuerdo } from "../../lib/recuerdos";
import { clipDe, parDe } from "../../lib/sesiones/clips";
import { VideoMovimiento } from "./VideoMovimiento";

// Escenas del formato nuevo de actividades en casa: el teléfono avisa en
// qué momento está (solo vos, en la mesa o en la pantalla) y, cuando queda
// en la mesa, guía solo, en voz alta, sin que haga falta tocarlo.

type De<T extends Escena["tipo"]> = Extract<Escena, { tipo: T }>;

// ─── Solo vos: antes de llamar a la persona ───
export function Antes({ e }: { e: De<"antes"> }) {
  const { tema } = useSesion();
  const t = useTam();
  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      <ul className="m-0 mt-5 p-0 list-none grid gap-2">
        {e.items.map((it) => (
          <li key={it.texto} className={`flex items-center gap-3.5 rounded-[18px] bg-white border border-borde px-4 py-3 leading-snug text-tinta ${t.cuerpo}`}>
            <Icono nombre={it.icono} className="w-10 h-10 shrink-0 text-tinta" relleno={tema.relleno} />
            {it.texto}
          </li>
        ))}
      </ul>
      {e.consejo && (
        <p className={`m-0 mt-3 flex items-center gap-3 leading-snug text-tinta ${t.cuerpo}`}>
          <Icono nombre={e.consejo.icono} className="w-8 h-8 shrink-0 text-tinta" relleno={tema.relleno} />
          {e.consejo.texto}
        </p>
      )}
      <p className={`m-0 mt-4 flex items-start gap-3 rounded-[18px] bg-seccion-fria px-4 py-3.5 leading-snug text-tinta ${t.cuerpo}`}>
        <span className="shrink-0 w-10 h-10 rounded-full bg-white flex items-center justify-center text-verde-profundo">
          <DibujoMomento m="mesa" className="w-6 h-6" />
        </span>
        <span>
          <strong className="block font-semibold text-verde-profundo">El teléfono</strong>
          {e.telefono}
        </span>
      </p>
      <Pie etiqueta="Siguiente" />
    </>
  );
}

// ─── El avance de una línea de tiempo (pausable) ───
function useLinea(linea: Tramo[], { corriendo, alCambiar, alTerminar }: { corriendo: boolean; alCambiar: (t: Tramo, i: number) => void; alTerminar: () => void }) {
  const [pos, setPos] = useState({ i: 0, dentro: 0 });
  const cambiar = useRef(alCambiar);
  const terminar = useRef(alTerminar);
  cambiar.current = alCambiar;
  terminar.current = alTerminar;
  useEffect(() => {
    if (!corriendo) return;
    const id = setInterval(() => {
      setPos((p) => {
        if (p.i >= linea.length) return p;
        const dentro = p.dentro + 0.1;
        if (dentro < linea[p.i].segundos) return { ...p, dentro };
        return { i: p.i + 1, dentro: 0 };
      });
    }, 100);
    return () => clearInterval(id);
  }, [corriendo, linea]);
  const [anunciado, setAnunciado] = useState(-1);
  useEffect(() => {
    if (!corriendo || anunciado === pos.i) return;
    setAnunciado(pos.i);
    if (pos.i >= linea.length) terminar.current();
    else cambiar.current(linea[pos.i], pos.i);
  }, [corriendo, pos.i, anunciado, linea]);
  return { ...pos, tramo: linea[Math.min(pos.i, linea.length - 1)], fin: pos.i >= linea.length };
}

// Botón redondo de control (pausa, más despacio, voz).
function Control({ onClick, presionado, children, etiqueta }: { onClick: () => void; presionado?: boolean; children: React.ReactNode; etiqueta: string }) {
  const { large } = useSesion();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={presionado}
      className={`min-h-14 px-3.5 inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] font-semibold cursor-pointer transition-colors ${large ? "text-[18px]" : "text-base"} ${
        presionado ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde bg-white text-tinta hover:border-verde-serenidad"
      }`}
    >
      {children}
      <span>{etiqueta}</span>
    </button>
  );
}

const presionadoRelleno = (on: boolean) => (on ? "rgba(255,255,255,0.25)" : "var(--color-seccion-fria)");

const IconoPausa = ({ pausa }: { pausa: boolean }) =>
  pausa ? (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M5 3.5v11l9-5.5z" fill="currentColor" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <rect x="4" y="3.5" width="3.5" height="11" rx="1" fill="currentColor" />
      <rect x="10.5" y="3.5" width="3.5" height="11" rx="1" fill="currentColor" />
    </svg>
  );

// La voz guía si está encendida (y hay voz en el dispositivo); si no, una
// campanita marca cada cambio.
function useGuia() {
  const [voz, setVoz] = useState(lecturaDisponible);
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => void ctx.current?.close().catch(() => {}), []);
  const avisar = (texto: string | undefined, alTerminar?: () => void) => {
    if (voz && texto) leerEnVoz(texto, alTerminar ?? (() => {}));
    else {
      if (!ctx.current) {
        const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctx.current = new C();
      }
      campanita(ctx.current);
      alTerminar?.();
    }
  };
  return { voz, setVoz, avisar };
}

// Antes de empezar una parte con el teléfono en la mesa: qué va a pasar.
function AntesDeLaMesa({ texto }: { texto: string }) {
  const t = useTam();
  return (
    <div className="mt-6 rounded-[26px] bg-seccion-fria px-5 py-6 flex flex-col items-center text-center gap-4">
      <span className="w-20 h-20 rounded-full bg-white flex items-center justify-center text-verde-profundo">
        <DibujoMomento m="mesa" className="w-11 h-11" />
      </span>
      <p className={`m-0 leading-relaxed text-tinta ${t.cuerpo}`}>{texto}</p>
    </div>
  );
}

// ─── Manos libres: el teléfono cuenta y marca el ritmo ───
export function ManosLibres({ e }: { e: De<"manosLibres"> }) {
  const { siguiente, datos, tema, large, guion, respuestas, participante } = useSesion();
  const t = useTam();
  // `directo`: ya tocaron «Empezar» en la pantalla de alistarse.
  const [modo, setModo] = useState<"listo" | "voz" | "tocando">(e.directo ? "voz" : "listo");
  const [pausa, setPausa] = useState(false);
  const [lento, setLento] = useState(false);
  const { voz, setVoz, avisar } = useGuia();
  const linea = useMemo(() => lineaManosLibres(e, lento), [e, lento]);
  useEffect(() => precargarVoz(vocesDe(lineaManosLibres(e))), [e]);
  const corriendo = modo === "voz" && !pausa;
  useMantenerPantalla(modo === "voz");
  useEffect(() => () => detenerVoz(), []);
  const { tramo, dentro, fin } = useLinea(linea, {
    corriendo,
    alCambiar: (tr) => avisar(tr.voz),
    alTerminar: () => setTimeout(siguiente, 400),
  });

  if (modo === "tocando")
    return (
      <Repeticiones
        e={{ tipo: "repeticiones", titulo: e.titulo, nota: "Tocá el círculo cada vez que lo haga.", min: e.veces, max: e.veces, lados: !!e.lados, series: e.series, descansoEntre: e.descansoEntre, recordatorios: e.recordatorios, guia: e.guia }}
      />
    );

  if (modo === "listo")
    return (
      <>
        <Titulo>{e.titulo}</Titulo>
        {datos.indicacionIndividual && (
          <p className={`m-0 mt-4 rounded-2xl bg-verde-tenue border border-verde-serenidad/40 px-4 py-3 text-tinta ${t.chico}`}>
            <strong>Indicación de su equipo:</strong> {datos.indicacionIndividual}
          </p>
        )}
        <AntesDeLaMesa texto={e.nota} />
        <button
          type="button"
          onClick={() => setModo("tocando")}
          className={`mt-4 self-center min-h-12 px-4 border-0 bg-transparent text-tinta-suave underline decoration-dotted cursor-pointer ${t.chico}`}
        >
          Prefiero contar yo, tocando la pantalla
        </button>
        <Pie etiqueta="Empezar" onClick={() => setModo("voz")} />
      </>
    );

  const fase = tramo.tipo === "fase" ? e.fases[tramo.fase ?? 0] : null;
  const progreso = Math.min(1, dentro / tramo.segundos);
  const r = 100;
  const c = 2 * Math.PI * r;
  const tam = large ? 260 : 236;
  const recordatorio = tramo.rep ? e.recordatorios[(tramo.rep - 1 + (e.veces === 1 ? (tramo.serie ?? 1) - 1 : 0)) % e.recordatorios.length] : null;
  // Con el video marcado, acompaña cada repetición; si no, el dibujo.
  const clip = clipDe(guion.codigo, datos.videoUrl, respuestas);
  const enFase = tramo.tipo === "fase";
  const ladoVideo = tramo.lado ?? 0;
  const restan = Math.max(1, Math.ceil(tramo.segundos - dentro));
  const textoAhora = fase ? fase.texto : tramo.tipo === "inicio" && e.directo ? (participante ? "Dejá el teléfono a la vista" : "Dejen el teléfono a la vista") : tramo.texto;
  // Un rato seguido (una sola vez por serie) o una espera: cuánto falta.
  const cuenta = tramo.tipo !== "fin" && (!enFase || e.veces === 1);
  return (
    <>
      <Titulo className="sr-only">{e.titulo}</Titulo>
      <div className="flex flex-wrap items-center gap-2">
        {e.lados && tramo.lado !== undefined && (
          <span className={`inline-flex rounded-full px-3.5 py-1 font-semibold ${t.chico}`} style={{ background: `${tema.fuerte}26`, color: tema.tinta }}>
            {tramo.lado === 0 ? `Primero, ${e.lados.primero}` : `Ahora, ${e.lados.segundo}`}
          </span>
        )}
        {(e.series ?? 1) > 1 && tramo.serie && <span className={`font-semibold text-tinta-suave ${t.chico}`}>Vuelta {tramo.serie} de {e.series}</span>}
      </div>
      {clip ? (
        <div className="mt-3 flex flex-col items-center">
          <VideoMovimiento
            par={parDe(clip, tramo.fase ?? 0, ladoVideo)}
            clave={clip.ciclo ? `${tramo.serie}-${tramo.lado}` : `${tramo.serie}-${tramo.lado}-${tramo.rep ?? 0}-${tramo.fase ?? 0}`}
            segundos={tramo.segundos}
            ciclo={!!clip.ciclo}
            corriendo={corriendo && enFase}
            texto={textoAhora}
            cuenta={cuenta ? `${restan} s` : tramo.rep ? `${tramo.rep} de ${e.veces}` : undefined}
            dosRenglones={clip.dosRenglones}
            alto={large ? "clamp(200px, 100dvh - 560px, 52dvh)" : undefined}
            icono={fase?.icono}
          />
          <p className="sr-only" aria-live="polite">{textoAhora}</p>
          {recordatorio && <Nota className="mt-1.5 text-center">{recordatorio}</Nota>}
        </div>
      ) : (
      <div className="mt-5 flex flex-col items-center" aria-live="polite">
        <div className="relative" style={{ width: tam, height: tam }}>
          <svg viewBox="0 0 240 240" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle cx="120" cy="120" r="86" fill="#fff" />
            <circle cx="120" cy="120" r={r} fill="none" strokeWidth="14" stroke="var(--color-borde)" />
            <circle cx="120" cy="120" r={r} fill="none" strokeWidth="14" strokeLinecap="round" stroke={tema.fuerte} strokeDasharray={`${c * progreso} ${c}`} style={{ transition: "stroke-dasharray 100ms linear" }} />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center text-center px-10">
            {fase?.icono ? (
              <Icono nombre={fase.icono} className={large ? "w-28 h-28 text-tinta" : "w-24 h-24 text-tinta"} relleno={tema.relleno} />
            ) : tramo.tipo === "fin" ? (
              <span className={`font-serif text-tinta ${large ? "text-[46px]" : "text-[40px]"}`}>¡Bien!</span>
            ) : (
              <span className={`font-serif text-tinta ${large ? "text-[46px]" : "text-[40px]"}`}>{Math.max(1, Math.ceil(tramo.segundos - dentro))}</span>
            )}
          </span>
        </div>
        {tramo.rep && e.veces > 1 && (
          <p className={`m-0 mt-5 font-semibold text-tinta-suave ${t.cuerpo}`}>
            {numeroEnPalabras(tramo.rep)} de {e.veces}
          </p>
        )}
        <p key={`${tramo.tipo}-${tramo.rep}-${tramo.fase}`} className={`ses-sube m-0 mt-1 text-center font-serif leading-tight text-tinta ${large ? "text-[38px]" : "text-[32px]"}`}>
          {textoAhora}
        </p>
        {recordatorio && <Nota className="mt-3 text-center">{recordatorio}</Nota>}
      </div>
      )}
      {!fin && (
        <div className={`${clip ? "mt-3" : "mt-6"} flex flex-wrap justify-center gap-2`}>
          <Control
            etiqueta={pausa ? "Seguir" : "Pausa"}
            presionado={pausa}
            onClick={() => {
              if (!pausa) detenerVoz();
              setPausa(!pausa);
            }}
          >
            <IconoPausa pausa={pausa} />
          </Control>
          <Control etiqueta="Más lento" presionado={lento} onClick={() => setLento(!lento)}>
            <Icono nombre="reloj" className="w-6 h-6" relleno={presionadoRelleno(lento)} />
          </Control>
          {lecturaDisponible && (
            <Control
              etiqueta="Voz"
              presionado={voz}
              onClick={() => {
                if (voz) detenerVoz();
                setVoz(!voz);
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
                {voz ? <path d="M15.5 9a4 4 0 0 1 0 6" /> : <path d="M16 9l5 6M21 9l-5 6" />}
              </svg>
            </Control>
          )}
        </div>
      )}
      {e.directo && !fin && (
        <button
          type="button"
          onClick={() => {
            detenerVoz();
            setModo("tocando");
          }}
          className={`mt-1 self-center min-h-11 px-4 border-0 bg-transparent text-tinta-suave underline decoration-dotted cursor-pointer ${t.chico}`}
        >
          Prefiero contar yo, tocando la pantalla
        </button>
      )}
      <Pie etiqueta="Terminar acá" tono="suave" />
    </>
  );
}

// ─── El mazo de cartas ───
export function Cartas({ e }: { e: De<"cartas"> }) {
  const { tema, respuestas, responder, guion, large, participante } = useSesion();
  const t = useTam();
  const vistas = valorLista(respuestas, e.clave);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [final, setFinal] = useState(false);
  const carta = e.cartas.find((c) => c.id === abierta) ?? null;
  const abrir = (id: string) => {
    setAbierta(id);
    setFinal(false);
    if (!vistas.includes(id)) responder(e.clave, [...vistas, id]);
  };
  // Lo que dice la carta (con lo elegido antes) y qué preguntar: las de la
  // carta (otras formas de preguntarlo) o las del mazo.
  const tx = (x: string) => plantilla(x, guion, respuestas);
  const textoCarta = carta ? tx(carta.texto) : "";
  const propias = !!carta?.preguntas;
  const preguntas = carta ? (carta.preguntas ?? e.preguntas.map((p) => p.replace(/\{carta\}/g, textoCarta.replace(/[¡!…]/g, "").trim()))).map(tx) : [];
  const siNo = carta?.siNo ? tx(carta.siNo) : e.siNo;
  const listas = vistas.length >= e.minimo;

  if (carta)
    return (
      <>
        <Titulo className="sr-only">{e.titulo}</Titulo>
        <div
          key={carta.id}
          className="ses-voltea relative rounded-[28px] bg-white border-2 px-6 py-8 text-center shadow-[0_22px_44px_-30px_rgba(31,51,56,0.7)]"
          style={{ borderColor: tema.fuerte }}
        >
          <span className="absolute top-3 left-5 font-serif text-[56px] leading-none" style={{ color: tema.fuerte }} aria-hidden="true">
            “
          </span>
          {carta.etiqueta && <p className={`m-0 mb-3 font-semibold text-tinta-tenue ${t.ceja}`}>{tx(carta.etiqueta)}</p>}
          <p className={`m-0 font-serif leading-tight text-tinta ${textoCarta.length > 60 ? (large ? "text-[30px]" : "text-[25px]") : large ? "text-[40px]" : "text-[34px]"}`}>{textoCarta}</p>
          {carta.nota && <p className={`m-0 mt-4 leading-snug text-tinta-suave ${t.chico}`}>{tx(carta.nota)}</p>}
          {carta.final && (
            <div className="mt-5 min-h-[56px] flex items-center justify-center">
              {final ? (
                <p className={`ses-sube m-0 font-serif italic leading-tight ${large ? "text-[34px]" : "text-[28px]"}`} style={{ color: tema.tinta }}>
                  {carta.final}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setFinal(true)}
                  className={`min-h-14 px-6 rounded-full border-[1.5px] border-dashed font-semibold cursor-pointer bg-campo ${t.cuerpo}`}
                  style={{ borderColor: tema.fuerte, color: tema.tinta }}
                >
                  Ver el final
                </button>
              )}
            </div>
          )}
        </div>
        {(preguntas.length > 0 || !participante) && (
        <section className="mt-4 rounded-[22px] bg-fila-calida border border-borde px-4 py-4">
          {preguntas.length > 0 && (
          <h2 className={`m-0 mb-2 font-semibold text-tinta-tenue ${t.ceja}`}>{propias ? "Otra forma de preguntarlo" : participante ? "Pensá" : "Preguntale"}</h2>
          )}
          <ul className="m-0 p-0 list-none grid gap-2">
            {preguntas.map((p) => (
              <li key={p} className={`font-serif leading-snug text-tinta ${t.grande}`}>
                «{p}»
              </li>
            ))}
          </ul>
          {!participante && (
            <p className={`m-0 leading-snug text-tinta-suave ${t.chico} ${preguntas.length ? "mt-3 pt-3 border-t border-borde-suave" : ""}`}>
              <strong className="font-semibold text-tinta">Si no responde:</strong> {siNo}
            </p>
          )}
        </section>
        )}
        {vistas.length < e.cartas.length && (
          <button
            type="button"
            onClick={() => setAbierta(null)}
            className={`mt-4 self-center min-h-14 px-6 rounded-full border-[1.5px] border-verde-profundo bg-verde-tenue text-verde-profundo font-semibold cursor-pointer ${t.cuerpo}`}
          >
            Elegir otra carta
          </button>
        )}
        <Pie etiqueta="Siguiente" habilitado={listas} />
      </>
    );

  return (
    <>
      <Titulo>{e.titulo}</Titulo>
      {e.nota && <Nota className="mt-2">{e.nota}</Nota>}
      <div className="mt-5 grid grid-cols-3 gap-2.5">
        {e.cartas.map((c, i) => {
          const vista = vistas.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => abrir(c.id)}
              aria-label={vista ? `Carta ${i + 1}, ya salió: ${tx(c.etiqueta ?? c.texto)}` : `Carta ${i + 1}, boca abajo`}
              className="relative aspect-[3/4] rounded-[18px] border-0 p-2 cursor-pointer overflow-hidden active:scale-[0.97] transition-transform"
              style={
                vista
                  ? { background: "#fff", boxShadow: `inset 0 0 0 2px ${tema.fuerte}55` }
                  : { background: `radial-gradient(circle at 30% 25%, #fff 0%, ${tema.claro} 55%, ${tema.fuerte} 140%)`, boxShadow: "0 10px 22px -16px rgba(31,51,56,0.8)" }
              }
            >
              {vista ? (
                <span className={`flex h-full items-center justify-center text-center font-serif leading-tight text-tinta-suave line-clamp-5 ${large ? "text-[17px]" : "text-[15px]"}`}>{c.etiqueta ? tx(c.etiqueta) : tx(c.texto)}</span>
              ) : (
                <span className="flex h-full items-center justify-center" aria-hidden="true">
                  <span className="w-11 h-11 rounded-[22%_50%_50%_50%] bg-white/70 border-2 border-white flex items-center justify-center font-serif text-[24px] text-tinta">?</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className={`m-0 mt-4 text-center text-tinta-suave ${t.chico}`} aria-live="polite">
        {vistas.length > 0 && `Ya salieron ${vistas.length}. Pueden seguir con otra o pasar a lo siguiente.`}
      </p>
      <Pie etiqueta="Siguiente" habilitado={listas} />
    </>
  );
}

// ─── La música: la app la pone, cambia de parte y la corta sola ───
export function Musica({ e }: { e: De<"musica"> }) {
  const { siguiente, tema, large } = useSesion();
  const [empezada, setEmpezada] = useState(false);
  const [pausa, setPausa] = useState(false);
  const [latido, setLatido] = useState(0);
  const { voz, setVoz } = useGuia();
  const [linea] = useState(() => lineaMusica(e));
  const motor = useRef<MotorMusica | null>(null);
  useEffect(() => precargarVoz(vocesDe(linea)), [linea]);
  useMantenerPantalla(empezada);
  useEffect(
    () => () => {
      detenerVoz();
      motor.current?.cerrar();
    },
    [],
  );
  const decir = (texto?: string) => {
    if (!voz || !texto) return;
    motor.current?.bajar(true);
    leerEnVoz(texto, () => motor.current?.bajar(false));
  };
  const { tramo, i } = useLinea(linea, {
    corriendo: empezada && !pausa,
    alCambiar: (tr) => {
      if (tr.musica) motor.current?.tocar();
      else motor.current?.parar();
      decir(tr.voz);
    },
    alTerminar: () => setTimeout(siguiente, 400),
  });

  if (!empezada)
    return (
      <>
        <Titulo>{e.titulo}</Titulo>
        <AntesDeLaMesa texto={e.nota ?? "La app pone la música, dice qué hacer y la para sola. Subí el volumen del teléfono."} />
        <Pie
          etiqueta="Poner la música"
          onClick={() => {
            const m = new MotorMusica();
            m.onGolpe = (n) => setLatido(n);
            motor.current = m;
            setEmpezada(true);
          }}
        />
      </>
    );

  const alto = tramo.tipo === "alto";
  const parte = tramo.parte !== undefined && tramo.parte < e.partes.length ? e.partes[tramo.parte] : null;
  const etapas = [...e.partes.map((p) => p.titulo), "¡Alto!"];
  const etapa = tramo.parte ?? e.partes.length;
  const tam = large ? 240 : 220;
  return (
    <>
      <ol className="m-0 p-0 list-none flex gap-1.5" aria-label="Partes">
        {etapas.map((x, k) => (
          <li key={x} className="flex-1 min-w-0">
            <span className="block h-1.5 rounded-full" style={{ background: k <= etapa ? tema.fuerte : "var(--color-borde)" }} />
            <span className={`mt-1.5 block truncate font-semibold ${k === etapa ? "text-tinta" : "text-tinta-tenue"} ${large ? "text-[15px]" : "text-[13.5px]"}`}>{x}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-col items-center text-center" aria-live="polite">
        <div className="relative flex items-center justify-center" style={{ width: tam, height: tam }}>
          {/* Late con cada tiempo de la música. */}
          <span
            key={alto || pausa ? "quieto" : latido}
            className={`absolute inset-0 rounded-full ${alto || pausa ? "" : "ses-latido"}`}
            style={{
              background: alto ? "var(--color-alerta)" : `radial-gradient(circle at 35% 30%, #fff, ${tema.claro})`,
              boxShadow: alto ? "inset 0 0 0 6px var(--color-alerta-borde)" : undefined,
            }}
            aria-hidden="true"
          />
          {alto ? (
            <span className={`relative font-serif text-alerta-texto ${large ? "text-[60px]" : "text-[52px]"}`}>¡Alto!</span>
          ) : (
            <Icono nombre={parte?.icono ?? "musica"} className="relative w-[55%] h-[55%] text-tinta" relleno="#fff" />
          )}
        </div>
        <p key={`${tramo.tipo}-${i}`} className={`ses-sube m-0 mt-6 font-serif leading-tight text-tinta ${large ? "text-[34px]" : "text-[29px]"}`}>
          {alto ? "Sin moverse, como estatuas" : tramo.tipo === "fin" ? "¡Muy bien!" : parte ? parte.titulo : tramo.tipo === "juego" ? "Ahora, el juego del alto" : "¡A moverse!"}
        </p>
        <Nota className="mt-2 max-w-sm">{alto ? "Cuando vuelva la música, siguen." : tramo.texto}</Nota>
      </div>
      {tramo.tipo !== "fin" && (
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Control
            etiqueta={pausa ? "Seguir" : "Pausa"}
            presionado={pausa}
            onClick={() => {
              if (pausa) {
                if (tramo.musica) motor.current?.tocar();
              } else {
                detenerVoz();
                motor.current?.parar();
              }
              setPausa(!pausa);
            }}
          >
            <IconoPausa pausa={pausa} />
          </Control>
          {lecturaDisponible && (
            <Control
              etiqueta="Voz"
              presionado={voz}
              onClick={() => {
                if (voz) {
                  detenerVoz();
                  motor.current?.bajar(false);
                }
                setVoz(!voz);
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
                {voz ? <path d="M15.5 9a4 4 0 0 1 0 6" /> : <path d="M16 9l5 6M21 9l-5 6" />}
              </svg>
            </Control>
          )}
        </div>
      )}
      <Pie etiqueta="Terminar acá" tono="suave" />
    </>
  );
}

// ─── Lo que quieran guardar de hoy ───
// `plegado`: dentro de la última pantalla, a un toque; se guarda al terminar.
export function Recuerdo({ e, plegado = false }: { e: De<"recuerdo">; plegado?: boolean }) {
  const { guion, respuestas, responder, guardarRecuerdo, siguiente, large, antesDeTerminar, participante } = useSesion();
  const t = useTam();
  const [voz, setVoz] = useState<NotaDeVoz | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(false);
  // Lo ya guardado (para no repetirlo si vuelven atrás y adelante).
  const guardado = useRef<string | null>(null);
  const salieron = e.desde.flatMap((clave) => {
    const mazo = guion.escenas.find((x) => x.tipo === "cartas" && x.clave === clave);
    if (mazo?.tipo !== "cartas") return [];
    // De las preguntas, la pregunta (no su título), y solo las preguntas.
    if (esMazoDePreguntas(mazo)) return mazo.cartas.filter((c) => valorLista(respuestas, clave).includes(c.id) && c.texto.trim().endsWith("?")).map((c) => plantilla(c.texto, guion, respuestas));
    return valorLista(respuestas, clave)
      .map((id) => mazo.cartas.find((c) => c.id === id))
      .filter((c) => !!c)
      .map((c) => plantilla(c.etiqueta ?? (c.final ? `${c.texto} ${c.final}` : c.texto), guion, respuestas));
  });
  const nota = valorUno(respuestas, e.clave) ?? "";
  const guardar = async () => {
    const firma = `${nota.trim()}|${voz ? voz.blob.size : 0}`;
    if (guardarRecuerdo && hayRecuerdo(nota, voz?.blob ?? null) && guardado.current !== firma) {
      setGuardando(true);
      setError(false);
      try {
        await guardarRecuerdo({ texto: nota, salieron, audio: voz });
        guardado.current = firma;
      } catch {
        setError(true);
        setGuardando(false);
        return false;
      }
      setGuardando(false);
    }
    return true;
  };
  const seguir = async () => {
    if (await guardar()) siguiente();
  };
  const [abierto, setAbierto] = useState(nota.trim().length > 0);
  // En la última pantalla no hay «Guardar y seguir»: se guarda al terminar.
  useEffect(() => {
    if (!plegado) return;
    antesDeTerminar.current = async () => {
      if (!(await guardar())) throw new Error("álbum");
    };
    return () => {
      antesDeTerminar.current = null;
    };
  });
  if (plegado && !abierto)
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={`w-full min-h-14 flex items-center gap-3 rounded-2xl border-[1.5px] border-borde bg-white px-4 py-2.5 text-left font-semibold text-tinta cursor-pointer hover:border-verde-serenidad ${t.cuerpo}`}
      >
        <Icono nombre="libro" className="w-8 h-8 shrink-0 text-tinta" relleno="#f4c372" />
        {participante ? "Guardar un recuerdo en el álbum" : "Guardar algo que contó en el álbum"}
      </button>
    );
  return (
    <div>
      <Titulo>{e.titulo}</Titulo>
      {e.nota && !plegado && <Nota className="mt-2">{e.nota}</Nota>}
      {salieron.length > 0 && !plegado && (
        <ul className="m-0 mt-5 p-0 list-none flex flex-wrap gap-2" aria-label="Lo que salió hoy">
          {salieron.map((x) => (
            <li key={x} className={`rounded-2xl bg-white border border-borde px-3.5 py-1.5 font-serif text-tinta ${t.cuerpo}`}>
              {x}
            </li>
          ))}
        </ul>
      )}
      <label className={`mt-5 block font-semibold text-tinta ${t.chico}`}>
        {participante ? "Algo que quieras guardar (opcional)" : "Algo que contó (opcional)"}
        <textarea
          value={nota}
          onChange={(ev) => responder(e.clave, ev.target.value)}
          rows={3}
          placeholder="Por ejemplo: «Mi papá decía “qué chiva” cuando llegaba la cosecha»."
          className={`mt-2 block w-full rounded-[18px] border-[1.5px] border-borde-campo bg-white px-4 py-3 font-normal leading-snug text-tinta placeholder:text-tinta-tenue focus:outline-none focus:border-verde-serenidad ${t.cuerpo}`}
        />
      </label>
      {guardarRecuerdo && (
        <>
          <p className={`m-0 mt-4 text-tinta-suave ${t.chico}`}>O grabalo con {participante ? "tu" : "su"} voz:</p>
          <Grabadora nota={voz} onNota={setVoz} large={large} />
          <p className={`m-0 mt-3 text-tinta-suave ${t.chico}`}>Lo que guarden queda en el álbum, en Mi semana. Solo lo ve la familia.</p>
        </>
      )}
      {error && (
        <p role="alert" className={`m-0 mt-3 text-alerta-texto ${t.chico}`}>
          No se pudo guardar. Revisá la conexión y probá de nuevo.
        </p>
      )}
      <Pie etiqueta={guardando ? "Guardando…" : hayRecuerdo(nota, voz?.blob ?? null) && guardarRecuerdo ? "Guardar y seguir" : "Siguiente"} habilitado={!guardando} onClick={seguir} />
    </div>
  );
}
