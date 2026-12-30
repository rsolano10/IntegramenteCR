import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { HuecosCatalogo } from "../../components/profesional/biblioteca/HuecosCatalogo";
import { MesaAprobacion } from "../../components/profesional/biblioteca/MesaAprobacion";
import { RevisionDietas } from "../../components/profesional/RevisionDietas";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { Caja, CajaAviso, CajaBarra, CajaCuerpo, CajaPestanas, Pagina } from "../../components/profesional/Caja";
import { FichaJuego, GrillaJuegos } from "../../components/profesional/JuegosPueblo";
import { esInteractivo } from "../../lib/clasificarNumeros";
import { conSesionConsultorio, esMovimiento, tipoMovimiento } from "../../lib/movimiento/simon/def";
import type { Variante } from "../../lib/movimiento/simon/juego";
import { SesionConsultorio } from "../../components/actividades/movimiento/SesionConsultorio";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { RowMenu } from "../../components/ui/RowMenu";
import { FilterDropdown } from "../../components/ui/FilterDropdown";
import { ResourceDetailView } from "../../components/ui/ResourceDetailView";
import { ResourceCard } from "../../components/ui/ResourceCard";
import { PillToggle } from "../../components/ui/PillToggle";
import { ListaRecursos } from "../../components/profesional/ListaRecursos";
import {
  moduloLabel,
  nivelCognitivoLabel,
  removeResourceFile,
  tipoLabel,
  type MediaResource,
  type NivelCognitivo,
  type ResourceModulo,
  TIPOS,
  tieneVideo,
  type ResourceTipo,
} from "../../lib/mediaResources";
import { ResourceEditor } from "../../components/profesional/ResourceEditor";
import { contenidoDeRecurso } from "../../lib/contenidoRecurso";
import { guionDe } from "../../lib/sesiones";
import { datosDeRecurso } from "../../lib/sesiones/datos";
import { resumenMetrica, useMetricasSesiones } from "../../lib/sesiones/useMetricasSesiones";
import { SesionGuiada } from "../../components/sesion/SesionGuiada";
import { NotasDelEquipo } from "../../components/profesional/NotasDelEquipo";

const modulos = Object.keys(moduloLabel) as ResourceModulo[];
type Pestana = "recursos" | "juegos" | "aprobar" | "dietas" | "falta";
type Estado = "aprobado" | "en_revision" | "bloqueado" | "inactivo";
const ESTADOS: { value: Estado; label: string }[] = [
  { value: "aprobado", label: "Aprobado" },
  { value: "en_revision", label: "En revisión" },
  { value: "bloqueado", label: "Bloqueado" },
  { value: "inactivo", label: "Inactivo" },
];
const nivelesCognitivos = Object.keys(nivelCognitivoLabel) as NivelCognitivo[];

type DuracionBucket = "corta" | "media" | "larga";
const duracionBucketLabel: Record<DuracionBucket, string> = {
  corta: "Hasta 10 min",
  media: "10-15 min",
  larga: "Más de 15 min",
};
function matchesDuracionBucket(r: MediaResource, bucket: DuracionBucket): boolean {
  const max = r.duracion_max ?? r.duracion_min;
  if (max == null) return false;
  if (bucket === "corta") return max <= 10;
  if (bucket === "media") return max > 10 && max <= 15;
  return max > 15;
}

