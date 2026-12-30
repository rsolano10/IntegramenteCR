import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchResourceInterno, revisarFuente, type FuenteCientifica, type ResourceInterno } from "../../lib/mediaResources";

const CAMPOS: { key: Exclude<keyof ResourceInterno, "fuentes">; label: string }[] = [
  { key: "objetivo", label: "Objetivo" },
  { key: "objetivo_esperado", label: "Objetivo esperado" },
  { key: "areas_trabajo", label: "Áreas de trabajo / qué estimula" },
  { key: "reglas", label: "Reglas y asignación" },
  { key: "progresion", label: "Progresión" },
  { key: "etiquetas", label: "Etiquetas" },
  { key: "fuente", label: "Fuente" },
  { key: "video_notas", label: "Video" },
  { key: "revision", label: "Revisión" },
  { key: "pendientes", label: "Pendientes" },
];

// Notas internas del recurso (media_resources_interno). Solo la clínica las
// puede leer; la familia nunca recibe estos campos.
export function NotasDelEquipo({ resourceId, datos }: { resourceId: string; datos?: ResourceInterno | null }) {
  // El equipo recibe las notas con su tarea (`datos`) y las lee sin marcar fuentes.
  const soloLeer = datos !== undefined;
  const { data } = useQuery({ queryKey: ["recurso-interno", resourceId], enabled: !soloLeer, queryFn: () => fetchResourceInterno(resourceId) });
  const interno = soloLeer ? datos : data;
  if (!interno) return null;
  const filas = CAMPOS.map(({ key, label }) => {
    const v = interno[key];
    const texto = Array.isArray(v) ? v.join(", ") : v;
    return texto ? { label, texto, url: key === "fuente" ? interno.fuente_url : null } : null;
  }).filter((x): x is { label: string; texto: string; url: string | null } => !!x);
  const fuentes = interno.fuentes ?? [];
  if (filas.length === 0 && fuentes.length === 0) return null;
  return (
    <div className="mt-5 pt-4 border-t border-borde grid gap-3">
      <p className="m-0 text-[12px] tracking-[0.1em] uppercase text-tinta-tenue">Notas del equipo</p>
      {filas.map((f) => (
        <p key={f.label} className="m-0 text-[14px] leading-relaxed text-tinta-suave whitespace-pre-line">
          <strong className="text-tinta">{f.label}:</strong> {f.texto}
          {f.url && (
            <>
              {" "}
              <a href={f.url} target="_blank" rel="noreferrer" className="text-verde-profundo">
                Ver fuente ↗
              </a>
            </>
          )}
        </p>
      ))}
      {fuentes.length > 0 && <Fuentes resourceId={resourceId} fuentes={fuentes} soloLeer={soloLeer} />}
    </div>
  );
}

// Fuentes científicas: el equipo las lee y las marca como revisadas. Una
// fuente directa revisada suma el enlace en «La ciencia detrás».
function Fuentes({ resourceId, fuentes, soloLeer }: { resourceId: string; fuentes: FuenteCientifica[]; soloLeer: boolean }) {
  const qc = useQueryClient();
  const revisar = useMutation({
    mutationFn: (x: { url: string; ok: boolean }) => revisarFuente(resourceId, x.url, x.ok),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recurso-interno", resourceId] });
      qc.invalidateQueries({ queryKey: ["media-resources"] });
    },
  });
  return (
    <div className="grid gap-2">
      <p className="m-0 text-[14px] font-semibold text-tinta">Fuentes científicas{fuentes.some((f) => !f.revisada_en) ? " por revisar" : ""}</p>
      <ul className="m-0 grid list-none gap-2 p-0">
        {fuentes.map((f) => (
          <li key={f.url} className="grid gap-1 rounded-2xl bg-campo px-4 py-3 text-[14px] leading-relaxed text-tinta-suave">
            <a href={f.url} target="_blank" rel="noreferrer" className="font-semibold text-verde-profundo">
              {f.cita} ↗
            </a>
            <span>{f.nota}</span>
            <span className="text-[13px] text-tinta-tenue">
              {f.alcance === "directa" ? "Directa: al revisarla, la familia ve el enlace." : "General: solo para el equipo."}
            </span>
            {!soloLeer && <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 justify-self-start font-semibold text-tinta">
              <input type="checkbox" checked={!!f.revisada_en} disabled={revisar.isPending} onChange={(e) => revisar.mutate({ url: f.url, ok: e.target.checked })} className="h-5 w-5 accent-[#3f6a70]" />
              Revisada
            </label>}
          </li>
        ))}
      </ul>
      {revisar.isError && <p className="m-0 text-[14px] text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
    </div>
  );
}
