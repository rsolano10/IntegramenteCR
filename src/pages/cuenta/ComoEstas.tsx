import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Grupo, PaginaAjustes, Seccion, FiguraGota } from "../../components/pagina/Ajustes";
import { FiguraConversacion } from "../../components/pagina/Figuras";
import { BotonWhatsApp } from "../../components/ui/BotonWhatsApp";
import { useMyPatient } from "../../lib/useMyPatient";
import { useParaMi } from "../../lib/useParaMi";
import { waEquipo } from "../../lib/whatsapp";
import { chequeoCompleto, PREGUNTAS_CHEQUEO, tocaChequeo, type Carga, type RespuestasChequeo } from "../../lib/chequeoCuidador";
import { useGuardarChequeo, useMisChequeos } from "../../lib/useChequeoCuidador";

// «¿Cómo estás vos?»: una vez por mes, cuatro preguntas a quien cuida. Lo
// ve solo el equipo de la clínica. Si la carga sale alta, el panel de la
// clínica lo muestra para que te escriban.

const RESPUESTA: Record<Carga, { titulo: string; texto: string }> = {
  baja: { titulo: "¡Qué bueno!", texto: "Gracias por contarnos. Seguí cuidándote también a vos: te volvemos a preguntar el mes que viene." },
  media: {
    titulo: "Gracias por contarnos",
    texto: "Cuidar cansa. Buscá un rato para vos esta semana, aunque sea corto, y pedí ayuda a alguien de la familia para una tarea.",
  },
  alta: {
    titulo: "Gracias por contarnos",
    texto: "Se nota que este mes ha sido pesado. Le avisamos al equipo para que te escriba en estos días. Si necesitás hablar antes, escribinos ahora.",
  },
};

export function ComoEstas() {
  const { data: persona } = useMyPatient();
  const paraMi = useParaMi();
  const { data: mios, isLoading } = useMisChequeos();
  const guardar = useGuardarChequeo();
  const [r, setR] = useState<RespuestasChequeo>({});
  const [comentario, setComentario] = useState("");
  const [resultado, setResultado] = useState<Carga | null>(null);
  const primer = persona?.nombre.split(" ")[0] ?? "la persona que acompañás";
  const ultimo = mios?.[0] ?? null;
  const yaEsteMes = !!ultimo && !tocaChequeo(ultimo.created_at);

  async function enviar() {
    if (!persona || !chequeoCompleto(r)) return;
    try {
      const carga = await guardar.mutateAsync({ patientId: persona.id, respuestas: r, comentario });
      setResultado(carga);
    } catch {
      // El mensaje de error lo muestra el formulario.
    }
  }

  const res = resultado ? RESPUESTA[resultado] : null;

  // Es para quien cuida a otra persona.
  if (paraMi) return <Navigate to="/app/cuenta/persona" replace />;

  return (
    <PaginaAjustes
      titulo="¿Cómo estás vos?"
      bajada="Cuidar también cansa. Una vez por mes te hacemos cuatro preguntas: lo ve solo el equipo de la clínica, para saber cuándo escribirte."
      figura={
        <FiguraGota>
          <FiguraConversacion />
        </FiguraGota>
      }
    >
      {res ? (
        <Seccion titulo={res.titulo} tono="mostaza">
          <div role="status" className="grid gap-4 rounded-[22px] border border-borde bg-white px-5 py-5">
            <p className="m-0 text-[17px] leading-relaxed text-tinta">{res.texto}</p>
            {/* Solo con mucha carga: es cuando vale la pena que hable con alguien. */}
            {resultado === "alta" && <BotonWhatsApp href={waEquipo("Hola, quiero hablar sobre cómo me siento cuidando.", persona?.nombre)} />}
            <Link to="/app/hoy" className="text-base font-semibold text-verde-profundo">
              Volver a Hoy
            </Link>
          </div>
        </Seccion>
      ) : isLoading ? (
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      ) : yaEsteMes ? (
        <Seccion titulo="Ya nos contaste este mes" tono="mostaza" descripcion="Te volvemos a preguntar el mes que viene.">
          <Link to="/app/contacto" className="inline-flex items-center min-h-11 text-base font-semibold text-verde-profundo">
            Si algo cambió, hablá con el equipo
          </Link>
        </Seccion>
      ) : (
        <form
          className="grid gap-9"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar();
          }}
        >
          {PREGUNTAS_CHEQUEO.map((p) => (
            <fieldset key={p.id} className="m-0 min-w-0 border-0 p-0 grid gap-3">
              <legend className="mb-3 p-0 font-serif text-[22px] leading-snug text-tinta">{p.titulo(primer)}</legend>
              <Grupo>
                {p.opciones.map((o) => (
                  <label key={o.value} className="flex min-h-[60px] cursor-pointer items-center gap-3.5 px-5 py-3.5 text-[17px] text-tinta hover:bg-verde-tenue has-[:checked]:bg-seccion-fria">
                    <input type="radio" name={p.id} value={o.value} checked={r[p.id] === o.value} onChange={() => setR((x) => ({ ...x, [p.id]: o.value }))} className="h-5 w-5 shrink-0 accent-verde-profundo" />
                    {o.label}
                  </label>
                ))}
              </Grupo>
            </fieldset>
          ))}
          <label className="grid gap-2 text-[17px] font-semibold text-tinta">
            ¿Algo más que quieras contarnos? <span className="text-base font-normal text-tinta-suave">(si querés)</span>
            <textarea value={comentario} onChange={(e) => setComentario(e.target.value.slice(0, 1000))} rows={3} className="w-full rounded-2xl border-[1.5px] border-borde-control bg-white px-4 py-3 font-sans text-[17px] font-normal text-tinta focus:border-verde-profundo" />
          </label>
          {guardar.isError && (
            <p role="alert" className="m-0 rounded-2xl bg-alerta px-4 py-3 text-base text-alerta-texto">
              No pudimos guardar tus respuestas. Probá de nuevo.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!chequeoCompleto(r) || guardar.isPending}
              className="min-h-14 rounded-full border-0 bg-verde-profundo px-7 text-[18px] font-bold text-white cursor-pointer hover:bg-tinta disabled:cursor-not-allowed disabled:opacity-50"
            >
              {guardar.isPending ? "Enviando…" : "Enviar"}
            </button>
            {!chequeoCompleto(r) && <span className="text-base text-tinta-suave">Respondé las cuatro preguntas para enviar.</span>}
          </div>
        </form>
      )}
    </PaginaAjustes>
  );
}
