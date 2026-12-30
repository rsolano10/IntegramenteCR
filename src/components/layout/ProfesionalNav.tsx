import { Link, useLocation } from "react-router-dom";
import { usePendientesClinicos } from "../../lib/valoracionesClinicas";
import { useMemo } from "react";
import { usePatients } from "../../lib/patients";
import { useCuentaPorPaciente } from "../../lib/usePanelCuentas";
import { pasosDe } from "../../lib/siguientePaso";
import { claveFamilia, sinPospuestos } from "../../lib/pospuestos";
import { usePospuestos } from "../../lib/panelEstado";
import { abrirBuscador } from "./BuscadorClinica";
import { useTareasEquipo } from "../../lib/tareasEquipo";
import { tareasParaCoordinar, usePanelSenales, useSolicitudesPendientes } from "../../lib/panelClinica";
import { usePendientesAsistente } from "../../lib/asistenteRevision";
import { chequeosPorAtender, useChequeosClinica } from "../../lib/useChequeoCuidador";
import { useEsAdmin } from "../../lib/useEsAdmin";

// Cuántas familias necesitan algo (el mismo «siguiente paso» del Panel y
// Usuarios): se muestra junto a esos dos ítems del menú.
// El mismo número que el Panel: familias con algo pendiente, pedidos de
// ayuda, solicitudes de datos, lo del equipo y el asistente.
function usePendientes(esAdmin: boolean): number {
  const { data: patients } = usePatients();
  const { porPaciente } = useCuentaPorPaciente();
  const { data: senales } = usePanelSenales();
  const { data: solicitudes } = useSolicitudesPendientes(esAdmin);
  const { data: tareas } = useTareasEquipo();
  const { data: asistente } = usePendientesAsistente();
  const { data: chequeos } = useChequeosClinica();
  const { data: clinicos } = usePendientesClinicos();
  const { ocultos } = usePospuestos();
  return useMemo(
    () =>
      (patients ?? []).filter((p) => sinPospuestos(pasosDe(p, porPaciente.get(p.id)), p.id, ocultos).length > 0).length +
      (senales ?? []).filter((s) => s.pedidos_sin_ver > 0).length +
      (solicitudes?.length ?? 0) +
      tareasParaCoordinar(tareas ?? []).length +
      (asistente?.length ?? 0) +
      chequeosPorAtender(chequeos).length +
      (clinicos ?? []).filter((c) => !ocultos.has(claveFamilia(c.patient_id, "clinica"))).length,
    [patients, porPaciente, senales, solicitudes, tareas, asistente, chequeos, clinicos, ocultos],
  );
}

function Contador({ n, activo }: { n: number; activo: boolean }) {
  if (n <= 0) return null;
  return (
    <span
      aria-label={`${n} pendientes`}
      className={`ml-auto min-w-[22px] h-[22px] px-1.5 rounded-full inline-flex items-center justify-center text-base font-bold ${activo ? "bg-tinta text-white" : "bg-mostaza-vital text-tinta"}`}
    >
      {n}
    </span>
  );
}

interface NavItem {
  label: string;
  // Nombre corto para la barra inferior del celular.
  corto?: string;
  to: string;
  match: (pathname: string) => boolean;
  icon: (active: boolean) => React.ReactNode;
  conPendientes?: boolean;
  // Tareas del equipo abiertas (pendientes o en curso).
  conTareas?: boolean;
}

const iconProps = { width: 20, height: 20, viewBox: "0 0 20 20", fill: "none" as const, "aria-hidden": true };

// Solo para la administración: primero en el menú (es su inicio).
const itemAdministracion: NavItem = {
  label: "Administración",
  corto: "Admin",
  to: "/app/profesional/admin",
  match: (p) => p.startsWith("/app/profesional/admin"),
  icon: (active) => (
    <svg {...iconProps}>
      <path d="M3 16.5h14M5 13.5V9M9 13.5V6M13 13.5v-4.5M17 13.5V4" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} strokeLinecap="round" />
    </svg>
  ),
};

