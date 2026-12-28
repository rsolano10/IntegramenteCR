import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Modal } from "../../../ui/Modal";
import { Button } from "../../../ui/Button";

// Aplicar una acción a varias familias: antes, a quién le llega y a quién no
// (y por qué); después, una por una, con el resultado de cada persona. Lo usan
// todas las acciones de grupo de Usuarios: cada una solo dice qué revisar y
// qué hacer con una persona.

export interface PersonaGrupo {
  id: string;
  nombre: string;
  // Por qué no se le puede aplicar. Vacío: se le aplica.
  motivo?: string | null;
  // Lo que conviene saber antes de confirmar.
  avisos?: string[];
}

type Estado = { tipo: "espera" | "corriendo" | "ok" | "error"; texto?: string };
const familias = (n: number) => `${n} ${n === 1 ? "familia" : "familias"}`;

export function AccionGrupoModal({
  titulo,
  descripcion,
  opciones,
  personas,
  pendiente,
  boton,
  ejecutar,
  onTerminado,
  onClose,
}: {
  titulo: string;
  descripcion: string;
  // Lo que hay que elegir antes (plantilla, fecha, nota…).
  opciones?: ReactNode;
  // null: todavía no se puede revisar (ver `pendiente`).
  personas: PersonaGrupo[] | null;
  pendiente?: ReactNode;
  boton: string;
  // Aplica la acción a una persona. Si falla, lanza el error con su motivo.
  ejecutar: (id: string) => Promise<string | void>;
  onTerminado: (mensaje: string, error?: boolean) => void;
  onClose: () => void;
}) {
  const [quitadas, setQuitadas] = useState<ReadonlySet<string>>(new Set());
  const [corrida, setCorrida] = useState<{ id: string; nombre: string }[] | null>(null);
  const [estados, setEstados] = useState<Record<string, Estado>>({});
  const [corriendo, setCorriendo] = useState(false);
  const detener = useRef(false);

  const pueden = (personas ?? []).filter((p) => !p.motivo);
  const noPueden = (personas ?? []).filter((p) => p.motivo);
  const van = pueden.filter((p) => !quitadas.has(p.id));

  async function correr(lista: { id: string; nombre: string }[]) {
    detener.current = false;
    setCorriendo(true);
    setEstados((e) => ({ ...e, ...Object.fromEntries(lista.map((p) => [p.id, { tipo: "espera" } as Estado])) }));
    let ok = 0;
    let fallas = 0;
    // De a una: si algo sale mal se puede parar, y cada familia queda completa.
    for (const p of lista) {
      if (detener.current) break;
      setEstados((e) => ({ ...e, [p.id]: { tipo: "corriendo" } }));
      try {
        const texto = await ejecutar(p.id);
        ok += 1;
        setEstados((e) => ({ ...e, [p.id]: { tipo: "ok", texto: texto || "Listo" } }));
      } catch (err) {
        fallas += 1;
        setEstados((e) => ({ ...e, [p.id]: { tipo: "error", texto: err instanceof Error && err.message ? err.message : "No se pudo. Probá de nuevo." } }));
      }
    }
    setCorriendo(false);
    const sinHacer = lista.length - ok - fallas;
    onTerminado(
      [`${titulo}: listo para ${familias(ok)}.`, fallas ? `No se pudo con ${familias(fallas)}.` : "", sinHacer ? `Se detuvo antes de ${familias(sinHacer)}.` : ""].filter(Boolean).join(" "),
      fallas > 0,
    );
  }

  function cerrar() {
    // Si está en marcha, termina la persona actual y no sigue con las demás.
    detener.current = true;
    onClose();
  }

  const hechas = corrida?.filter((p) => estados[p.id]?.tipo === "ok").length ?? 0;
  const conFalla = corrida?.filter((p) => estados[p.id]?.tipo === "error") ?? [];

  return (
    <Modal onClose={cerrar} size="lg">
      <h2 className="m-0 font-serif font-medium text-[25px] leading-tight text-tinta">{titulo}</h2>
      {corrida ? (
        <>
          <p role="status" className="m-0 mt-1.5 text-[15px] text-tinta-suave">
            {corriendo ? `Van ${hechas + conFalla.length} de ${corrida.length}. Si cerrás esta ventana, no sigue con las que faltan.` : `Listo para ${hechas} de ${corrida.length}.`}
          </p>
          <ul className="list-none m-0 mt-4 p-0 border-y border-borde-suave">
            {corrida.map((p) => {
              const e = estados[p.id] ?? { tipo: "espera" };
              return (
                <li key={p.id} className="py-2.5 border-b border-borde-suave last:border-b-0 grid gap-0.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:gap-4">
                  <span className="text-[15px] font-semibold text-tinta">{p.nombre}</span>
                  <span className={`text-[14px] ${e.tipo === "error" ? "text-alerta-texto" : e.tipo === "ok" ? "text-verde-profundo font-semibold" : "text-tinta-suave"}`}>
                    {e.tipo === "espera" ? (corriendo ? "En espera" : "Sin hacer") : e.tipo === "corriendo" ? "Un momento…" : e.tipo === "ok" ? `✓ ${e.texto}` : e.texto}
                  </span>
                </li>
              );
            })}
          </ul>
          {!corriendo && (
            <div className="mt-5 flex flex-wrap gap-3 justify-end">
              {conFalla.length > 0 && (
                <Button dense variant="secondary" onClick={() => correr(conFalla)}>
                  Probar de nuevo con {conFalla.length === 1 ? "la que falló" : `las ${conFalla.length} que fallaron`}
                </Button>
              )}
              <Button dense onClick={cerrar}>
                Cerrar
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="m-0 mt-1.5 text-[15px] leading-relaxed text-tinta-suave">{descripcion}</p>
          {opciones && <div className="mt-4 grid gap-4">{opciones}</div>}
          {!personas && pendiente && <p role="status" className="m-0 mt-5 text-[14.5px] text-tinta-suave">{pendiente}</p>}
          {personas && (
            <>
              {pueden.length > 0 && (
                <section aria-label="A quién se le aplica" className="mt-5">
                  <h3 className="m-0 font-sans text-[14px] font-bold text-tinta">Se aplica a {familias(van.length)}</h3>
                  <ul className="list-none m-0 mt-2 p-0 border-y border-borde-suave">
                    {pueden.map((p) => (
                      <li key={p.id} className="border-b border-borde-suave last:border-b-0">
                        <label className="flex items-start gap-3 py-2.5 cursor-pointer min-h-11">
                          <input
                            type="checkbox"
                            checked={!quitadas.has(p.id)}
                            onChange={() =>
                              setQuitadas((s) => {
                                const n = new Set(s);
                                if (!n.delete(p.id)) n.add(p.id);
                                return n;
                              })
                            }
                            className="mt-0.5 w-5 h-5 shrink-0 accent-verde-profundo cursor-pointer"
                          />
                          <span className="min-w-0">
                            <span className="block text-[15px] font-semibold text-tinta">{p.nombre}</span>
                            {p.avisos?.map((a) => (
                              <span key={a} className="block text-[13.5px] leading-snug text-aviso-texto">
                                {a}
                              </span>
                            ))}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {noPueden.length > 0 && (
                <section aria-label="A quién no se le aplica" className="mt-5">
                  <h3 className="m-0 font-sans text-[14px] font-bold text-tinta">No se aplica a {familias(noPueden.length)}</h3>
                  <ul className="list-none m-0 mt-2 p-0 grid gap-2">
                    {/* Agrupadas por motivo: con muchas familias se lee de un vistazo. */}
                    {[...new Set(noPueden.map((p) => p.motivo))].map((motivo) => (
                      <li key={motivo} className="text-[14px] leading-snug text-tinta-suave">
                        <strong className="block text-tinta">{motivo}</strong>
                        {noPueden
                          .filter((p) => p.motivo === motivo)
                          .map((p) => p.nombre)
                          .join(", ")}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
          <div className="mt-6 flex flex-wrap gap-3 justify-end">
            <Button dense variant="secondary" onClick={cerrar}>
              Cancelar
            </Button>
            <Button
              dense
              disabled={van.length === 0}
              onClick={() => {
                const lista = van.map(({ id, nombre }) => ({ id, nombre }));
                setCorrida(lista);
                void correr(lista);
              }}
            >
              {van.length ? `${boton} (${van.length})` : boton}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
