import { useEffect, useState } from "react";
import { Modal } from "../../ui/Modal";
import { audioNativo, seguirPantallaTV } from "../../../lib/movimiento/audioNativo";
import { esNativa, plataforma } from "../../../lib/plataforma";

// «Ver en la TV»: guía corta para jugar viendo la TV o un monitor grande.
// Ninguna app puede prender por su cuenta «Duplicar pantalla» (iPhone) o
// «Transmitir pantalla» (Android): lo hace la persona desde el teléfono. El
// juego ya ocupa toda la pantalla, así que en la TV se ve solo el juego.
//   - App del iPhone: se da cuenta cuando la pantalla llega a la TV y lo
//     confirma.
//   - Computadora: pantalla completa (y cómo mandar la pestaña a una TV).

type Dispositivo = "iphone" | "android" | "computadora";

function dispositivo(): Dispositivo {
  if (plataforma === "ios") return "iphone";
  if (plataforma === "android") return "android";
  if (typeof navigator === "undefined") return "computadora";
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Android/.test(ua)) return "android";
  return "computadora";
}

export function VerEnTV({ large = false }: { large?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [tv, setTv] = useState(false);
  useEffect(() => seguirPantallaTV(setTv), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-borde bg-white px-6 font-semibold text-tinta cursor-pointer hover:border-verde-serenidad focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital ${large ? "min-h-16 text-[19px]" : "min-h-14 text-[17px]"}`}
      >
        <IconoTV />
        {tv ? "Ya se ve en la TV" : "Ver en la TV"}
      </button>
      {abierto && <Guia tv={tv} onClose={() => setAbierto(false)} />}
    </>
  );
}

function Guia({ tv, onClose }: { tv: boolean; onClose: () => void }) {
  const d = dispositivo();
  const [completa, setCompleta] = useState(() => typeof document !== "undefined" && !!document.fullscreenElement);
  const puedeCompleta = d === "computadora" && typeof document !== "undefined" && !!document.documentElement.requestFullscreen;

  function pantallaCompleta() {
    void document.documentElement
      .requestFullscreen()
      .then(() => {
        setCompleta(true);
        onClose();
      })
      .catch(() => {});
  }

  const pasos: string[] =
    d === "iphone"
      ? [
          "Prendé la TV o el Apple TV. Tiene que estar en el mismo wifi que el teléfono.",
          "Abrí el Centro de control: deslizá hacia abajo desde la esquina de arriba a la derecha.",
          "Tocá «Duplicar pantalla» (los dos rectángulos) y elegí tu TV.",
          "Volvé al juego y acostá el teléfono de lado: así el juego llena la TV.",
        ]
      : d === "android"
        ? [
            "Prendé la TV. Tiene que estar en el mismo wifi que el teléfono.",
            "Deslizá dos veces hacia abajo desde arriba de la pantalla.",
            "Tocá «Transmitir pantalla» (en Samsung se llama «Smart View») y elegí tu TV.",
            "Volvé al juego y acostá el teléfono de lado: así el juego llena la TV.",
          ]
        : [
            "Si el monitor o la TV están conectados a la computadora, llevá esta ventana a esa pantalla.",
            "Tocá «Pantalla completa». Para salir, la tecla Esc.",
            "¿TV con Chromecast? En Chrome: menú ⋮ → «Enviar» → elegí la TV y «Enviar pestaña».",
          ];

  return (
    <Modal onClose={onClose}>
      <h2 className="m-0 mb-4 font-serif text-[24px] leading-tight text-tinta">Ver el juego en la TV</h2>
      <ol className="m-0 grid list-none gap-3 p-0">
        {pasos.map((p, i) => (
          <li key={p} className="flex gap-3 text-[17px] leading-snug text-tinta">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fondo-papel font-bold text-verde-profundo">
              {i + 1}
            </span>
            <span className="pt-1">{p}</span>
          </li>
        ))}
      </ol>
      {esNativa && audioNativo && (
        <p role="status" aria-live="polite" className={`m-0 mt-5 rounded-2xl px-4 py-3 text-[16px] font-semibold ${tv ? "bg-[#e3efe6] text-verde-profundo" : "bg-fondo-papel text-tinta-suave"}`}>
          {tv ? "Listo: el juego ya se ve en la TV." : "Esperando la TV…"}
        </p>
      )}
      <div className="mt-5 grid gap-3">
        {puedeCompleta && !completa && (
          <button type="button" onClick={pantallaCompleta} className="min-h-14 rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer hover:bg-tinta">
            Pantalla completa
          </button>
        )}
        <button type="button" onClick={onClose} className="min-h-14 rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold text-tinta cursor-pointer">
          {tv ? "Volver al juego" : "Listo"}
        </button>
      </div>
    </Modal>
  );
}

function IconoTV() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="4" width="19" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}