const items: NavItem[] = [
  {
    label: "Panel",
    conPendientes: true,
    to: "/app/profesional/panel",
    match: (p) => p === "/app/profesional/panel",
    icon: (active) => (
      <svg {...iconProps}>
        <rect x="3" y="3" width="6" height="7.5" rx="1.4" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
        <rect x="11" y="3" width="6" height="4.5" rx="1.4" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
        <rect x="11" y="9.5" width="6" height="7.5" rx="1.4" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
        <rect x="3" y="12.5" width="6" height="4.5" rx="1.4" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
      </svg>
    ),
  },
  {
    label: "Usuarios",
    // Los pendientes se cuentan una sola vez, en el Panel (eran el mismo número).
    to: "/app/profesional/usuarios",
    match: (p) => p.startsWith("/app/profesional/usuarios"),
    icon: (active) => (
      <svg {...iconProps}>
        <circle cx="7.2" cy="6.8" r="2.6" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
        <path d="M2.5 17c0-2.9 2.1-4.8 4.7-4.8s4.7 1.9 4.7 4.8" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} strokeLinecap="round" />
        <circle cx="14.3" cy="6" r="1.9" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
        <path d="M13 12.7c2.4.2 4 1.8 4 4.3" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} strokeLinecap="round" />
      </svg>
    ),
  },
  {
    label: "Biblioteca",
    to: "/app/profesional/biblioteca",
    match: (p) => p.startsWith("/app/profesional/biblioteca"),
    icon: (active) => (
      <svg {...iconProps}>
        <rect x="2.5" y="3.5" width="15" height="13" rx="2" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
        <path d="M8 7.2v5.6l4.5-2.8-4.5-2.8Z" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: "Tareas del equipo",
    corto: "Tareas",
    conTareas: true,
    to: "/app/profesional/tareas",
    match: (p) => p.startsWith("/app/profesional/tareas"),
    icon: (active) => (
      <svg {...iconProps}>
        <rect x="3.5" y="3" width="13" height="14.5" rx="2" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
        <path d="M6.5 7.5l1.3 1.3 2.4-2.6M6.5 12.5l1.3 1.3 2.4-2.6M12 7.5h2M12 12.5h2" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: "Plantillas",
    to: "/app/profesional/plantillas",
    match: (p) => p.startsWith("/app/profesional/plantillas"),
    icon: (active) => (
      <svg {...iconProps}>
        <rect x="3" y="4" width="14" height="13" rx="2" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} />
        <path d="M3 8h14M7 2.5v3M13 2.5v3M6.5 11h3M6.5 14h6" stroke="currentColor" strokeWidth={active ? 1.9 : 1.5} strokeLinecap="round" />
      </svg>
    ),
  },
];

export function ProfesionalNav() {
  const { pathname } = useLocation();
  const esAdmin = useEsAdmin();
  const pendientes = usePendientes(esAdmin);
  const { data: tareas } = useTareasEquipo();
  const tareasAbiertas = (tareas ?? []).filter((t) => t.estado === "pendiente" || t.estado === "en_curso").length;
  const cuenta = (item: NavItem) => (item.conPendientes ? pendientes : item.conTareas ? tareasAbiertas : 0);
  const menu = esAdmin ? [itemAdministracion, ...items] : items;

  return (
    <>
      {/* Desktop / large tablet: fixed left rail */}
      <nav className="hidden lg:flex flex-col gap-1 w-[220px] shrink-0 px-3 py-6 border-r border-borde bg-white">
        <button type="button" onClick={abrirBuscador} className="mb-3 flex min-h-11 items-center gap-2.5 rounded-full border-[1.5px] border-borde-control bg-white px-3.5 font-sans text-[15px] text-tinta-suave cursor-pointer hover:border-verde-profundo">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="9" cy="9" r="5.5" />
            <path d="m17 17-4-4" />
          </svg>
          Buscar
          <kbd aria-hidden="true" className="ml-auto font-sans text-[12.5px] text-tinta-tenue">⌘K</kbd>
        </button>
        {menu.map((item) => {
          const active = item.match(pathname);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex items-center gap-3 px-3.5 py-3 rounded-xl font-sans text-base font-semibold ${
                active ? "bg-campo text-tinta" : "text-tinta-tenue hover:bg-campo/60 hover:text-tinta"
              }`}
            >
              {item.icon(active)}
              {item.label}
              {(item.conPendientes || item.conTareas) && <Contador n={cuenta(item)} activo={active} />}
            </Link>
          );
        })}
      </nav>

      {/* Celular y tableta: barra inferior fija con todas las secciones a la
          vista (antes era una fila que se cortaba en «Bibl…»). */}
      <nav
        data-menu-inferior
        aria-label="Secciones"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-borde grid"
        style={{ gridTemplateColumns: `repeat(${menu.length}, minmax(0, 1fr))`, paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {menu.map((item) => {
          const active = item.match(pathname);
          const n = cuenta(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-16 px-0.5 no-underline ${active ? "text-verde-profundo" : "text-tinta-suave"}`}
            >
              <span className={`relative inline-flex items-center justify-center w-12 h-8 rounded-full transition-colors ${active ? "bg-verde-serenidad/20" : ""}`}>
                {item.icon(active)}
                {n > 0 && (
                  <span aria-hidden="true" className="absolute -top-1 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center text-[12px] font-bold bg-mostaza-vital text-tinta">
                    {n}
                  </span>
                )}
              </span>
              <span className={`text-[13px] leading-none truncate max-w-full ${active ? "font-bold" : "font-semibold"}`}>
                {item.corto ?? item.label}
                {/* El nombre accesible empieza con el texto visible (WCAG 2.5.3). */}
                {item.corto && <span className="sr-only">{item.label.slice(item.corto.length)}</span>}
                {n > 0 && <span className="sr-only">, {n} {n === 1 ? "pendiente" : "pendientes"}</span>}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
