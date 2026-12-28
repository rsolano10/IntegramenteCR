import { useEffect, useMemo, useState, type ReactNode } from "react";
import { usePendientesClinicos, type PendienteClinico } from "../../lib/valoracionesClinicas";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../lib/useSession";
import { useEsAdmin } from "../../lib/useEsAdmin";
import { semaforoData } from "../../lib/rules";
import { patientPath, usePatients, type PatientRow } from "../../lib/patients";
import { useCuentaPorPaciente } from "../../lib/usePanelCuentas";
import { esperaDesde, pasosDe, type Paso, type TipoPaso, type Vista } from "../../lib/siguientePaso";
import type { FilaCuenta } from "../../lib/cuentas";
import type { ManagedAccount } from "../../lib/adminAccounts";
import { motivoLabel, usePendientesAsistente, type PendienteRevision } from "../../lib/asistenteRevision";
import type { Semaforo } from "../../lib/mockData";
import { senalesDeLaSemana, tareasParaCoordinar, useMetricasPrograma, usePanelSenales, useSolicitudesPendientes, type MetricasPrograma, type SenalFamilia, type SolicitudPendiente } from "../../lib/panelClinica";
import { TIPO_TAREA, resumenDecision, useTareasEquipo, type TareaEquipo } from "../../lib/tareasEquipo";
import { chequeosPorAtender, useChequeosClinica, type ChequeoClinica } from "../../lib/useChequeoCuidador";
import { resumenChequeo } from "../../lib/chequeoCuidador";
import { AlertasRiesgoBanner } from "../../components/profesional/AlertasRiesgoBanner";
import { EjesRojosSinRevisar } from "../../components/revision/EjesRojosSinRevisar";
import { AccountDetailModal } from "../../components/profesional/AccountDetailModal";
import { Avatar, BotonPaso } from "../../components/profesional/usuarios/piezas";
import { useFamiliaAcciones } from "../../components/profesional/usuarios/useFamiliaAcciones";
import { BadgeRol } from "../../components/ui/AccountMenu";
import { RowMenu } from "../../components/ui/RowMenu";
import { Caja, CajaAviso, CajaCuerpo, Pagina } from "../../components/profesional/Caja";

// Pendientes de nutrición: se abren en la pestaña Nutrición de la persona.
const NUTRICION_PC = new Set(["nutricion_indicacion", "nutricion_peso", "nutricion_ingesta", "nutricion_medida", "mna_sf", "receta_ia", "menu_ia", "composicion", "resumen_nutricion", "nutricion_musculo", "menu_falta"]);

// Panel de la clínica: una sola cola de pendientes, agrupada por tipo y en
// orden de urgencia, con la acción de cada familia a un toque. El
// administrador ve además las métricas generales del programa.

type GrupoId = TipoPaso | "asistente" | "ayuda" | "datos" | "equipo" | "cuidador" | "clinica";

type Item =
  | { kind: "familia"; id: string; p: PatientRow; f: FilaCuenta | undefined; paso: Paso; otros: Paso[] }
  | { kind: "asistente"; id: string; r: PendienteRevision; urgente: boolean }
  | { kind: "ayuda"; id: string; s: SenalFamilia }
  | { kind: "datos"; id: string; sol: SolicitudPendiente; vencida: boolean }
  | { kind: "equipo"; id: string; t: TareaEquipo; motivo: "vencida" | "respuesta" }
  | { kind: "cuidador"; id: string; c: ChequeoClinica; paciente: string }
  | { kind: "clinica"; id: string; pc: PendienteClinico };

const nombreDe = (it: Item) =>
  it.kind === "familia" ? it.p.nombre : it.kind === "asistente" ? it.r.patient_nombre : it.kind === "ayuda" ? it.s.nombre : it.kind === "datos" ? (it.sol.nombre ?? "Una solicitud") : it.kind === "cuidador" ? (it.c.cuidador ?? `quien cuida a ${it.paciente}`) : it.kind === "clinica" ? it.pc.nombre : (it.t.paciente ?? it.t.titulo);

// Orden de la cola: lo de la familia por urgencia, con los pedidos de ayuda
// y quien cuida con mucha carga (chequeo mensual) después de aprobar y las solicitudes de datos (con plazo legal) después de
// cobrar. Si el asistente marcó algo urgente, eso va primero.
const ORDEN_COLA: GrupoId[] = ["aprobar", "ayuda", "cuidador", "duplicado", "sin_semana", "pagar", "datos", "evaluar", "revisar", "asignar", "clinica", "equipo", "asistente", "contactar"];

