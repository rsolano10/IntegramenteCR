import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { ClaraAvatar } from "../../components/clara/ClaraAvatar";
import { PermisoCocina } from "../../components/herramientas/PermisoCocina";
import { Visto } from "../../components/actividad/TarjetaActividad";
import { Flecha } from "../../components/nutricion/Fila";
import { IconoMomento } from "../../components/nutricion/IconoMomento";
import { Registrar, comoQuedo, platoDe, useComidasDelDia } from "../../components/nutricion/Registrar";
import { Icono } from "../../components/sesion/Icono";
import { rutaNutricion, rutaReceta } from "../../lib/areas";
import { MOMENTOS, aFecha, menuPara, sumarDias } from "../../lib/menuNutricion";
import { useCuidados } from "../../lib/useCuidados";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana, useRecetaMenu, type RecetaIA } from "../../lib/useNutricion";
import { useDiaMenu } from "../../lib/useDiaMenu";
import { useParaMi } from "../../lib/useParaMi";
import { useVolver } from "../../lib/useVolver";

// La página de una comida: qué es, qué cuidar, qué lleva, cómo se hace y, abajo
// siempre a mano, registrarla. Es el único lugar donde se registra. El plato,
// la porción y las indicaciones son de la nutricionista; los pasos los escribe
// Clara (nutricion-ia → receta_menu), con el perfil completo. Sin permiso o
// con una indicación delicada se ve igual lo que indicó la nutricionista.
export function RecetaMenu({ participante = false }: { participante?: boolean }) {
  const [params] = useSearchParams();
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const hoy = hoyLocal();
  const { data: menus, isPending } = useMenusSemana(paciente?.id);
  const diaMenu = useDiaMenu(paciente?.id);
  const cuidados = useCuidados(paciente?.id);

  const pedida = params.get("dia") ?? "";
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? pedida : hoy;
  const momento = MOMENTOS.find((m) => m.id === params.get("momento"));
  const d = diaMenu ? diaMenu(dia) : null;
  const { elegida: elegidaDe, porcionDe } = useComidasDelDia(paciente?.id ?? "", dia, hoy, d);
  const [abierta, setAbierta] = useState(false);
  const respaldo = dia === hoy ? rutaNutricion("menu", participante) : `${rutaNutricion("semana", participante)}?dia=${dia}`;
  const volver = useVolver(respaldo);
  if (!momento) return <Navigate to={respaldo} replace />;
  if (!paciente || isPending || !d) return <p className="m-0 text-base text-tinta-suave">Cargando…</p>;

  const opciones = d.comidas[momento.id] ?? [];
  const elegida = elegidaDe(momento.id);
  const porcion = porcionDe(momento.id);
  const op = params.get("op");
  const n = op != null && opciones[Number(op)] ? Number(op) : Math.max(0, opciones.findIndex((o) => elegida?.del_menu && o.nombre === elegida.opcion));
  const o = opciones[n];
  const menuId = menuPara((menus ?? []).filter((m) => m.estado === "aprobado"), dia)?.menu.id;
  const puedeAnotar = dia <= hoy && dia >= sumarDias(hoy, -7);
  const cuando = dia === hoy ? "hoy" : dia === sumarDias(hoy, -1) ? "ayer" : dia === sumarDias(hoy, 1) ? "mañana" : aFecha(dia).toLocaleDateString("es-CR", { weekday: "long", day: "numeric" });
  const q = elegida && comoQuedo(momento.id, elegida, porcion, vos);
  // Al cerrar la ventana, el foco vuelve al botón que la abrió.
  const cerrarVentana = () => {
    setAbierta(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-tour="registrar"] button')?.focus({ preventScroll: true }));
  };
  const registrar = (onCerrar: () => void) => (
    <Registrar patientId={paciente.id} dia={dia} momento={momento.id} opciones={opciones} elegida={elegida} porcion={porcion} vos={vos} large={participante} nivel="h2" onCerrar={onCerrar} onListo={volver} />
  );

  return (
    <div>
      <BotonVolver respaldo={respaldo} className="mb-1" />
      <article className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-5.5">
        <header className="relative overflow-hidden rounded-[28px] bg-[radial-gradient(130%_120%_at_0%_0%,#fff_0%,#f9e6bd_55%,#efc47d_140%)] px-5 pb-6 pt-5 shadow-[0_18px_40px_-28px_rgba(31,51,56,0.6)] sm:px-7 sm:pt-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="m-0 text-base font-bold text-verde-profundo">
                {o ? `${momento.label}, ${cuando}` : <span className="first-letter:uppercase inline-block">{cuando}</span>}
              </p>
              <h1 className="m-0 mt-1 font-serif text-titulo font-normal leading-tight text-tinta">{o?.nombre ?? momento.label}</h1>
            </div>
            <span className="shrink-0">
              <IconoMomento momento={momento.id} lado={80} />
            </span>
          </div>
          {o?.porcion && (
            <p className="m-0 mt-3 text-[17px] leading-snug text-tinta">
              <strong>Porción:</strong> {o.porcion}
            </p>
          )}
          {elegida && q && (
            <p className="m-0 mt-3.5 flex items-center gap-2.5 rounded-fila bg-white/75 px-3 py-2 text-base font-medium leading-snug text-tinta">
              <span aria-hidden="true" className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-verde-profundo text-white"><Visto /></span>
              <span><span className="sr-only">Registrada: </span>{platoDe(elegida, vos)}{!q.falta && q.texto !== "Listo" && q.texto !== platoDe(elegida, vos) && `. ${q.texto}`}</span>
            </p>
          )}
        </header>

        {opciones.length > 1 && (
          <nav aria-label="También vale" className="-mt-2 grid divide-y divide-borde rounded-caja bg-white px-4.5 ring-1 ring-borde">
            {opciones.map((x, i) =>
              i === n ? null : (
                <Link key={x.nombre} replace to={rutaReceta(participante, dia, momento.id, i)} className="flex min-h-14 items-center gap-3 py-2 text-[17px] font-medium leading-snug text-tinta no-underline hover:text-verde-profundo">
                  <span className="min-w-0 flex-1"><span className="block text-base font-semibold text-verde-profundo">También vale</span>{x.nombre}</span>
                  <Flecha />
                </Link>
              ),
            )}
          </nav>
        )}

        {(cuidados.alergias.length > 0 || cuidados.textura.length > 0) && (
          <div role="note" aria-label="Para cuidar" className="grid gap-1 rounded-2xl border border-[#ecd9ae] bg-aviso px-4 py-3 text-[17px] leading-snug text-aviso-texto">
            {cuidados.alergias.length > 0 && <strong>Alergia: {cuidados.alergias.join(", ")}.</strong>}
            {cuidados.textura.map((t) => <span key={t}>{t}</span>)}
          </div>
        )}

        {o?.preparacion && (
          <section className="rounded-[22px] border-[1.5px] border-verde-serenidad bg-verde-tenue px-5 py-4">
            <h2 className="m-0 mb-1 font-sans text-base font-bold text-verde-profundo">Cómo lo indicó tu nutricionista</h2>
            <p className="m-0 whitespace-pre-line text-[17px] leading-relaxed text-tinta">{o.preparacion}</p>
          </section>
        )}

        {o && menuId && (
          <PermisoCocina>
            <ComoSeHace key={`${menuId}|${o.nombre}`} patientId={paciente.id} menuId={menuId} opcion={o.nombre} participante={participante} />
          </PermisoCocina>
        )}

        {/* Sin un plato indicado no hay nada que leer: se registra acá mismo. */}
        {puedeAnotar && !o && <section className="rounded-caja bg-white p-4.5 ring-1 ring-borde">{registrar(volver)}</section>}
        {puedeAnotar && o && (
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-10 -mx-2 bg-[linear-gradient(to_top,var(--color-fondo-papel)_75%,transparent)] px-2 pb-3 pt-5 lg:bottom-0">
            <div data-tour="registrar">
              <Button fullWidth variant={elegida && !q?.falta ? "secondary" : "primary"} onClick={() => setAbierta(true)}>
                {!elegida ? "Registrar" : q?.falta ? (vos ? "¿Cuánto comiste?" : "¿Cuánto comió?") : "Cambiar"}
                <span className="sr-only"> {momento.articulo} {momento.label.toLowerCase()}</span>
              </Button>
            </div>
          </div>
        )}
      </article>
      {abierta && createPortal(<Modal onClose={cerrarVentana}>{registrar(cerrarVentana)}</Modal>, document.body)}
    </div>
  );
}

