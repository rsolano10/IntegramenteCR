import { useNavigate } from "react-router-dom";
import { emergencyContacts } from "../../lib/mockData";
import { BotonVolver } from "../../components/ui/BotonVolver";

const situations: { title: string; detail: string; to: string }[] = [
  { title: "Se cayó o se lastimó", detail: "Golpe, caída, dolor que antes no tenía.", to: "/app/alerta/caida" },
  {
    title: "Cambió de golpe",
    detail: "Confusión repentina, fiebre, ya no reconoce el lugar.",
    to: "/app/alerta/cambio",
  },
  { title: "No aparece / salió sin avisar", detail: "Se fue de la casa y no sé dónde está.", to: "/app/alerta/extravio" },
  {
    title: "Me preocupa que se lastime a propósito",
    detail: "Dijo que no quiere seguir viviendo, o algo parecido.",
    to: "/app/alerta/ideacion",
  },
  { title: "Sospecho maltrato o abandono", detail: "De parte de alguien que le cuida.", to: "/app/alerta/maltrato" },
];

// La misma guía, en primera persona, para quien la abre desde su propia
// cuenta de participante.
const situacionesPropias: { title: string; detail: string; to: string }[] = [
  { title: "Me caí o me lastimé", detail: "Un golpe, una caída o un dolor nuevo.", to: "/app/alerta/caida" },
  { title: "Me siento muy diferente de golpe", detail: "Confusión, fiebre o no reconozco dónde estoy.", to: "/app/alerta/cambio" },
  { title: "No quiero seguir viviendo", detail: "O siento que podría hacerme daño.", to: "/app/alerta/ideacion" },
  { title: "Alguien me trata mal", detail: "Maltrato o abandono de parte de quien me cuida.", to: "/app/alerta/maltrato" },
];

// The one visible, always-there door into the crisis screens — before this,
// ideación/maltrato only opened if someone typed the right phrase into the
// Dudas chat. Deliberately calm, not alarming: this is "help me find the
// right thing", not itself a declaration of emergency.
export function Emergencia({ participante = false }: { participante?: boolean }) {
  const navigate = useNavigate();
  const lista = participante ? situacionesPropias : situations;

  return (
    <div className="im-in">
      <BotonVolver respaldo={participante ? "/app/participante/ayuda" : "/app/hoy"} className="mb-2" />
      <p className="m-0 mb-2.5 text-[14px] sm:text-sm tracking-[0.16em] uppercase text-tinta-suave">¿Qué está pasando?</p>
      <h1 className="font-serif font-normal text-[26px] sm:text-[34px] leading-[1.16] m-0 mb-3">Contame para orientarte mejor</h1>
      <p className="m-0 mb-7 text-base sm:text-[17px] leading-relaxed text-tinta-suave">
        Elegí lo que más se parece a lo que está pasando. Si es una urgencia médica que no puede esperar, llamá al{" "}
        <strong className="text-tinta">9‑1‑1</strong> ahora mismo.
      </p>

      <div className="grid gap-2.5 mb-6">
        {lista.map((s) => (
          <button
            key={s.to}
            type="button"
            onClick={() => navigate(s.to)}
            className="text-left px-5 py-4 rounded-2xl border-[1.5px] border-borde bg-white cursor-pointer hover:border-verde-serenidad"
          >
            <strong className="block text-[17px] mb-1">{s.title}</strong>
            <span className="text-base text-tinta-suave">{s.detail}</span>
          </button>
        ))}
      </div>

      <div className="bg-alerta border border-alerta-borde rounded-2xl p-4.5 flex items-center justify-between gap-3 flex-wrap mb-8">
        <span className="text-base text-alerta-texto">¿Nada de esto encaja, pero igual es urgente?</span>
        <a
          href="tel:911"
          className="min-h-11 px-4 inline-flex items-center rounded-full bg-semaforo-rojo text-white font-sans text-base font-bold"
        >
          Llamar al 9‑1‑1
        </a>
      </div>
      {/* Antes vivían en "Contactos de emergencia" del menú de la cuenta —
          ahora están donde se buscan en una urgencia. */}
      <p className="m-0 mb-3 text-[14px] tracking-[0.14em] uppercase text-tinta-suave">Teléfonos de ayuda</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {emergencyContacts.map((c) => (
          <a key={c.id} href={`tel:${c.tel}`} className="block bg-white border border-borde rounded-2xl p-4 no-underline hover:border-verde-serenidad">
            <p className="m-0 mb-1 text-base font-bold text-alerta-texto leading-snug">{c.label}</p>
            <p className="m-0 font-serif text-[24px] leading-tight text-tinta">{c.value}</p>
            {c.note && <p className="m-0 mt-1 text-base text-tinta-suave">{c.note}</p>}
            <p className="m-0 mt-2 text-base font-semibold text-verde-profundo">Tocá para llamar</p>
          </a>
        ))}
      </div>
    </div>
  );
}
