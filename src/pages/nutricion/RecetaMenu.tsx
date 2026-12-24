import { type ReactNode } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { ClaraAvatar } from "../../components/clara/ClaraAvatar";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { useListaLocal } from "../../components/nutricion/Compras";
import { IconoMomento } from "../../components/nutricion/IconoMomento";
import { Icono } from "../../components/sesion/Icono";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { avisoBreve } from "../../lib/avisoBreve";
import { MOMENTOS, aFecha, diaDelMenu, menuPara, normalizarMenu, sumarDias, type Momento } from "../../lib/menuNutricion";
import { useCuidados } from "../../lib/useCuidados";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana, useRecetaMenu, type RecetaIA } from "../../lib/useNutricion";
import { useElecciones, useElegirComida } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";

// La página de un plato del menú, con el orden de una actividad: qué es, qué
// cuidar, qué lleva, alistarse, manos a la obra y cómo nos fue. El plato, la
// porción y las indicaciones son de la nutricionista; los pasos los escribe
// Clara (nutricion-ia → receta_menu), con el perfil completo. Sin permiso o
// con una indicación delicada se ve igual lo que indicó la nutricionista.
export function RecetaMenu({ participante = false }: { participante?: boolean }) {
  const [params] = useSearchParams();
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const hoy = hoyLocal();
  const { data: menus, isPending } = useMenusSemana(paciente?.id);
  const { data: elecciones } = useElecciones(paciente?.id);
  const elegir = useElegirComida();
  const cuidados = useCuidados(paciente?.id);

  const pedida = params.get("dia") ?? "";
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? pedida : hoy;
  const momento = MOMENTOS.find((m) => m.id === params.get("momento"));
  const n = Number(params.get("op") ?? 0);
  const volver = `${rutaNutricion("menu", participante)}${dia === hoy ? "" : `?dia=${dia}`}`;
  if (!paciente || isPending) return <p className="m-0 text-base text-tinta-suave">Cargando…</p>;
  const vale = menuPara((menus ?? []).filter((m) => m.estado === "aprobado"), dia);
  const opciones = vale && momento ? (diaDelMenu(normalizarMenu(vale.menu.contenido), dia).comidas[momento.id] ?? []) : [];
  const o = opciones[n];
  if (!vale || !momento || !o) return <Navigate to={volver} replace />;

  const elegida = elecciones?.find((e) => e.fecha === dia && e.momento === momento.id);
  const comida = !!elegida?.del_menu && elegida.opcion === o.nombre;
  const puedeAnotar = dia <= hoy && dia >= sumarDias(hoy, -7);
  const cuando = dia === hoy ? "hoy" : dia === sumarDias(hoy, -1) ? "ayer" : dia === sumarDias(hoy, 1) ? "mañana" : aFecha(dia).toLocaleDateString("es-CR", { weekday: "long", day: "numeric" });
  const marcar = () =>
    elegir.mutate({ patientId: paciente.id, fecha: dia, momento: momento.id as Momento, opcion: comida ? null : o.nombre, delMenu: true }, { onSuccess: () => avisoBreve(comida ? "Listo, quedó sin marcar." : `${momento.label}: anotado.`) });

  return (
    <div>
      <BotonVolver respaldo={volver} className="mb-1" />
      <article className="mt-2 grid gap-6">
        <header className="relative overflow-hidden rounded-[28px] bg-[radial-gradient(130%_120%_at_0%_0%,#fff_0%,#f9e6bd_55%,#efc47d_140%)] px-5 pb-6 pt-5 shadow-[0_18px_40px_-28px_rgba(31,51,56,0.6)] sm:px-7 sm:pt-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="m-0 text-base font-bold text-verde-profundo">
                {momento.label}, {cuando}
              </p>
              <h1 className="m-0 mt-1 font-serif text-[30px] font-normal leading-tight text-tinta sm:text-[36px]">{o.nombre}</h1>
            </div>
            <span className="shrink-0">
              <IconoMomento momento={momento.id} lado={80} />
            </span>
          </div>
          {o.porcion && (
            <p className="m-0 mt-3 text-[17px] leading-snug text-tinta">
              <strong>Porción:</strong> {o.porcion}
            </p>
          )}
        </header>

        {(cuidados.alergias.length > 0 || cuidados.textura.length > 0) && (
          <div role="note" aria-label="Para cuidar" className="grid gap-1 rounded-2xl border border-[#ecd9ae] bg-aviso px-4 py-3 text-[17px] leading-snug text-aviso-texto">
            {cuidados.alergias.length > 0 && <strong>Alergia: {cuidados.alergias.join(", ")}.</strong>}
            {cuidados.textura.map((t) => <span key={t}>{t}</span>)}
          </div>
        )}

        {o.preparacion && (
          <section className="rounded-[22px] border-[1.5px] border-verde-serenidad bg-verde-tenue px-5 py-4">
            <h2 className="m-0 mb-1 font-sans text-base font-bold text-verde-profundo">Cómo lo indicó tu nutricionista</h2>
            <p className="m-0 whitespace-pre-line text-[17px] leading-relaxed text-tinta">{o.preparacion}</p>
          </section>
        )}

        <PermisoCocina>
          <ComoSeHace key={`${vale.menu.id}|${o.nombre}`} patientId={paciente.id} menuId={vale.menu.id} opcion={o.nombre} conLista={!participante} />
        </PermisoCocina>

        {opciones.length > 1 && (
          <section aria-labelledby="otras" className="grid border-t border-borde pt-5">
            <h2 id="otras" className="m-0 font-sans text-base font-bold text-verde-profundo">También vale</h2>
            {opciones.map((x, i) =>
              i === n ? null : (
                <Link key={x.nombre} replace to={rutaReceta(participante, dia, momento.id, i)} className="flex min-h-14 items-center justify-between gap-3 text-[18px] leading-snug text-tinta no-underline hover:text-verde-profundo">
                  {x.nombre}
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-verde-profundo">
                    <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              ),
            )}
          </section>
        )}

        {puedeAnotar && (
          <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-10 -mx-2 bg-[linear-gradient(to_top,var(--color-fondo-papel)_70%,transparent)] px-2 pb-2 pt-4 lg:bottom-2">
            {elegir.isError && <p role="alert" className="m-0 mb-2 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
            <Button fullWidth variant={comida ? "secondary" : "primary"} aria-pressed={comida} onClick={marcar} disabled={elegir.isPending}>
              {comida ? `✓ ${vos ? "Comí" : "Comió"} esto` : `${vos ? "Comí" : "Comió"} esto`}
            </Button>
          </div>
        )}
      </article>
    </div>
  );
}

function ComoSeHace({ patientId, menuId, opcion, conLista }: { patientId: string; menuId: string; opcion: string; conLista: boolean }) {
  const { data, isPending, isFetching, refetch } = useRecetaMenu(patientId, menuId, opcion);
  const r = data?.estado === "ok" ? data.recetas?.[0] : undefined;
  if (isPending || (isFetching && !r))
    return (
      <div role="status" className="grid justify-items-center gap-4 py-6 text-center">
        <ClaraAvatar tam={64} animado />
        <p className="m-0 max-w-[360px] font-serif text-[23px] leading-snug text-tinta">Estoy escribiendo los pasos, con sus indicaciones a la par…</p>
      </div>
    );
  if (!r)
    return (
      <div className="grid justify-items-start gap-3 rounded-[22px] border border-borde bg-white px-5 py-4">
        <p role="status" className="m-0 text-[17px] leading-relaxed text-tinta">{data?.aviso ?? "No pudimos traer los pasos. Probá de nuevo en un rato."}</p>
        <div className="flex flex-wrap gap-3">
          <Button dense variant="secondary" to={conLista ? "/app/contacto" : "/app/participante/ayuda"}>{conLista ? "Hablar con el equipo" : "Pedir ayuda"}</Button>
          {data?.estado !== "bloqueada" && <Button dense variant="secondary" onClick={() => void refetch()}>Probar de nuevo</Button>}
        </div>
      </div>
    );
  return <Pasos r={r} patientId={patientId} conLista={conLista} revisada={!!data?.revisada} />;
}

function Pasos({ r, patientId, conLista, revisada }: { r: RecetaIA; patientId: string; conLista: boolean; revisada: boolean }) {
  const [lista, setLista] = useListaLocal(patientId);
  const enLista = lista.recetas.some((x) => x.titulo === r.titulo);
  const medidas = r.medidas ?? r.ingredientes.map((item) => ({ item, cantidad: "" }));
  return (
    <div className="se-abre grid gap-8">
      <div className="grid gap-3">
        {r.porque && <p className="m-0 font-serif text-[22px] italic leading-snug text-tinta">«{r.porque}»</p>}
        {!!r.minutos && (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-seccion-fria px-3 py-1 text-base font-semibold text-tinta">
            <Icono nombre="reloj" className="h-5 w-5" relleno="#efc47d" /> Unos {r.minutos} minutos
          </span>
        )}
      </div>

      <Parte id="lleva" titulo="Lo que lleva">
        <ul className="m-0 list-none border-y border-borde p-0">
          {medidas.map((x) => (
            <li key={x.item} className="flex items-baseline justify-between gap-4 border-b border-borde py-3 text-[18px] leading-snug text-tinta last:border-b-0">
              <span className="min-w-0 first-letter:uppercase">{x.item}</span>
              <span className="shrink-0 max-w-[55%] text-right text-[17px] text-tinta-suave">{x.cantidad}</span>
            </li>
          ))}
        </ul>
        {conLista && (
          <Button
            dense
            variant="secondary"
            className="justify-self-start"
            aria-pressed={enLista}
            onClick={() => setLista({ ...lista, recetas: enLista ? lista.recetas.filter((x) => x.titulo !== r.titulo) : [...lista.recetas, { titulo: r.titulo, ingredientes: r.ingredientes }] })}
          >
            {enLista ? "✓ En las compras" : "Sumar a las compras"}
          </Button>
        )}
      </Parte>

      {r.alistarse.length > 0 && (
        <Parte id="alistarse" titulo="Alistarse">
          <ul className="m-0 grid list-none gap-2.5 p-0 text-[18px] leading-relaxed text-tinta">
            {r.alistarse.map((x) => (
              <li key={x} className="flex gap-3">
                <span aria-hidden="true" className="mt-2.5 h-3 w-3 shrink-0 rounded-[22%_50%_50%_50%] bg-verde-serenidad" />
                {x}
              </li>
            ))}
          </ul>
        </Parte>
      )}

      <Parte id="manos" titulo="Manos a la obra">
        <ol className="m-0 list-none p-0">
          {r.pasos.map((x, i) => (
            <li key={i} className="relative grid grid-cols-[44px_1fr] gap-3.5 pb-6 last:pb-0">
              {i < r.pasos.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[21px] top-11 w-[2px] rounded-full bg-mostaza-vital" />}
              <span aria-hidden="true" className="relative inline-flex h-11 w-11 items-center justify-center rounded-full bg-mostaza-vital font-serif text-[22px] text-tinta">{i + 1}</span>
              <p className="m-0 pt-2 text-[18px] leading-relaxed text-tinta">{x}</p>
            </li>
          ))}
        </ol>
      </Parte>

      {r.textura && (
        <p className="m-0 rounded-2xl bg-aviso px-4 py-3 text-[17px] leading-relaxed text-aviso-texto">
          <strong>Para su textura:</strong> {r.textura}
        </p>
      )}

      {r.como_nos_fue && (
        <Parte id="fue" titulo="Cómo nos fue">
          <p className="m-0 text-[18px] leading-relaxed text-tinta">{r.como_nos_fue}</p>
        </Parte>
      )}

      <p className="m-0 flex items-start gap-3 text-base leading-relaxed text-tinta-suave">
        <span className="shrink-0"><ClaraAvatar tam={30} /></span>
        <span>
          El plato lo eligió tu nutricionista. Los pasos los escribió Clara{revisada ? " y la nutricionista los revisó." : ", que es una IA y puede equivocarse: si algo no coincide con sus indicaciones, van primero las indicaciones."}
        </span>
      </p>
    </div>
  );
}

function Parte({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <h2 id={id} className="m-0 font-serif text-[25px] font-normal leading-tight text-tinta">{titulo}</h2>
      {children}
    </section>
  );
}