export function Biblioteca() {
  const queryClient = useQueryClient();
  const { data: resources, isLoading, error: loadError } = useQuery({
    queryKey: ["media-resources"],
    queryFn: async () => {
      const { data, error } = await supabase.from("media_resources").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as MediaResource[];
    },
  });

  const [search, setSearch] = useState("");
  // Lista compacta por defecto (con 120+ recursos, las tarjetas mostraban 6
  // por pantalla); se recuerda la elección en este navegador.
  const [vista, setVista] = useState<"lista" | "tarjetas">(() => {
    try {
      return localStorage.getItem("biblioteca-vista") === "tarjetas" ? "tarjetas" : "lista";
    } catch {
      return "lista";
    }
  });
  const cambiarVista = (v: "lista" | "tarjetas") => {
    setVista(v);
    try {
      localStorage.setItem("biblioteca-vista", v);
    } catch {
      /* sin almacenamiento: queda para esta visita */
    }
  };
  const [moduloFilter, setModuloFilter] = useState<ResourceModulo | "">("");
  const [nivelFilter, setNivelFilter] = useState<NivelCognitivo | "">("");
  const [duracionFilter, setDuracionFilter] = useState<DuracionBucket | "">("");
  const [tipoFilter, setTipoFilter] = useState<ResourceTipo | "">("");
  const [videoFilter, setVideoFilter] = useState<"con" | "sin" | "">("");
  const [editing, setEditing] = useState<MediaResource | "new" | null>(null);
  const [previewing, setPreviewing] = useState<MediaResource | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const pedida = params.get("ver");
  const pestana: Pestana = pedida === "juegos" || pedida === "aprobar" || pedida === "dietas" || pedida === "falta" ? pedida : "recursos";
  const setPestana = (p: Pestana) => setParams(p === "recursos" ? {} : { ver: p }, { replace: true });
  const [estadoFilter, setEstadoFilter] = useState<Estado | "">("");
  const [juegoAbierto, setJuegoAbierto] = useState<MediaResource | null>(null);
  // Probar la sesión guiada tal como la recorre la familia (sin guardar nada).
  const [probando, setProbando] = useState<MediaResource | null>(null);
  // Simón dice (o El yigüirro canta): probar el modo consultorio sin paciente (no guarda nada).
  const [consultorio, setConsultorio] = useState<Variante | null>(null);
  const varianteDe = (ex: MediaResource["extras"]): Variante => {
    const t = tipoMovimiento(esMovimiento(ex) ? ex : null);
    return t === "yiguirro" ? "yiguirro" : t === "semaforo" ? "semaforo" : "simon";
  };
  const { data: metricas } = useMetricasSesiones();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (resources ?? []).filter((r) => {
      // Los juegos tienen su propia pestaña.
      if ((pestana === "juegos") !== esInteractivo(r.extras)) return false;
      if (moduloFilter && r.modulo !== moduloFilter) return false;
      if (tipoFilter && r.tipo !== tipoFilter) return false;
      if (videoFilter && tieneVideo(r) !== (videoFilter === "con")) return false;
      if (estadoFilter && (estadoFilter === "inactivo" ? r.activo : !r.activo || r.estado_clinico !== estadoFilter)) return false;
      if (nivelFilter && !(r.niveles_cognitivos ?? []).includes(nivelFilter)) return false;
      if (duracionFilter && !matchesDuracionBucket(r, duracionFilter)) return false;
      if (q && !r.titulo.toLowerCase().includes(q) && !(r.detalle ?? "").toLowerCase().includes(q) && !(r.codigo ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [resources, search, moduloFilter, tipoFilter, videoFilter, nivelFilter, duracionFilter, estadoFilter, pestana]);
  const nJuegos = (resources ?? []).filter((r) => esInteractivo(r.extras)).length;
  const porAprobar = (resources ?? []).filter((r) => r.activo && r.estado_clinico === "en_revision");
  const sinRevisarDietas = (resources ?? []).filter((r) => r.modulo === "nutricion" && !esInteractivo(r.extras) && r.activo && !r.apto_dietas_revisado).length;
  const menuDe = (r: MediaResource) => [
    { label: "Vista previa", onClick: () => (esInteractivo(r.extras) ? setJuegoAbierto(r) : setPreviewing(r)) },
    ...(guionDe(r.codigo) ? [{ label: "Probar la sesión guiada", onClick: () => setProbando(r) }] : []),
    ...(esMovimiento(r.extras) && conSesionConsultorio(r.extras) ? [{ label: "Probar como en consultorio", onClick: () => setConsultorio(varianteDe(r.extras)) }] : []),
    { label: esInteractivo(r.extras) ? "Ajustes avanzados" : "Editar", onClick: () => setEditing(r) },
    { label: r.activo ? "Desactivar" : "Activar", onClick: () => toggleActivo(r) },
    { label: deleting === r.id ? "Eliminando…" : "Eliminar", danger: true, onClick: () => deleteResource(r) },
  ];

  // ?recurso=: abrir uno (desde el buscador).
  const recursoPedido = params.get("recurso");
  useEffect(() => {
    if (!recursoPedido || !resources) return;
    const r = resources.find((x) => x.id === recursoPedido);
    if (r) (esInteractivo(r.extras) ? setJuegoAbierto : setPreviewing)(r);
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recursoPedido, resources]);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["media-resources"] });
  }

  async function toggleActivo(r: MediaResource) {
    const { error } = await supabase.from("media_resources").update({ activo: !r.activo }).eq("id", r.id);
    if (error) {
      setStatusMsg({ text: error.message, error: true });
      return;
    }
    invalidate();
  }

  async function deleteResource(r: MediaResource) {
    setDeleting(r.id);
    const { error } = await supabase.from("media_resources").delete().eq("id", r.id);
    if (error) {
      setDeleting(null);
      setStatusMsg({ text: error.message, error: true });
      return;
    }
    if (r.storage_path) await removeResourceFile(r.storage_path);
    setDeleting(null);
    setStatusMsg({ text: `"${r.titulo}" eliminado.` });
    invalidate();
  }

  // Los filtros elegidos, como chips que se pueden quitar uno por uno.
  const filtrosActivos = [
    pestana === "recursos" && tipoFilter && { nombre: "Tipo", valor: tipoLabel[tipoFilter], quitar: () => setTipoFilter("") },
    pestana === "recursos" && videoFilter && { nombre: "Video", valor: videoFilter === "con" ? "Con video" : "Sin video", quitar: () => setVideoFilter("") },
    pestana === "recursos" && moduloFilter && { nombre: "Módulo", valor: moduloLabel[moduloFilter], quitar: () => setModuloFilter("") },
    estadoFilter && { nombre: "Estado", valor: ESTADOS.find((e) => e.value === estadoFilter)!.label, quitar: () => setEstadoFilter("") },
    nivelFilter && { nombre: "Nivel cognitivo", valor: nivelCognitivoLabel[nivelFilter], quitar: () => setNivelFilter("") },
    pestana === "recursos" && duracionFilter && { nombre: "Duración", valor: duracionBucketLabel[duracionFilter], quitar: () => setDuracionFilter("") },
  ].filter((f): f is { nombre: string; valor: string; quitar: () => void } => !!f);

  return (
    <Pagina>
      <Caja
        titulo="Biblioteca"
        pie={
          <CajaPestanas
            etiqueta="Biblioteca"
            activa={pestana}
            onCambiar={setPestana}
            pestanas={[
              { id: "recursos", label: "Recursos", n: resources ? resources.length - nJuegos : undefined },
              { id: "juegos", label: "Juegos", n: resources ? nJuegos : undefined },
              { id: "aprobar", label: "Por aprobar", n: porAprobar.length || undefined, aviso: porAprobar.length > 0 },
              { id: "dietas", label: "Dietas", n: sinRevisarDietas || undefined },
              { id: "falta", label: "Qué falta" },
            ]}
          />
        }
        acciones={
          <Button dense onClick={() => setEditing("new")}>
            + Nuevo recurso
          </Button>
        }
      >
        {statusMsg && <CajaAviso texto={statusMsg.text} error={statusMsg.error} onCerrar={() => setStatusMsg(null)} />}
        {pestana === "dietas" ? (
          <RevisionDietas onAviso={(text, error) => setStatusMsg({ text, error })} />
        ) : pestana === "aprobar" || pestana === "falta" ? (
          <CajaCuerpo>
            {isLoading ? (
              <p className="m-0 text-sm text-tinta-tenue">Cargando…</p>
            ) : pestana === "aprobar" ? (
              <MesaAprobacion recursos={porAprobar} onAviso={(text, error) => setStatusMsg({ text, error })} onEditar={setEditing} onProbar={setProbando} />
            ) : (
              <HuecosCatalogo recursos={resources ?? []} onAbrir={(r) => (esInteractivo(r.extras) ? setJuegoAbierto(r) : setPreviewing(r))} />
            )}
          </CajaCuerpo>
        ) : (
          <>
        <CajaBarra>
            <input aria-label="Buscar"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pestana === "juegos" ? "Buscar juego" : "Buscar recurso o código"}
              className="flex-1 min-w-[220px] basis-full sm:basis-auto min-h-11 px-4 rounded-full border-[1.5px] border-borde-control bg-white font-sans text-[15px] text-tinta focus:border-verde-profundo"
            />
            <div className="grid w-full grid-cols-2 gap-2 sm:contents max-sm:[&_select]:w-full max-sm:[&_select]:!pl-3.5 max-sm:[&_select]:!pr-3 max-sm:[&_select]:!text-[13.5px]">
            {pestana === "recursos" && (
            <FilterDropdown
              label="Tipo"
              options={TIPOS.filter((t) => t !== "juego_mente").map((t) => ({ value: t, label: tipoLabel[t] }))}
              value={tipoFilter}
              onChange={(v) => setTipoFilter(v as ResourceTipo | "")}
            />
            )}
            {pestana === "recursos" && (
            <FilterDropdown
              label="Video"
              options={[{ value: "con", label: "Con video" }, { value: "sin", label: "Sin video" }]}
              value={videoFilter}
              onChange={(v) => setVideoFilter(v as "con" | "sin" | "")}
            />
            )}
            {pestana === "recursos" && (
            <FilterDropdown
              label="Módulo"
              options={modulos.map((m) => ({ value: m, label: moduloLabel[m] }))}
              value={moduloFilter}
              onChange={(v) => setModuloFilter(v as ResourceModulo | "")}
            />
            )}
            <FilterDropdown label="Estado" options={ESTADOS} value={estadoFilter} onChange={(v) => setEstadoFilter(v as Estado | "")} />
            <FilterDropdown
              label="Nivel"
              options={nivelesCognitivos.map((n) => ({ value: n, label: nivelCognitivoLabel[n] }))}
              value={nivelFilter}
              onChange={(v) => setNivelFilter(v as NivelCognitivo | "")}
            />
            {pestana === "recursos" && (
            <FilterDropdown
              label="Duración"
              options={(Object.keys(duracionBucketLabel) as DuracionBucket[]).map((b) => ({ value: b, label: duracionBucketLabel[b] }))}
              value={duracionFilter}
              onChange={(v) => setDuracionFilter(v as DuracionBucket | "")}
            />
            )}
            </div>
        </CajaBarra>
        {filtrosActivos.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-5 sm:px-8 py-3 border-b border-borde-suave">
            {filtrosActivos.map((f) => (
              <button
                key={f.nombre}
                type="button"
                onClick={f.quitar}
                aria-label={`Quitar el filtro ${f.nombre}: ${f.valor}`}
                className="inline-flex items-center gap-1.5 min-h-9 pl-3 pr-2.5 rounded-full border border-borde bg-campo text-[13.5px] font-semibold text-tinta cursor-pointer hover:border-verde-serenidad"
              >
                {f.valor}
                <span aria-hidden="true" className="text-tinta-tenue">✕</span>
              </button>
            ))}
            <button type="button" onClick={() => filtrosActivos.forEach((f) => f.quitar())} className="min-h-9 px-2 bg-transparent border-0 text-[13.5px] font-bold text-verde-profundo underline underline-offset-4 cursor-pointer">
              Limpiar
            </button>
          </div>
        )}

        <CajaCuerpo>
          {isLoading && <p className="m-0 text-sm text-tinta-tenue">Cargando…</p>}
          {loadError && <p className="m-0 text-sm text-alerta-texto">No pudimos cargar los recursos.</p>}
          {pestana === "juegos" ? (
            !isLoading && <GrillaJuegos juegos={filtered} onAbrir={setJuegoAbierto} menu={menuDe} />
          ) : (
            <>
              {filtered.length === 0 && !isLoading && <p className="m-0 text-sm text-tinta-tenue">Sin resultados.</p>}
              {filtered.length > 0 && (
                <div className="mb-4 flex justify-end">
                  <PillToggle
                    value={vista}
                    onChange={cambiarVista}
                    options={[
                      { value: "lista", label: "Lista" },
                      { value: "tarjetas", label: "Tarjetas" },
                    ]}
                  />
                </div>
              )}
              {vista === "lista" ? (
                <ListaRecursos recursos={filtered} onAbrir={setPreviewing} menuDe={menuDe} />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filtered.map((r) => (
                    <ResourceCard key={r.id} resource={r} onClick={() => setPreviewing(r)} actions={<RowMenu items={menuDe(r)} />} />
                  ))}
                </div>
              )}
            </>
          )}
        </CajaCuerpo>
          </>
        )}
      </Caja>

      {editing && (
        <ResourceEditor
          resource={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(msg) => {
            setStatusMsg({ text: msg });
            invalidate();
          }}
          onError={(msg) => setStatusMsg({ text: msg, error: true })}
        />
      )}

      {juegoAbierto && (
        <FichaJuego
          r={juegoAbierto}
          onClose={() => setJuegoAbierto(null)}
          onAjustes={() => {
            setEditing(juegoAbierto);
            setJuegoAbierto(null);
          }}
          menu={menuDe(juegoAbierto).filter((m) => m.label !== "Vista previa" && m.label !== "Ajustes avanzados")}
        />
      )}

      {probando && guionDe(probando.codigo) && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-fondo-papel">
          <SesionGuiada
            guion={guionDe(probando.codigo)!}
            datos={datosDeRecurso(probando)}
            etapas={[]}
            onSalir={() => setProbando(null)}
            onTerminar={() => setProbando(null)}
            registro={false}
          />
        </div>
      )}

      {consultorio && <SesionConsultorio patientId={null} variante={consultorio} onCerrar={() => setConsultorio(null)} />}

      {previewing && (
        <Modal onClose={() => setPreviewing(null)}>
          <p className="m-0 mb-1 text-[13px] tracking-[0.14em] uppercase text-tinta-tenue">Así lo ve la familia</p>
          <h3 className="font-serif font-normal text-2xl m-0 mb-4">{previewing.titulo}</h3>
          {guionDe(previewing.codigo) && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-verde-tenue border border-verde-serenidad/40 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="m-0 text-[14.5px] leading-snug text-tinta">
                  <strong>Con sesión guiada</strong>
                </p>
                {previewing.codigo && metricas?.get(previewing.codigo) && (
                  <p className="m-0 mt-1.5 text-[13px] leading-snug text-tinta-suave">
                    <span className="font-semibold text-verde-profundo">Cómo les va: </span>
                    {resumenMetrica(metricas.get(previewing.codigo)!).join(" · ")}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setProbando(previewing);
                  setPreviewing(null);
                }}
                className="shrink-0 min-h-10 px-4 rounded-full border-0 bg-tinta text-white font-semibold text-[14px] cursor-pointer hover:bg-verde-profundo"
              >
                Probar la sesión
              </button>
            </div>
          )}
          {esMovimiento(previewing.extras) && conSesionConsultorio(previewing.extras) && (
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-verde-tenue border border-verde-serenidad/40 px-4 py-3">
              <p className="m-0 min-w-0 basis-full text-[14.5px] leading-snug text-tinta">
                <strong>Con cámara.</strong> Al probar no se guarda nada.
              </p>
              <button
                type="button"
                onClick={() => {
                  // El juego está más abajo, en la vista de la familia: se lleva ahí y al botón «Empezar».
                  const zona = document.getElementById("vista-familia");
                  zona?.scrollIntoView({ behavior: "smooth", block: "start" });
                  const empezar = [...(zona?.querySelectorAll<HTMLButtonElement>("button") ?? [])].find((b) => /empezar/i.test(b.textContent ?? ""));
                  empezar?.focus({ preventScroll: true });
                }}
                className="shrink-0 min-h-11 px-4 rounded-full border-[1.5px] border-tinta bg-white text-tinta font-semibold text-[14px] cursor-pointer hover:bg-campo"
              >
                Probar como en casa
              </button>
              <button
                type="button"
                onClick={() => {
                  setConsultorio(varianteDe(previewing.extras));
                  setPreviewing(null);
                }}
                className="shrink-0 min-h-11 px-4 rounded-full border-0 bg-tinta text-white font-semibold text-[14px] cursor-pointer hover:bg-verde-profundo"
              >
                Probar como en consultorio
              </button>
            </div>
          )}
          <div id="vista-familia" className="grid grid-cols-1 gap-4 scroll-mt-4">
            <ResourceDetailView
              content={contenidoDeRecurso(previewing, `${tipoLabel[previewing.tipo]}${previewing.duracion ? ` · ${previewing.duracion}` : ""}`, null)}
            />
            {previewing.precaucion && (
              <p className="m-0 text-[15px] leading-relaxed text-semaforo-amarillo-texto bg-aviso rounded-xl px-4 py-3">{previewing.precaucion}</p>
            )}
          </div>
          <NotasDelEquipo resourceId={previewing.id} />
        </Modal>
      )}
    </Pagina>
  );
}
