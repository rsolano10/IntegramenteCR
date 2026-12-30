import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { patientPath, usePatients } from "../../lib/patients";
import { buscar, type Hallazgo } from "../../lib/buscarClinica";
import { useEsAdmin } from "../../lib/useEsAdmin";
import { Modal } from "../ui/Modal";

// Buscador de toda la clínica: Ctrl/Cmd + K o el botón de la lupa.
const EVENTO = "buscador-clinica";
export const abrirBuscador = () => window.dispatchEvent(new Event(EVENTO));

const SECCIONES: [string, string][] = [
  ["Panel", "/app/profesional/panel"],
  ["Usuarios", "/app/profesional/usuarios"],
  ["Equipo", "/app/profesional/usuarios?tab=equipo"],
  ["Biblioteca", "/app/profesional/biblioteca"],
  ["Recursos por aprobar", "/app/profesional/biblioteca?ver=aprobar"],
  ["Plantillas", "/app/profesional/plantillas"],
  ["Tareas del equipo", "/app/profesional/tareas"],
];

export function BuscadorClinica() {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const abrir = () => setAbierto(true);
    const tecla = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAbierto(true);
      }
    };
    window.addEventListener(EVENTO, abrir);
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener(EVENTO, abrir);
      window.removeEventListener("keydown", tecla);
    };
  }, []);
  return abierto ? <Ventana onClose={() => setAbierto(false)} /> : null;
}

function Ventana({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const esAdmin = useEsAdmin();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const { data: patients } = usePatients();
  const { data: otros } = useQuery({
    queryKey: ["buscador-clinica"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const [r, p] = await Promise.all([
        supabase.from("media_resources").select("id, codigo, titulo").eq("activo", true).order("codigo"),
        supabase.from("plantillas_semana").select("id, nombre").eq("archivada", false).order("nombre"),
      ]);
      const error = r.error ?? p.error;
      if (error) throw error;
      return { recursos: r.data ?? [], plantillas: p.data ?? [] };
    },
  });
  const todo = useMemo<Hallazgo[]>(
    () => [
      ...(patients ?? []).map((p) => ({ tipo: "Familia" as const, id: p.id, titulo: p.nombre, detalle: p.links.map((l) => l.nombre).join(", "), url: patientPath(p.id) })),
      ...[...SECCIONES, ...(esAdmin ? [["Administración", "/app/profesional/admin"] as [string, string]] : [])].map(([titulo, url]) => ({ tipo: "Sección" as const, id: url, titulo, url })),
      ...(otros?.plantillas ?? []).map((p) => ({ tipo: "Plantilla" as const, id: p.id as string, titulo: p.nombre as string, url: `/app/profesional/plantillas?editar=${p.id}` })),
      ...(otros?.recursos ?? []).map((r) => ({ tipo: "Recurso" as const, id: r.id as string, titulo: r.titulo as string, detalle: (r.codigo as string | null) ?? "", url: `/app/profesional/biblioteca?recurso=${r.id}` })),
    ],
    [patients, otros, esAdmin],
  );
  const hallados = buscar(todo, q);
  const activo = Math.min(i, hallados.length - 1);
  const ir = (h: Hallazgo | undefined) => {
    if (!h) return;
    onClose();
    navigate(h.url);
  };
  return (
    <Modal onClose={onClose}>
      <h2 className="sr-only">Buscar</h2>
      <input
        autoFocus
        type="text"
        role="combobox"
        aria-label="Buscar familia, recurso o plantilla"
        aria-expanded={hallados.length > 0}
        aria-controls="buscador-resultados"
        aria-activedescendant={hallados[activo] ? `hallado-${activo}` : undefined}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setI(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setI(Math.max(0, Math.min(hallados.length - 1, activo + (e.key === "ArrowDown" ? 1 : -1))));
          }
          if (e.key === "Enter") ir(hallados[activo]);
        }}
        placeholder="Familia, recurso o plantilla"
        autoComplete="off"
        className="min-h-12 w-[calc(100%-3rem)] rounded-full border-[1.5px] border-borde-control bg-white px-4 font-sans text-[16px] text-tinta"
      />
      <p className="sr-only" aria-live="polite">
        {q.trim().length >= 2 ? `${hallados.length} resultados` : ""}
      </p>
      {q.trim().length >= 2 && !hallados.length && <p className="m-0 mt-4 text-[15px] text-tinta-suave">Sin resultados.</p>}
      <ul id="buscador-resultados" role="listbox" aria-label="Resultados" className="m-0 mt-3 grid list-none gap-0.5 p-0">
        {hallados.map((h, k) => (
          <li
            key={`${h.tipo}-${h.id}`}
            id={`hallado-${k}`}
            role="option"
            aria-selected={k === activo}
            onClick={() => ir(h)}
            onMouseMove={() => setI(k)}
            className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 ${k === activo ? "bg-campo" : ""}`}
          >
            <span className="min-w-0">
              <span className="block truncate text-[15.5px] font-semibold text-tinta">{h.titulo}</span>
              {h.detalle && <span className="block truncate text-[13px] text-tinta-suave">{h.detalle}</span>}
            </span>
            <span className="shrink-0 text-[13px] text-tinta-tenue">{h.tipo}</span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