const GRUPOS: Record<GrupoId, { titulo: string; corto: string; desc: string; vista?: Vista; icono: ReactNode; tinta: string }> = {
  aprobar: {
    titulo: "Cuentas por aprobar",
    corto: "Por aprobar",
    desc: "Completaron el cuestionario y esperan tu aprobación para empezar la semana gratis.",
    vista: "aprobar",
    tinta: "bg-verde-profundo text-white",
    icono: <path d="M5 12.5l4.2 4.2L19 7" />,
  },
  duplicado: {
    titulo: "Posibles duplicados",
    corto: "Duplicados",
    desc: "Revisá si es la misma persona antes de seguir.",
    vista: "accion",
    tinta: "bg-aviso text-aviso-texto",
    icono: (
      <>
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
      </>
    ),
  },
  sin_semana: {
    titulo: "Familias sin semana",
    corto: "Sin semana",
    desc: "Su última semana terminó y no tienen otra publicada: hoy no tienen actividades.",
    vista: "sin_semana",
    tinta: "bg-alerta text-alerta-texto border border-alerta-borde",
    icono: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M4 10h16M9 3v4M15 3v4M10 14l4 4M14 14l-4 4" />
      </>
    ),
  },
  pagar: {
    titulo: "Semana gratis por terminar",
    corto: "Cobros",
    desc: "Confirmá el pago para que la familia siga sin interrupciones.",
    vista: "gratis",
    tinta: "bg-aviso text-aviso-texto",
    icono: (
      <>
        <rect x="3" y="6" width="18" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
  },
  asistente: {
    titulo: "Conversaciones del asistente",
    corto: "Asistente",
    desc: "Lo que el asistente marcó para que lo leás.",
    tinta: "bg-[#e6eeef] text-verde-profundo",
    icono: <path d="M5 18.5V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8.5L5 18.5Z" />,
  },
  evaluar: {
    titulo: "Pacientes por evaluar",
    corto: "Por evaluar",
    desc: "Falta su evaluación inicial para armar el plan.",
    vista: "evaluar",
    tinta: "bg-[#e6eeef] text-verde-profundo",
    icono: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4h6v3H9zM9 12h6M9 16h4" />
      </>
    ),
  },
  revisar: {
    titulo: "Semanas por revisar",
    corto: "Revisar semana",
    desc: "Su semana terminó y falta tu revisión: mirá cómo les fue.",
    vista: "revisar",
    tinta: "bg-aviso text-aviso-texto",
    icono: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m20 20-4.2-4.2" />
      </>
    ),
  },
  asignar: {
    titulo: "Semanas por asignar",
    corto: "Asignar semana",
    desc: "Su semana termina pronto o ya la registraron, y todavía no tienen la próxima.",
    vista: "asignar",
    tinta: "bg-[#e6eeef] text-verde-profundo",
    icono: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M4 10h16M9 3v4M15 3v4M12 13v4M10 15h4" />
      </>
    ),
  },
  clinica: {
    titulo: "Revisión clínica",
    corto: "Clínica",
    desc: "Valoraciones de base o de control, etapas sin confirmar, ejes a revisar, perfiles que cambiaron, actividades para ajustar y señales de nutrición (peso, comidas, MNA-SF, lo que propuso la IA).",
    tinta: "bg-[#e6eeef] text-verde-profundo",
    icono: (
      <>
        <path d="M9 4h6v3H9z" />
        <rect x="5" y="5.5" width="14" height="15" rx="2" />
        <path d="M9 13h2l1-2 2 4 1-2h1" />
      </>
    ),
  },
  cuidador: {
    titulo: "Quien cuida necesita apoyo",
    corto: "Cuidadores",
    desc: "Contaron en «¿Cómo estás vos?» que este mes les pesó mucho. Escribiles en estos días.",
    tinta: "bg-aviso text-aviso-texto",
    icono: <path d="M12 19.5s-7-4.3-7-9.3A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.2c0 5-7 9.3-7 9.3z" />,
  },
  ayuda: {
    titulo: "Pedidos de ayuda",
    corto: "Ayuda",
    desc: "Tocaron «Necesito ayuda» durante una actividad y nadie lo marcó como visto.",
    tinta: "bg-alerta text-alerta-texto border border-alerta-borde",
    icono: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8v.2" />
      </>
    ),
  },
  datos: {
    titulo: "Solicitudes sobre datos personales",
    corto: "Datos (Ley 8968)",
    desc: "Pedidos manuales que necesitan respuesta en 5 días hábiles.",
    tinta: "bg-aviso text-aviso-texto",
    icono: (
      <>
        <path d="M12 3.5 5 6.5v5c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9v-5z" />
        <path d="M9.5 12l1.8 1.8 3.4-3.6" />
      </>
    ),
  },
  equipo: {
    titulo: "Del equipo",
    corto: "Equipo",
    desc: "Revisiones que ya vencieron y respuestas con cambios o comentarios para leer.",
    tinta: "bg-[#e6eeef] text-verde-profundo",
    icono: (
      <>
        <circle cx="9" cy="9" r="3" />
        <circle cx="16.5" cy="10" r="2.4" />
        <path d="M3.5 19c.6-3 2.8-4.7 5.5-4.7s4.9 1.7 5.5 4.7M14.5 14.6c2.6-.3 4.6 1.2 5.2 3.9" />
      </>
    ),
  },
  contactar: {
    titulo: "Familias inactivas",
    corto: "Inactivas",
    desc: "Llevan tiempo sin registrar actividad. Un mensaje a tiempo ayuda.",
    vista: "inactivas",
    tinta: "bg-campo text-tinta-suave border border-borde",
    icono: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4l2.5 2" />
      </>
    ),
  },
};

const POR_GRUPO_EN_TODO = 4;

