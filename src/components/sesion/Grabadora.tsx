import { useEffect, useRef, useState } from "react";

// Una nota de voz corta: grabar, escuchar, borrar. El audio queda en
// memoria hasta que la escena lo guarda (en el álbum).

export interface NotaDeVoz {
  blob: Blob;
  segundos: number;
}

const MAXIMO = 180; // tres minutos

const puedeGrabar = () => typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

function tipoGrabacion(): string | undefined {
  for (const t of ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"]) if (MediaRecorder.isTypeSupported?.(t)) return t;
  return undefined;
}

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Grabadora({ nota, onNota, large = false }: { nota: NotaDeVoz | null; onNota: (n: NotaDeVoz | null) => void; large?: boolean }) {
  const [estado, setEstado] = useState<"listo" | "grabando" | "error">("listo");
  const [segundos, setSegundos] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const inicio = useRef(0);
  const url = useRef<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = nota ? URL.createObjectURL(nota.blob) : null;
    setSrc(url.current);
  }, [nota]);
  useEffect(
    () => () => {
      rec.current?.stream.getTracks().forEach((t) => t.stop());
      if (url.current) URL.revokeObjectURL(url.current);
    },
    [],
  );
  useEffect(() => {
    if (estado !== "grabando") return;
    const id = setInterval(() => {
      const s = (Date.now() - inicio.current) / 1000;
      setSegundos(s);
      if (s >= MAXIMO) rec.current?.stop();
    }, 250);
    return () => clearInterval(id);
  }, [estado]);

  if (!puedeGrabar()) return null;

  const grabar = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = tipoGrabacion();
      const r = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
      const partes: Blob[] = [];
      r.ondataavailable = (ev) => ev.data.size && partes.push(ev.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const s = (Date.now() - inicio.current) / 1000;
        setEstado("listo");
        if (s >= 1 && partes.length) onNota({ blob: new Blob(partes, { type: r.mimeType || tipo || "audio/webm" }), segundos: s });
      };
      rec.current = r;
      inicio.current = Date.now();
      setSegundos(0);
      r.start(1000);
      setEstado("grabando");
    } catch {
      setEstado("error");
    }
  };

  const alto = large ? "min-h-[64px] text-[20px]" : "min-h-[56px] text-[17px]";

  if (nota && src && estado !== "grabando")
    return (
      <div className="mt-3 rounded-[18px] border-[1.5px] border-borde bg-white px-4 py-3">
        <p className={`m-0 mb-2 font-semibold text-tinta ${large ? "text-[18px]" : "text-[15px]"}`}>Nota de voz · {reloj(nota.segundos)}</p>
        <audio controls src={src} className="w-full" />
        <button
          type="button"
          onClick={() => onNota(null)}
          className={`mt-2 min-h-11 px-1 border-0 bg-transparent text-tinta-suave underline decoration-dotted cursor-pointer ${large ? "text-[18px]" : "text-[15px]"}`}
        >
          Borrarla y grabar otra
        </button>
      </div>
    );

  return (
    <div className="mt-3">
      {estado === "grabando" ? (
        <button
          type="button"
          onClick={() => rec.current?.stop()}
          className={`w-full ${alto} inline-flex items-center justify-center gap-3 rounded-full border-[1.5px] border-alerta-borde bg-alerta text-alerta-texto font-semibold cursor-pointer`}
        >
          <span className="w-3.5 h-3.5 rounded-sm bg-alerta-texto motion-safe:animate-pulse" aria-hidden="true" />
          Parar · {reloj(segundos)}
        </button>
      ) : (
        <button
          type="button"
          onClick={grabar}
          className={`w-full ${alto} inline-flex items-center justify-center gap-2.5 rounded-full border-[1.5px] border-verde-serenidad/50 bg-verde-tenue text-verde-profundo font-semibold cursor-pointer hover:bg-[#e6f0f0]`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
          </svg>
          Grabar una nota de voz
        </button>
      )}
      {estado === "error" && (
        <p role="alert" className={`m-0 mt-2 text-alerta-texto ${large ? "text-[18px]" : "text-[15px]"}`}>
          No pudimos usar el micrófono. Revisá el permiso en el teléfono, o escribilo.
        </p>
      )}
    </div>
  );
}
