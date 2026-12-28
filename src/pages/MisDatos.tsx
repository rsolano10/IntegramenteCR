import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/useSession";
import { useMyPatient } from "../lib/useMyPatient";
import { Fila, FilaInterruptor, Grupo, PaginaAjustes, Seccion, TextoCompleto } from "../components/pagina/Ajustes";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { FiguraEscudo } from "../components/pagina/Figuras";
import { useMiReferidor } from "../lib/referidos";
import { RUTA_CUENTA } from "../lib/abrirCuenta";
import { waEquipo } from "../lib/whatsapp";
import { useAccionEliminacion, useEliminacionProgramada } from "../lib/misDatos";
import { puedeImprimir } from "../lib/plataforma";
import { CONSENTIMIENTOS, consentimientosDeRol, useMisConsentimientos, useRegistrarConsentimientos, type RolCuenta } from "../lib/consentimientos";

// Mis datos y permisos: los derechos de la Ley 8968 en autoservicio, sin
// solicitudes que el equipo tenga que contestar a mano.
//   - Acceso: el informe legible, al instante (/app/mis-datos/informe).
//   - Rectificación: se corrige en la app (Mi cuenta, Perfil de …).
//   - Oposición: los permisos, que se aplican al tocar.
//   - Eliminación: se programa y se ejecuta sola a los 7 días, salvo que se
//     cancele (función derechos-datos, con correo de constancia).
//   - Historial de autorizaciones y de lo pedido.

const SOLICITUD: Record<string, string> = { acceso: "Ver mis datos", rectificacion: "Corregir un dato", eliminacion: "Eliminar mis datos", oposicion: "Oponerme a un uso" };
const ESTADO: Record<string, string> = { pendiente: "Programada", resuelta: "Hecha", rechazada: "No procede", cancelada: "Cancelada" };

interface Solicitud {
  id: string;
  tipo: string;
  estado: string;
  respuesta: string | null;
  created_at: string;
}
interface Registro {
  id: string;
  tipo: string;
  otorgado: boolean;
  created_at: string;
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" });
const fechaLarga = (iso: string) => new Date(iso).toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" });

export function MisDatos() {
  const session = useSession();
  const rol = (session.status === "authed" ? session.profile.role : null) as RolCuenta | null;
  const esFamilia = rol === "familiar" || rol === "paciente";
  const { data: referidor } = useMiReferidor(esFamilia);
  const { data: persona } = useMyPatient();
  const uid = session.status === "authed" ? session.session.user.id : null;
  const { data: guardados } = useMisConsentimientos(!!rol);
  const registrar = useRegistrarConsentimientos();
  const [aviso, setAviso] = useState<string | null>(null);

  const { data: solicitudes } = useQuery({
    queryKey: ["mis-solicitudes-datos", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("solicitudes_datos").select("id, tipo, estado, respuesta, created_at").eq("profile_id", uid!).order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      return (data ?? []) as Solicitud[];
    },
  });
  const { data: historial } = useQuery({
    queryKey: ["historial-consentimientos", uid, guardados],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("consentimientos").select("id, tipo, otorgado, created_at").eq("profile_id", uid!).order("created_at", { ascending: false }).limit(60);
      if (error) throw error;
      return (data ?? []) as Registro[];
    },
  });

  if (!rol) return null;
  const opcionales = consentimientosDeRol(rol, { conReferidor: !!referidor }).filter((c) => !c.obligatorio);
  const tituloDe = (t: string) => CONSENTIMIENTOS.find((c) => c.tipo === t)?.titulo ?? t;
  const primer = persona?.nombre.split(" ")[0];
  const activos = opcionales.filter((d) => !!guardados?.find((g) => g.tipo === d.tipo)?.otorgado).length;