function Icono({ id, size = 34 }: { id: GrupoId; size?: number }) {
  const g = GRUPOS[id];
  return (
    <span className={`shrink-0 rounded-[10px] inline-flex items-center justify-center ${g.tinta}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size * 0.53} height={size * 0.53} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {g.icono}
      </svg>
    </span>
  );
}

function haceCuanto(iso: string) {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  return `hace ${dias} días`;
}

function saludo(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

function fechaLarga(d = new Date()) {
  const s = d.toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function Panel() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useSession();
  const esAdmin = useEsAdmin();
  const nombre = session.status === "authed" ? session.profile.nombre : "";

  const location = useLocation();
  const [statusMsg, setStatusMsg] = useState<{ text: string; error?: boolean } | null>(
    (location.state as { statusMsg?: { text: string; error?: boolean } } | null)?.statusMsg ?? null,
  );
  // Llega desde la ficha del paciente tras aceptar/rechazar/publicar: se
  // muestra una vez y se limpia para que un refresh no lo repita.
  useEffect(() => {
    if ((location.state as { statusMsg?: unknown } | null)?.statusMsg) navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [filtro, setFiltro] = useState<GrupoId | null>(null);
  const [openAccount, setOpenAccount] = useState<ManagedAccount | null>(null);

  const { data: patients, isLoading: cargandoPacientes } = usePatients();
  // Lo que no carga no frena la cola: se avisa y se muestra el resto.
  const asistenteQ = usePendientesAsistente();
  const senalesQ = usePanelSenales();
  const solicitudesQ = useSolicitudesPendientes(esAdmin);
  const tareasQ = useTareasEquipo();
  const chequeosQ = useChequeosClinica();
  const clinicosQ = usePendientesClinicos();
  const pendientesAsistente = asistenteQ.data;
  const { porPaciente: cuentas } = useCuentaPorPaciente();

  function handleChanged(text: string, error?: boolean) {
    setStatusMsg({ text, error });
    queryClient.invalidateQueries({ queryKey: ["managed-accounts"] });
    queryClient.invalidateQueries({ queryKey: ["patients"] });
    queryClient.invalidateQueries({ queryKey: ["panel-cuentas"] });
    queryClient.invalidateQueries({ queryKey: ["panel-senales"] });
  }
  const fam = useFamiliaAcciones({ patients, cuentas, onChanged: handleChanged, onOpenAccount: setOpenAccount });

  // La cola: cada familia con su siguiente paso (y los demás al lado), las
  // conversaciones del asistente, los pedidos de ayuda, las solicitudes de
  // datos y lo del equipo, agrupados. En cada grupo, el que más espera primero.
  const { grupos, alDia, total } = useMemo(() => {
    const porGrupo = new Map<GrupoId, Item[]>();
    const sumar = (g: GrupoId, it: Item) => porGrupo.set(g, [...(porGrupo.get(g) ?? []), it]);
    let alDia = 0;
    for (const p of patients ?? []) {
      const f = cuentas.get(p.id);
      const [paso, ...otros] = pasosDe(p, f);
      if (!paso) {
        alDia++;
        continue;
      }
      sumar(paso.tipo, { kind: "familia", id: p.id, p, f, paso, otros });
    }
    for (const lista of porGrupo.values()) lista.sort((a, b) => (a.kind === "familia" && b.kind === "familia" ? esperaDesde(a.paso) - esperaDesde(b.paso) : 0));

    for (const s of senalesQ.data ?? []) if (s.pedidos_sin_ver > 0) sumar("ayuda", { kind: "ayuda", id: `ayuda-${s.patient_id}`, s });
    porGrupo.get("ayuda")?.sort((a, b) => (a.kind === "ayuda" && b.kind === "ayuda" ? +new Date(a.s.ultimo_pedido ?? 0) - +new Date(b.s.ultimo_pedido ?? 0) : 0));

    const hoy = new Date().toISOString().slice(0, 10);
    for (const sol of solicitudesQ.data ?? []) sumar("datos", { kind: "datos", id: `datos-${sol.id}`, sol, vencida: sol.vence_el < hoy });

    for (const { t, motivo } of tareasParaCoordinar(tareasQ.data ?? [])) sumar("equipo", { kind: "equipo", id: `equipo-${t.id}`, t, motivo });
    porGrupo.get("equipo")?.sort((a, b) => (a.kind === "equipo" && b.kind === "equipo" ? Number(b.motivo === "vencida") - Number(a.motivo === "vencida") || (a.t.vence ?? "").localeCompare(b.t.vence ?? "") : 0));

    const nombres = new Map((patients ?? []).map((p) => [p.id, p.nombre]));
    for (const c of chequeosPorAtender(chequeosQ.data)) sumar("cuidador", { kind: "cuidador", id: `cuidador-${c.id}`, c, paciente: nombres.get(c.patient_id) ?? "su familiar" });
    porGrupo.get("cuidador")?.reverse();

    // Lo clínico: primero ejes a revisar y perfiles que cambiaron.
    const PESO: Record<string, number> = { nutricion_indicacion: 0, nutricion_peso: 0, cognitivo_a_revisar: 0, nutricion_ingesta: 1, perfil_cambio: 1, nivel: 2, receta_ia: 2, menu_ia: 2, nutricion_musculo: 1, composicion: 2, resumen_nutricion: 2, menu_falta: 3, valoracion_control: 3, mna_sf: 3, nutricion_medida: 4, etapa_sin_confirmar: 4, valoracion_inicial: 5, esfuerzo_alto: 1, silla30: 4 };
    const pesoDe = (pc: PendienteClinico) => Math.min(...pc.motivos.map((m) => PESO[m.tipo] ?? 9));
    for (const pc of [...(clinicosQ.data ?? [])].sort((a, b) => pesoDe(a) - pesoDe(b))) sumar("clinica", { kind: "clinica", id: `clinica-${pc.patient_id}`, pc });

    const conv = (pendientesAsistente ?? []).map<Item>((r) => ({ kind: "asistente", id: r.patient_id, r, urgente: r.motivos.includes("emergencia") || r.motivos.includes("riesgo") }));
    conv.sort((a, b) => (a.kind === "asistente" && b.kind === "asistente" ? Number(b.urgente) - Number(a.urgente) || +new Date(b.r.ultimo_at) - +new Date(a.r.ultimo_at) : 0));
    if (conv.length) porGrupo.set("asistente", conv);

    const hayUrgente = conv.some((c) => c.kind === "asistente" && c.urgente);
    const orden: GrupoId[] = hayUrgente ? ["asistente", ...ORDEN_COLA.filter((g) => g !== "asistente")] : ORDEN_COLA;
    const grupos = orden.filter((id) => porGrupo.has(id)).map((id) => ({ id, items: porGrupo.get(id)! }));
    return { grupos, alDia, total: grupos.reduce((n, g) => n + g.items.length, 0) };
  }, [patients, cuentas, pendientesAsistente, senalesQ.data, solicitudesQ.data, tareasQ.data, chequeosQ.data, clinicosQ.data]);

  const filtroActivo = filtro && grupos.some((g) => g.id === filtro) ? filtro : null;
  const visibles = filtroActivo ? grupos.filter((g) => g.id === filtroActivo) : grupos;
  const cargando = cargandoPacientes || asistenteQ.isLoading;
  const fallo = [asistenteQ.isError && "las conversaciones del asistente", senalesQ.isError && "los pedidos de ayuda y las señales de la semana", tareasQ.isError && "las tareas del equipo", solicitudesQ.isError && "las solicitudes de datos", chequeosQ.isError && "cómo están quienes cuidan", clinicosQ.isError && "la revisión clínica"].filter(Boolean) as string[];
  const conFiltros = grupos.length > 1;
  const primero = grupos[0];

  return (
    <Pagina>
      <AlertasRiesgoBanner />
      <EjesRojosSinRevisar />

      <Caja
        id="pendientes"
        eyebrow={
          <>
            {fechaLarga()}
            {esAdmin && <BadgeRol texto="Administrador" />}
          </>
        }
        titulo={
          <>
            {saludo()}
            {/* La cuenta del programa no es una persona: sin nombre en el saludo. */}
            {nombre && !/integramente/i.test(nombre) ? `, ${nombre.split(" ")[0]}` : ""}
          </>
        }
        descripcion={
          cargando ? null : total > 0 ? (
            <>
              Empezá por {GRUPOS[primero.id].titulo.toLowerCase()}:{" "}
              <strong className="text-tinta">{nombreDe(primero.items[0])}</strong>
              {primero.items.length > 1 ? ` y ${primero.items.length - 1} más.` : "."}
            </>
          ) : (
            "No hay nada pendiente. Las familias están avanzando con su semana."
          )
        }
        acciones={
          <>
            <BuscarFamilia patients={patients ?? []} />
            {esAdmin && (
              <button
                type="button"
                onClick={() => document.getElementById("metricas")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="h-9 px-3.5 rounded-full border-[1.5px] border-borde-campo bg-white/80 font-sans text-[13px] font-bold text-verde-profundo cursor-pointer hover:border-verde-profundo"
              >
                Métricas generales ↓
              </button>
            )}
            {!cargando && total > 0 && <Medallon total={total} alDia={alDia} />}
          </>
        }
      >
        {statusMsg && <CajaAviso texto={statusMsg.text} error={statusMsg.error} onCerrar={() => setStatusMsg(null)} />}
        {fallo.length > 0 && <CajaAviso error texto={`No se pudieron cargar ${fallo.join(", ")}. Lo demás está al día; probá recargar en un rato.`} />}
        {cargando ? (
          <Esqueleto />
        ) : total === 0 ? (
          <TodoAlDia alDia={alDia} />
        ) : (
          <div className={`grid grid-cols-1 ${conFiltros ? "lg:grid-cols-[264px_minmax(0,1fr)]" : ""}`}>
            {/* Filtros: columna en escritorio, fila deslizable en celular. Con un solo grupo no hacen falta. */}
            {conFiltros && <nav aria-label="Filtrar pendientes" className="min-w-0 bg-[#faf7ee] border-b lg:border-b-0 lg:border-r border-borde-suave">
              <div className="lg:sticky lg:top-4 lg:p-4">
                <p className="hidden lg:block m-0 mb-2 px-2 text-[14px] font-extrabold tracking-[0.14em] uppercase text-tinta-tenue">Ver</p>
                <div className="flex lg:grid gap-2 lg:gap-1 overflow-x-auto px-4 py-3 lg:p-0 [scrollbar-width:none]">
                  <Filtro activo={!filtroActivo} onClick={() => setFiltro(null)} n={total} label="Todo" />
                  {grupos.map((g) => (
                    <Filtro
                      key={g.id}
                      activo={filtroActivo === g.id}
                      onClick={() => setFiltro(filtroActivo === g.id ? null : g.id)}
                      n={g.items.length}
                      label={GRUPOS[g.id].corto}
                      icono={g.id}
                      urgente={g.id === "asistente" && g.items.some((i) => i.kind === "asistente" && i.urgente)}
                    />
                  ))}
                </div>
                {alDia > 0 && (
                  <Link
                    to="/app/profesional/usuarios?vista=todas"
                    className="hidden lg:flex items-center gap-2.5 mt-5 px-3 py-3 rounded-2xl bg-white border border-borde-suave text-[13px] leading-snug text-verde-profundo no-underline hover:border-verde-serenidad"
                  >
                    <Chequecito />
                    <span>
                      <strong>{alDia === 1 ? "1 familia" : `${alDia} familias`}</strong> al día, sin nada pendiente
                    </span>
                  </Link>
                )}
              </div>
            </nav>}

            {/* La cola */}
            <div className="min-w-0">
              {visibles.map((g, gi) => {
                const meta = GRUPOS[g.id];
                const enTodo = !filtroActivo;
                const items = enTodo ? g.items.slice(0, POR_GRUPO_EN_TODO) : g.items;
                const resto = g.items.length - items.length;
                return (
                  <section key={g.id} aria-labelledby={`grupo-${g.id}`} className={gi > 0 ? "border-t-[6px] border-[#f6f2e6]" : ""}>
                    <div className="flex items-start gap-3.5 px-5 pt-5 pb-3.5 sm:px-7">
                      <Icono id={g.id} />
                      <div className="min-w-0 flex-1">
                        <h3 id={`grupo-${g.id}`} className="m-0 text-[17px] font-extrabold text-tinta">
                          {meta.titulo}{" "}
                          <span className="ml-1 align-[2px] min-w-[24px] h-[22px] px-1.5 rounded-full bg-campo border border-borde text-[12.5px] font-extrabold text-tinta-suave inline-flex items-center justify-center">{g.items.length}</span>
                        </h3>
                        <p className="m-0 mt-0.5 text-[13.5px] text-tinta-suave leading-snug">{meta.desc}</p>
                      </div>
                      {meta.vista && !enTodo && (
                        <Link to={`/app/profesional/usuarios?vista=${meta.vista}`} className="hidden sm:inline shrink-0 mt-1 text-[13px] font-bold text-verde-profundo no-underline hover:underline">
                          Ver en Usuarios
                        </Link>
                      )}
                    </div>
                    <ul className="list-none m-0 p-0 border-t border-borde-suave">
                      {items.map((it, i) => (
                        <li key={it.id} className="border-b border-borde-suave last:border-b-0">
                          {it.kind === "familia" ? (
                            <FilaFamilia
                              it={it}
                              primero={enTodo && gi === 0 && i === 0}
                              prueba={fam.prueba.has(it.p.id)}
                              ocupado={fam.ocupado === it.p.id}
                              onAbrir={() => fam.abrir(it.p.id)}
                              onAccion={(paso) => fam.accion(paso, it.p, it.f)}
                              menu={fam.menuDe(it.p, it.f)}
                            />
                          ) : it.kind === "asistente" ? (
                            <FilaAsistente it={it} primero={enTodo && gi === 0 && i === 0} onAbrir={() => navigate(patientPath(it.r.patient_id, "asistente"))} />
                          ) : it.kind === "ayuda" ? (
                            <FilaSimple
                              avatarId={it.s.patient_id}
                              nombre={it.s.nombre}
                              detalle={`${it.s.pedidos_sin_ver === 1 ? "Pidió ayuda" : `Pidió ayuda ${it.s.pedidos_sin_ver} veces`}${it.s.ultimo_pedido ? ` · ${haceCuanto(it.s.ultimo_pedido)}` : ""}`}
                              boton="Ver el pedido"
                              primero={enTodo && gi === 0 && i === 0}
                              onAbrir={() => navigate(patientPath(it.s.patient_id))}
                            />
                          ) : it.kind === "cuidador" ? (
                            <FilaSimple
                              avatarId={it.c.patient_id}
                              nombre={it.c.cuidador ?? `Quien cuida a ${it.paciente}`}
                              detalle={`Cuida a ${it.paciente.split(" ")[0]} · ${resumenChequeo(it.c.respuestas)} · ${haceCuanto(it.c.created_at)}`}
                              alerta
                              boton="Ver y escribirle"
                              primero={enTodo && gi === 0 && i === 0}
                              onAbrir={() => navigate(patientPath(it.c.patient_id, "planificar"))}
                            />
                          ) : it.kind === "clinica" ? (
                            <FilaSimple
                              avatarId={it.pc.patient_id}
                              nombre={it.pc.nombre}
                              detalle={it.pc.motivos.map((m) => m.texto).join(" ")}
                              alerta={it.pc.motivos.some((m) => m.tipo === "cognitivo_a_revisar" || m.tipo === "nutricion_peso" || m.tipo === "nutricion_musculo" || m.tipo === "nutricion_ingesta")}
                              boton={it.pc.motivos.every((m) => m.tipo === "nivel") ? "Ajustar" : it.pc.motivos.every((m) => NUTRICION_PC.has(m.tipo)) ? "Abrir nutrición" : "Abrir valoración"}
                              primero={enTodo && gi === 0 && i === 0}
                              onAbrir={() =>
                                navigate(
                                  patientPath(
                                    it.pc.patient_id,
                                    it.pc.motivos.every((m) => m.tipo === "nivel" || m.tipo === "perfil_cambio") ? "planificar" : it.pc.motivos.every((m) => NUTRICION_PC.has(m.tipo)) ? "nutricion" : "evaluacion",
                                  ),
                                )
                              }
                            />
                          ) : it.kind === "datos" ? (
                            <FilaSimple
                              avatarId={it.sol.id}
                              nombre={it.sol.nombre ?? "Solicitud sin nombre"}
                              detalle={`${TIPO_SOLICITUD[it.sol.tipo]} · ${it.vencida ? "venció" : "vence"} el ${fechaCorta(it.sol.vence_el)}`}
                              alerta={it.vencida}
                              boton="Responder"
                              primero={enTodo && gi === 0 && i === 0}
                              onAbrir={() => navigate("/app/profesional/admin#solicitudes-datos")}
                            />
                          ) : (
                            <FilaSimple
                              avatarId={it.t.patient_id ?? it.t.id}
                              nombre={it.t.paciente ?? it.t.titulo}
                              detalle={
                                it.motivo === "vencida"
                                  ? `${TIPO_TAREA[it.t.tipo]} · ${it.t.asignada_nombre} · venció el ${fechaCorta(it.t.vence!.slice(0, 10))}`
                                  : `${it.t.asignada_nombre} respondió: ${resumenDecision(it.t) ?? (it.t.resultado === "con_cambios" ? "con cambios sugeridos" : it.t.resultado === "aprobado" ? "aprobado" : "con comentarios")}${it.t.por_decidir ? ` · ${it.t.por_decidir} sin decidir` : ""}`
                              }
                              alerta={it.motivo === "vencida"}
                              boton={it.motivo === "vencida" ? "Ver la tarea" : "Decidir"}
                              primero={enTodo && gi === 0 && i === 0}
                              onAbrir={() => navigate(it.motivo === "vencida" ? "/app/profesional/tareas" : "/app/profesional/tareas?vista=decidir")}
                            />
                          )}
                        </li>
                      ))}
                    </ul>
                    {resto > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setFiltro(g.id);
                          document.getElementById("pendientes")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="w-full px-5 sm:px-7 py-3 border-0 border-t border-borde-suave bg-[#fcfbf6] font-sans text-[13.5px] font-bold text-verde-profundo cursor-pointer text-left hover:bg-campo"
                      >
                        Ver {resto === 1 ? "1 más" : `los ${resto} restantes`} →
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </Caja>

      {!cargando && <ComoVaLaSemana senales={senalesQ.data ?? []} />}

      {esAdmin && <MetricasGenerales patients={patients ?? []} prueba={fam.prueba} />}

      {fam.elementos}
      {openAccount && (
        <AccountDetailModal
          account={openAccount}
          onClose={() => setOpenAccount(null)}
          onChanged={handleChanged}
          onViewPatient={(patientId) => {
            setOpenAccount(null);
            navigate(patientPath(patientId));
          }}
        />
      )}
    </Pagina>
  );
}

// El total de pendientes, en una píldora oscura con el número en mostaza.
function Medallon({ total, alDia }: { total: number; alDia: number }) {
  return (
    <span className="flex items-center gap-3">
      {alDia > 0 && (
        <span className="max-sm:hidden inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/80 border border-borde-suave text-[13px] font-semibold text-verde-profundo">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.2 4.2L19 7" />
          </svg>
          {alDia} al día
        </span>
      )}
      <span className="flex items-center gap-2.5 h-12 pl-1.5 pr-4 rounded-full bg-tinta text-white">
        <span className="min-w-9 h-9 px-1.5 rounded-full bg-mostaza-vital text-tinta font-serif text-[20px] leading-none inline-flex items-center justify-center">{total}</span>
        <span className="text-[14px] font-bold">{total === 1 ? "pendiente" : "pendientes"}</span>
      </span>
    </span>
  );
}

function Filtro({ activo, onClick, n, label, icono, urgente }: { activo: boolean; onClick: () => void; n: number; label: string; icono?: GrupoId; urgente?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`shrink-0 flex items-center gap-2.5 h-[42px] lg:h-[46px] pl-2 pr-3.5 lg:pr-3 rounded-full lg:rounded-xl font-sans text-[14px] cursor-pointer whitespace-nowrap text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo ${
        activo ? "border-0 bg-tinta text-white font-bold" : "border-[1.5px] lg:border-0 border-borde bg-white lg:bg-transparent text-tinta font-semibold hover:bg-white"
      }`}
    >
      {icono ? (
        <span className={activo ? "[&>span]:!bg-white/15 [&>span]:!text-white [&>span]:!border-0" : ""}>
          <Icono id={icono} size={28} />
        </span>
      ) : (
        <span className={`w-7 h-7 rounded-[9px] inline-flex items-center justify-center shrink-0 ${activo ? "bg-white/15" : "bg-campo border border-borde"}`} aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M5 7h14M5 12h14M5 17h9" />
          </svg>
        </span>
      )}
      <span className="lg:flex-1">{label}</span>
      <span
        className={`min-w-[24px] h-[22px] px-1.5 rounded-full text-[12.5px] font-extrabold inline-flex items-center justify-center ${
          urgente ? "bg-semaforo-rojo text-white" : activo ? "text-mostaza-vital" : "text-tinta-suave"
        }`}
      >
        {n}
      </span>
    </button>
  );
}

function EmpezaPorAca() {
  return <span className="inline-flex items-center h-[20px] px-2 rounded-full bg-mostaza-vital text-tinta text-[14px] font-extrabold tracking-[0.04em] uppercase shrink-0">Empezá por acá</span>;
}

function FilaFamilia({
  it,
  primero,
  prueba,
  ocupado,
  onAbrir,
  onAccion,
  menu,
}: {
  it: Extract<Item, { kind: "familia" }>;
  primero: boolean;
  prueba: boolean;
  ocupado: boolean;
  onAbrir: () => void;
  onAccion: (paso: Paso) => void;
  menu: ReturnType<ReturnType<typeof useFamiliaAcciones>["menuDe"]>;
}) {
  const { p, paso, otros } = it;
  return (
    <div className={`flex flex-wrap sm:flex-nowrap items-center gap-x-3.5 gap-y-3 px-5 py-3.5 sm:px-6 ${primero ? "bg-[#fffaf0]" : "hover:bg-[#fcfbf6]"}`}>
      <div className="flex flex-1 flex-col gap-2 min-w-0">
        <button type="button" onClick={onAbrir} className="flex items-center gap-3.5 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer font-sans group">
          <Avatar id={p.id} nombre={p.nombre} size={42} />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-serif text-[18px] leading-tight text-tinta group-hover:text-verde-profundo group-hover:underline decoration-1 underline-offset-4">{p.nombre}</span>
              {primero && <EmpezaPorAca />}
              {prueba && <span className="inline-flex items-center h-[20px] px-2 rounded-full bg-campo border border-borde text-[12px] font-bold text-tinta-suave">Prueba</span>}
            </span>
            <span className="block mt-0.5 text-[13.5px] text-tinta-suave leading-snug">{paso.porque}</span>
          </span>
        </button>
        {/* Lo demás que necesita: un pendiente no esconde a otro. */}
        {otros.length > 0 && (
          <span className="flex flex-wrap items-center gap-1.5 pl-[56px]">
            <span className="text-[12.5px] font-semibold text-tinta-suave">También:</span>
            {otros.map((o) => (
              <button
                key={o.tipo}
                type="button"
                onClick={() => onAccion(o)}
                title={o.porque}
                className="min-h-8 px-2.5 rounded-full border border-borde bg-white font-sans text-[12.5px] font-bold text-verde-profundo cursor-pointer hover:border-verde-profundo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
              >
                {o.label}
              </button>
            ))}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 basis-full sm:basis-auto shrink-0 [&>button:first-child]:flex-1 sm:[&>button:first-child]:flex-none">
        <BotonPaso paso={paso} onClick={() => onAccion(paso)} ocupado={ocupado} />
        <RowMenu items={menu} />
      </div>
    </div>
  );
}

// Una fila con una sola acción: pedidos de ayuda, solicitudes de datos y lo del equipo.
function FilaSimple({ avatarId, nombre, detalle, boton, primero, alerta = false, onAbrir }: { avatarId: string; nombre: string; detalle: string; boton: string; primero: boolean; alerta?: boolean; onAbrir: () => void }) {
  return (
    <div className={`flex flex-wrap sm:flex-nowrap items-center gap-x-3.5 gap-y-3 px-5 py-3.5 sm:px-6 ${primero ? "bg-[#fffaf0]" : "hover:bg-[#fcfbf6]"}`}>
      <button type="button" onClick={onAbrir} className="flex flex-1 items-center gap-3.5 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer font-sans group">
        <Avatar id={avatarId} nombre={nombre} size={42} />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-serif text-[18px] leading-tight text-tinta group-hover:underline decoration-1 underline-offset-4">{nombre}</span>
            {primero && <EmpezaPorAca />}
          </span>
          <span className={`block mt-0.5 text-[13.5px] leading-snug ${alerta ? "text-alerta-texto font-semibold" : "text-tinta-suave"}`}>{detalle}</span>
        </span>
      </button>
      <div className="flex items-center gap-1.5 basis-full sm:basis-auto shrink-0">
        <button
          type="button"
          onClick={onAbrir}
          className="flex-1 sm:flex-none inline-flex items-center justify-center h-9 px-3.5 rounded-[10px] border-[1.5px] border-[#c9d8d9] bg-white font-sans text-[13.5px] font-bold text-verde-profundo cursor-pointer hover:border-verde-profundo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
        >
          {boton}
        </button>
        <span className="w-9 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
}

const TIPO_SOLICITUD: Record<SolicitudPendiente["tipo"], string> = { acceso: "Acceso a sus datos", rectificacion: "Corregir sus datos", eliminacion: "Eliminar sus datos", oposicion: "Oposición" };

function fechaCorta(iso: string) {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "short" }).replace(".", "");
}

// Buscar una familia y abrir su ficha sin pasar por Usuarios. Los resultados
// van debajo del campo, en el flujo (la caja recorta lo que sobresale).
function BuscarFamilia({ patients }: { patients: PatientRow[] }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const hallados = q.trim().length < 2 ? [] : patients.filter((p) => norm(p.nombre).includes(norm(q.trim()))).slice(0, 6);
  return (
    <div>
      <label htmlFor="buscar-familia" className="sr-only">
        Buscar una familia
      </label>
      <input
        id="buscar-familia"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && hallados[0]) navigate(patientPath(hallados[0].id));
          if (e.key === "Escape") setQ("");
        }}
        placeholder="Buscar una familia"
        autoComplete="off"
        className="h-9 w-[min(15rem,70vw)] rounded-full border-[1.5px] border-borde-campo bg-white/90 px-3.5 font-sans text-[14px] text-tinta placeholder:text-tinta-tenue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
      />
      <p className="sr-only" aria-live="polite">
        {q.trim().length >= 2 ? (hallados.length ? `${hallados.length} resultados` : "Ninguna familia con ese nombre") : ""}
      </p>
      {q.trim().length >= 2 && (
        <ul className="mt-1.5 w-[min(18rem,80vw)] list-none m-0 p-1.5 rounded-2xl border border-borde bg-white shadow-elevada">
          {hallados.length === 0 ? (
            <li className="px-3 py-2 text-[14px] text-tinta-suave">Ninguna familia con ese nombre.</li>
          ) : (
            hallados.map((p) => (
              <li key={p.id}>
                <Link to={patientPath(p.id)} className="flex items-center gap-2.5 min-h-11 px-2.5 rounded-xl text-[15px] font-semibold text-tinta no-underline hover:bg-campo focus-visible:outline-2 focus-visible:outline-verde-profundo">
                  <Avatar id={p.id} nombre={p.nombre} size={28} />
                  {p.nombre}
                </Link>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

// Antes de que una familia se pierda: lo que pasó en la semana.
function ComoVaLaSemana({ senales }: { senales: SenalFamilia[] }) {
  const filas = senales.map((s) => ({ s, textos: senalesDeLaSemana(s) })).filter((x) => x.textos.length > 0);
  if (!filas.length) return null;
  // Primero quien lleva más días sin registrar.
  filas.sort((a, b) => (b.s.dias_sin_registrar ?? 0) - (a.s.dias_sin_registrar ?? 0) || b.s.no_seguidos - a.s.no_seguidos);
  return (
    <Caja
      id="semana-familias"
      nivel={2}
      eyebrow="Esta semana"
      titulo="Cómo va la semana"
      descripcion="Señales para escribirle a una familia antes de que deje las actividades. No son pendientes: miralas cuando puedas."
    >
      <CajaCuerpo>
        <ul className="m-0 p-0 list-none rounded-[20px] border border-borde bg-white divide-y divide-borde-suave overflow-hidden">
          {filas.map(({ s, textos }) => (
            <li key={s.patient_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
              <Link to={patientPath(s.patient_id, "semana")} className="flex items-center gap-3 min-h-11 min-w-0 text-tinta no-underline group">
                <Avatar id={s.patient_id} nombre={s.nombre} size={34} />
                <span className="min-w-0">
                  <span className="block font-serif text-[17px] leading-tight group-hover:text-verde-profundo group-hover:underline underline-offset-4">{s.nombre}</span>
                  {s.ultimo_comentario && <span className="block mt-0.5 text-[13.5px] text-tinta-suave leading-snug line-clamp-2">«{s.ultimo_comentario}»</span>}
                </span>
              </Link>
              <span className="flex flex-wrap gap-1.5">
                {textos.map((t) => (
                  <span key={t} className="inline-flex items-center min-h-7 px-2.5 rounded-full bg-campo border border-borde-suave text-[13px] font-semibold text-tinta">
                    {t}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </CajaCuerpo>
    </Caja>
  );
}

function FilaAsistente({ it, primero, onAbrir }: { it: Extract<Item, { kind: "asistente" }>; primero: boolean; onAbrir: () => void }) {
  const { r, urgente } = it;
  return (
    <div className={`flex flex-wrap sm:flex-nowrap items-center gap-x-3.5 gap-y-3 px-5 py-3.5 sm:px-6 ${urgente ? "bg-alerta" : primero ? "bg-[#fffaf0]" : "hover:bg-[#fcfbf6]"}`}>
      <button type="button" onClick={onAbrir} className="flex flex-1 items-center gap-3.5 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer font-sans group">
        <Avatar id={r.patient_id} nombre={r.patient_nombre} size={42} />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-serif text-[18px] leading-tight text-tinta group-hover:underline decoration-1 underline-offset-4">{r.patient_nombre}</span>
            {primero && !urgente && <EmpezaPorAca />}
            {urgente && <span className="inline-flex items-center h-[20px] px-2 rounded-full bg-semaforo-rojo text-white text-[14px] font-extrabold tracking-[0.04em] uppercase">Urgente</span>}
          </span>
          <span className={`block mt-0.5 text-[13.5px] leading-snug ${urgente ? "text-alerta-texto" : "text-tinta-suave"}`}>
            {r.motivos.map((m) => motivoLabel[m] ?? m).join(" · ")} · {haceCuanto(r.ultimo_at)}
          </span>
        </span>
      </button>
      <div className="flex items-center gap-1.5 basis-full sm:basis-auto shrink-0">
      <button
        type="button"
        onClick={onAbrir}
        className={`flex-1 sm:flex-none inline-flex items-center justify-center h-9 px-3.5 rounded-[10px] font-sans text-[13.5px] font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo ${
          urgente ? "border-0 bg-semaforo-rojo-texto text-white hover:bg-tinta" : "border-[1.5px] border-[#c9d8d9] bg-white text-verde-profundo hover:border-verde-profundo"
        }`}
      >
        Leer conversación
      </button>
      <span className="w-9 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
}

function Chequecito() {
  return (
    <span className="w-7 h-7 rounded-full bg-semaforo-verde text-white inline-flex items-center justify-center shrink-0" aria-hidden="true">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.2 4.2L19 7" />
      </svg>
    </span>
  );
}

function TodoAlDia({ alDia }: { alDia: number }) {
  return (
    <div className="px-6 py-14 sm:py-16 text-center">
      <span className="mx-auto mb-4 w-16 h-16 rounded-full bg-verde-tenue text-semaforo-verde inline-flex items-center justify-center" aria-hidden="true">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.2 4.2L19 7" />
        </svg>
      </span>
      <p className="m-0 font-serif text-[26px] text-tinta">Todo al día</p>
      <p className="m-0 mt-1.5 text-[15px] text-tinta-suave">
        {alDia > 0 ? `${alDia === 1 ? "La familia está" : `Las ${alDia} familias están`} al día. Cuando alguna necesite algo, aparece acá.` : "Cuando una familia necesite algo, aparece acá."}
      </p>
      <Link to="/app/profesional/usuarios?vista=todas" className="inline-block mt-5 text-[14px] font-bold text-verde-profundo">
        Ver todas las familias →
      </Link>
    </div>
  );
}

function Esqueleto() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[264px_minmax(0,1fr)]" aria-busy="true" aria-label="Cargando pendientes">
      <div className="hidden lg:grid content-start gap-2 p-4 bg-[#faf7ee] border-r border-borde-suave">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[46px] rounded-xl bg-white motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="p-6 sm:p-7 grid gap-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3.5">
            <div className="w-[42px] h-[42px] rounded-full bg-campo motion-safe:animate-pulse" />
            <div className="flex-1 grid gap-2">
              <div className="h-4 w-1/3 rounded bg-campo motion-safe:animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-campo motion-safe:animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Solo el administrador: el programa en conjunto, sin las cuentas de prueba
// (se pueden sumar para mirar). Los 4 semáforos siempre independientes,
// nunca combinados (business/general_rules.md §5/§15.7).
function MetricasGenerales({ patients, prueba }: { patients: PatientRow[]; prueba: Set<string> }) {
  const [conPrueba, setConPrueba] = useState(false);
  const { data: m, isError } = useMetricasPrograma(conPrueba);
  const delPrograma = conPrueba ? patients : patients.filter((p) => !prueba.has(p.id));

  const ejes = (["cognitivo", "fisico", "funcional", "nutricional"] as const).map((eje) => {
    const counts = { verde: 0, amarillo: 0, rojo: 0 } as Record<Semaforo, number>;
    for (const p of delPrograma) {
      const v = p[eje];
      if (v === "verde" || v === "amarillo" || v === "rojo") counts[v]++;
    }
    return { eje, counts };
  });
  const ejeLabel: Record<string, string> = { cognitivo: "Cognitivo", fisico: "Físico", funcional: "Funcional", nutricional: "Nutricional" };
  const tarjeta = "bg-campo border border-borde-suave rounded-[20px] px-6 py-5";

  return (
    <Caja
      id="metricas"
      nivel={2}
      eyebrow={<BadgeRol texto="Solo administrador" />}
      titulo="Métricas generales"
      descripcion={
        m
          ? conPrueba
            ? `El programa en conjunto, incluidas ${m.de_prueba === 1 ? "la cuenta" : `las ${m.de_prueba} cuentas`} de prueba.`
            : m.de_prueba > 0
              ? `El programa en conjunto, sin ${m.de_prueba === 1 ? "la cuenta" : `las ${m.de_prueba} cuentas`} de prueba. El resto del equipo no ve esta sección.`
              : "El programa en conjunto. Marcá las cuentas de prueba desde el menú ⋯ de cada familia para dejarlas afuera. El resto del equipo no ve esta sección."
          : "El programa en conjunto. El resto del equipo no ve esta sección."
      }
      acciones={
        <label className="inline-flex items-center gap-2 min-h-11 cursor-pointer text-[14px] font-semibold text-tinta">
          <input type="checkbox" checked={conPrueba} onChange={(e) => setConPrueba(e.target.checked)} className="h-5 w-5 accent-[#3f6a70]" />
          Incluir cuentas de prueba
        </label>
      }
    >
      <CajaCuerpo>
        {isError && <p className="m-0 mb-4 text-[14px] text-alerta-texto">No se pudieron cargar las métricas. Probá recargar.</p>}
        <div className="grid gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className={tarjeta}>
              <div className="font-serif text-[40px] leading-none text-verde-profundo">{m ? m.pacientes : "…"}</div>
              <p className="m-0 mt-2 text-[14px] text-tinta-suave">{m && m.pacientes === 1 ? "familia en el programa" : "familias en el programa"}</p>
            </div>
            <div className={tarjeta}>
              <div className="font-serif text-[40px] leading-none text-verde-profundo">{m ? colones(m.ingresos.mes) : "…"}</div>
              <p className="m-0 mt-2 text-[14px] text-tinta-suave">
                ingresos de este mes{m ? ` · ${m.ingresos.pagos_mes === 1 ? "1 pago" : `${m.ingresos.pagos_mes} pagos`} · el mes pasado ${colones(m.ingresos.mes_anterior)}` : ""}
              </p>
            </div>
            <div className={tarjeta}>
              <div className={`font-serif text-[40px] leading-none ${m && m.embudo.perdidas > 0 ? "text-alerta-texto" : "text-verde-profundo"}`}>{m ? m.embudo.perdidas : "…"}</div>
              <p className="m-0 mt-2 text-[14px] text-tinta-suave">{m && m.embudo.perdidas === 1 ? "familia perdida" : "familias perdidas"} · aprobadas y sin actividad hace más de 30 días</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={tarjeta}>
              <p className="m-0 mb-3 text-[14px] font-bold text-tinta">Adherencia de las últimas 4 semanas</p>
              {m && <Adherencia semanas={m.semanas} />}
            </div>
            <div className={tarjeta}>
              <p className="m-0 mb-3 text-[14px] font-bold text-tinta">Recorrido de las familias</p>
              {m && <Recorrido e={m.embudo} />}
            </div>
          </div>

          <div className={tarjeta}>
            <p className="m-0 mb-3 text-[14px] text-tinta-suave">Evaluación por eje · 4 ejes independientes</p>
            <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-2.5">
              {ejes.map(({ eje, counts }) => {
                const n = counts.verde + counts.amarillo + counts.rojo;
                return (
                  <div key={eje} className="grid gap-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-bold text-tinta">{ejeLabel[eje]}</span>
                      <span className="flex gap-2.5">
                        {(["verde", "amarillo", "rojo"] as Semaforo[]).map((s) => (
                          <span key={s} className="inline-flex items-center gap-1 font-bold text-tinta-suave">
                            <span className={`w-2 h-2 rounded-full ${semaforoData[s].dot}`} />
                            <span className="sr-only">{s}:</span>
                            {counts[s]}
                          </span>
                        ))}
                      </span>
                    </div>
                    <div className="flex h-2 rounded-full overflow-hidden bg-white border border-borde-suave" aria-hidden="true">
                      {n > 0 &&
                        (["verde", "amarillo", "rojo"] as Semaforo[]).map((s) => (
                          <span key={s} className={semaforoData[s].dot} style={{ width: `${(counts[s] / n) * 100}%` }} />
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CajaCuerpo>
    </Caja>
  );
}

const colones = (n: number) => `₡${n.toLocaleString("es-CR")}`;

// Una barra por semana, con el porcentaje escrito (no solo el largo).
function Adherencia({ semanas }: { semanas: MetricasPrograma["semanas"] }) {
  return (
    <ul className="m-0 p-0 list-none grid gap-2.5">
      {semanas.map((s, i) => {
        const pct = s.total > 0 ? Math.round((s.hechas / s.total) * 100) : null;
        const actual = i === semanas.length - 1;
        return (
          <li key={s.desde} className="grid gap-1">
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="font-semibold text-tinta">
                Semana del {fechaCorta(s.desde)}
                {actual ? " (en curso)" : ""}
              </span>
              <span className="text-tinta-suave tabular-nums">{pct === null ? "Sin actividades" : `${pct} % · ${s.hechas} de ${s.total} · ${s.familias === 1 ? "1 familia" : `${s.familias} familias`}`}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden bg-white border border-borde-suave" aria-hidden="true">
              {pct !== null && <div className="h-full rounded-full bg-verde-profundo" style={{ width: `${pct}%` }} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Recorrido({ e }: { e: MetricasPrograma["embudo"] }) {
  const pasos: [string, number][] = [
    ["Completaron el cuestionario", e.cuestionario],
    ["Aprobadas", e.aprobadas],
    ["Empezaron la semana gratis", e.semana_gratis],
    ["Pagaron", e.pagadas],
    ["Activas en los últimos 30 días", e.activas_30d],
  ];
  const max = Math.max(1, e.cuestionario);
  return (
    <>
      <ol className="m-0 p-0 list-none grid gap-2.5">
        {pasos.map(([t, n]) => (
          <li key={t} className="grid gap-1">
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="font-semibold text-tinta">{t}</span>
              <span className="text-tinta-suave tabular-nums">{n}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden bg-white border border-borde-suave" aria-hidden="true">
              <div className="h-full rounded-full bg-verde-serenidad" style={{ width: `${(n / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ol>
      {e.rechazadas > 0 && <p className="m-0 mt-3 text-[13px] text-tinta-suave">{e.rechazadas === 1 ? "1 solicitud rechazada." : `${e.rechazadas} solicitudes rechazadas.`}</p>}
    </>
  );
}