function ComoSeHace({ patientId, menuId, opcion, participante }: { patientId: string; menuId: string; opcion: string; participante: boolean }) {
  const { data, isPending, isFetching, refetch } = useRecetaMenu(patientId, menuId, opcion);
  const r = data?.estado === "ok" ? data.recetas?.[0] : undefined;
  if (isPending || (isFetching && !r))
    return (
      <div role="status" className="grid justify-items-center gap-4 py-6 text-center">
        <ClaraAvatar tam={64} animado />
        <p className="m-0 max-w-[360px] font-serif text-[23px] leading-snug text-tinta">Escribiendo los pasos…</p>
      </div>
    );
  if (!r)
    return (
      <div className="grid justify-items-start gap-3 rounded-[22px] border border-borde bg-white px-5 py-4">
        <p role="status" className="m-0 text-[17px] leading-relaxed text-tinta">{data?.aviso ?? "No pudimos traer los pasos. Probá de nuevo en un rato."}</p>
        <div className="flex flex-wrap gap-3">
          <Button dense variant="secondary" to={rutaNutricion("equipo", participante)}>{participante ? "Pedir ayuda" : "Hablar con el equipo"}</Button>
          {data?.estado !== "bloqueada" && <Button dense variant="secondary" onClick={() => void refetch()}>Probar de nuevo</Button>}
        </div>
      </div>
    );
  return <Pasos r={r} revisada={!!data?.revisada} />;
}

function Pasos({ r, revisada }: { r: RecetaIA; revisada: boolean }) {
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
          {revisada ? "Los pasos los escribió Clara y los revisó tu nutricionista." : "Los pasos los escribió Clara, una IA que puede equivocarse. Las indicaciones de tu nutricionista van primero."}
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