  return (
    <PaginaAjustes
      titulo="Mis datos y permisos"
      bajada={
        <>
          Ver tus datos, corregirlos, decidir qué usos permitís o eliminarlos: todo acá, al instante. Más detalle en la{" "}
          <Link to="/legal/privacidad" className="font-semibold text-white underline underline-offset-2">
            Política de privacidad
          </Link>
          .
        </>
      }
      figura={<FiguraEscudo />}
      datos={[
        opcionales.length > 0 && { etiqueta: "Usos que permitís", valor: `${activos} de ${opcionales.length}` },
        { etiqueta: "Protegidos por", valor: "Ley 8968" },
      ]}
    >
      {aviso && (
        <p role="status" className="m-0 -my-4 rounded-fila bg-verde-tenue border border-verde-serenidad px-4 py-3 text-base text-tinta">
          {aviso}
        </p>
      )}

      <Seccion tono="serenidad" titulo="Tus datos" descripcion="Verlos y corregirlos cuando quieras.">
        <Grupo>
          <Fila
            titulo="Ver todo lo que tenemos"
            detalle={`Un informe para leer, ${puedeImprimir ? "imprimir o guardar como PDF" : "guardar o compartir"}. Incluye las notas del equipo.`}
            icono={<IconoDoc />}
            to="/app/mis-datos/informe"
          />
          <Fila titulo="Corregir mis datos" detalle="Se cambian en Mi cuenta y se guardan al momento." icono={<IconoLapiz />} to={RUTA_CUENTA["mi-perfil"]} />
          {rol === "familiar" && persona && (
            <Fila titulo={`Corregir los datos de ${primer}`} detalle={`En el perfil de ${primer}.`} icono={<IconoLapiz />} to={RUTA_CUENTA["perfil-persona"]} />
          )}
          <Fila
            titulo="¿Algo que no podés cambiar?"
            detalle="Escribinos por WhatsApp y lo corregimos."
            icono={<WhatsAppIcon size={20} />}
            href={waEquipo("Quiero corregir un dato que no puedo cambiar en la app.")}
          />
        </Grupo>
      </Seccion>

      {opcionales.length > 0 && (
        <Seccion tono="mostaza" titulo="Qué usos permitís" descripcion="Se aplican al tocar. El programa sigue funcionando aunque los desactives.">
          <Grupo>
            {opcionales.map((d) => {
              const activo = !!guardados?.find((g) => g.tipo === d.tipo)?.otorgado;
              return (
                <FilaInterruptor
                  key={d.tipo}
                  titulo={d.titulo}
                  detalle={d.resumen}
                  checked={activo}
                  disabled={registrar.isPending}
                  onChange={() => registrar.mutate({ rol, decisiones: { [d.tipo]: !activo } }, { onSuccess: () => setAviso(`${d.titulo}: ${activo ? "desactivado" : "activado"}.`) })}
                >
                  <TextoCompleto de={d.titulo} texto={d.texto(rol)} />
                </FilaInterruptor>
              );
            })}
          </Grupo>
          {registrar.isError && <p className="m-0 text-base text-alerta-texto">No se pudo guardar el cambio. Probá de nuevo.</p>}
        </Seccion>
      )}

      {esFamilia && (
        <Seccion tono="arena" titulo="Eliminar mis datos y cerrar la cuenta" descripcion="Se hace 7 días después de pedirlo, así tenés tiempo de arrepentirte.">
          <Eliminar uid={uid} />
        </Seccion>
      )}

      <Seccion tono="arena" titulo="Historial" descripcion="La constancia de lo que autorizaste y de lo que pediste.">
        <details className="rounded-caja border border-borde bg-white px-5 sm:px-6 py-4 group">
          <summary className="cursor-pointer min-h-8 text-lectura font-semibold text-tinta">Autorizaciones ({historial?.length ?? 0})</summary>
          {(historial ?? []).length === 0 ? (
            <p className="m-0 mt-2 text-base text-tinta-suave">Todavía no hay registros.</p>
          ) : (
            <ul className="m-0 mt-2 p-0 list-none grid">
              {historial!.map((h) => (
                <li key={h.id} className="flex flex-wrap justify-between gap-x-4 text-base text-tinta-suave border-t border-borde-suave py-2.5">
                  <span>
                    <strong className="text-tinta font-semibold">{tituloDe(h.tipo)}</strong>: {h.otorgado ? "autorizado" : "no autorizado"}
                  </span>
                  <span className="text-tinta-tenue">{fecha(h.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </details>
        {(solicitudes ?? []).length > 0 && (
          <details className="rounded-caja border border-borde bg-white px-5 sm:px-6 py-4">
            <summary className="cursor-pointer min-h-8 text-lectura font-semibold text-tinta">Lo que pediste ({solicitudes!.length})</summary>
            <ul className="m-0 mt-2 p-0 list-none grid">
              {solicitudes!.map((s) => (
                <li key={s.id} className="border-t border-borde-suave py-2.5 text-base text-tinta-suave">
                  <span className="flex flex-wrap justify-between gap-x-4">
                    <strong className="text-tinta font-semibold">
                      {SOLICITUD[s.tipo] ?? s.tipo} · {ESTADO[s.estado] ?? s.estado}
                    </strong>
                    <span className="text-tinta-tenue">{fecha(s.created_at)}</span>
                  </span>
                  {s.respuesta && <span className="block mt-0.5">{s.respuesta}</span>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </Seccion>
    </PaginaAjustes>
  );
}

function Eliminar({ uid }: { uid: string | null }) {
  const { data: programada } = useEliminacionProgramada(uid);
  const accion = useAccionEliminacion();
  const [abierto, setAbierto] = useState(false);
  const [entiendo, setEntiendo] = useState(false);

  if (programada) {
    return (
      <section className="rounded-caja bg-mostaza-vital/35 border border-mostaza-vital px-5 sm:px-6 py-5 grid gap-3">
        <p className="m-0 text-base font-semibold text-[#6e521c]">Eliminación programada</p>
        <p className="m-0 font-serif text-seccion leading-snug text-tinta">Tus datos se eliminan el {fechaLarga(programada)}</p>
        <p className="m-0 text-base leading-relaxed text-tinta-suave">Hasta ese día todo sigue igual. Si cambiaste de idea, cancelalo y no se borra nada.</p>
        <div>
          <button
            type="button"
            onClick={() => accion.mutate("cancelar")}
            disabled={accion.isPending}
            className="inline-flex items-center min-h-11 px-5 rounded-full border-0 bg-verde-profundo text-white text-base font-semibold cursor-pointer hover:bg-tinta disabled:opacity-60 font-sans"
          >
            {accion.isPending ? "Cancelando…" : "Cancelar la eliminación"}
          </button>
        </div>
        {accion.isError && <p className="m-0 text-base text-alerta-texto">{(accion.error as Error).message}</p>}
      </section>
    );
  }

  return (
    <section className="rounded-caja border border-borde bg-white px-5 sm:px-6 py-5 grid gap-3">
      {!abierto ? (
        <div>
          <button
            type="button"
            onClick={() => setAbierto(true)}
            className="inline-flex items-center min-h-11 px-5 rounded-full border-[1.5px] border-alerta-borde bg-white text-alerta-texto text-base font-semibold cursor-pointer hover:bg-alerta font-sans"
          >
            Quiero eliminar mis datos
          </button>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-fila bg-alerta/60 px-4 py-3 text-base leading-relaxed text-tinta">
              <p className="m-0 mb-1 font-semibold">Se borra</p>
              Tus conversaciones y lo que recuerdan Clara y el asistente, lo que guardaste en el álbum, tu WhatsApp y los avisos. Se retiran los permisos opcionales y se cierra tu cuenta.
            </div>
            <div className="rounded-fila bg-fondo-papel px-4 py-3 text-base leading-relaxed text-tinta">
              <p className="m-0 mb-1 font-semibold">Se conserva</p>
              El expediente de salud (cuestionario, planes, registros y notas del equipo), bloqueado el plazo que exige la ley; después se elimina.
            </div>
          </div>
          <p className="m-0 text-base text-tinta-suave">
            Antes, podés{" "}
            <Link to="/app/mis-datos/informe" className="font-semibold text-verde-profundo">
              guardar una copia de tus datos
            </Link>
            .
          </p>
          <label className="flex items-start gap-2.5 text-base text-tinta">
            <input type="checkbox" checked={entiendo} onChange={(e) => setEntiendo(e.target.checked)} className="mt-1 w-4 h-4 accent-[#8c3f2a]" />
            Entiendo que, pasados los 7 días, no se puede deshacer.
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => accion.mutate("programar")}
              disabled={!entiendo || accion.isPending}
              className="inline-flex items-center min-h-11 px-5 rounded-full border-0 bg-alerta-texto text-white text-base font-semibold cursor-pointer disabled:opacity-50 font-sans"
            >
              {accion.isPending ? "Programando…" : "Programar la eliminación"}
            </button>
            <BotonSuave
              onClick={() => {
                setAbierto(false);
                setEntiendo(false);
              }}
            >
              Mejor no
            </BotonSuave>
          </div>
          {accion.isError && <p className="m-0 text-base text-alerta-texto">{(accion.error as Error).message}</p>}
        </div>
      )}
    </section>
  );
}

function BotonSuave({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center min-h-11 px-4.5 rounded-full border-[1.5px] border-borde bg-white text-tinta text-base font-semibold cursor-pointer hover:border-verde-serenidad font-sans"
    >
      {children}
    </button>
  );
}

function IconoDoc() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  );
}

function IconoLapiz() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}
