import type { ReactNode } from "react";
import { contenidoDeRecurso } from "../../../lib/contenidoRecurso";
import { moduloLabel, nivelCognitivoLabel, nivelMotorLabel, tipoLabel, type MediaResource } from "../../../lib/mediaResources";
import { ResourceDetailView } from "../../ui/ResourceDetailView";

// Todo lo que hace falta para decidir sobre un recurso: para quién es, qué
// cuidados pide y la ficha con su video, tal como la ve la familia.
const EXCLUSION: Record<string, string> = {
  disfagia: "Disfagia",
  disfagia_sin_textura: "Disfagia sin textura indicada",
  desnutricion: "Desnutrición",
  diabetes: "Diabetes",
  renal: "Enfermedad renal",
  celiaquia: "Celiaquía",
};
const legible = (x: string) => EXCLUSION[x] ?? x.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function Cuidados({ r }: { r: MediaResource }) {
  const filas: [string, ReactNode][] = [
    ["Etapas", r.niveles_cognitivos?.length ? r.niveles_cognitivos.map((n) => nivelCognitivoLabel[n]).join(", ") : "Todas"],
    ["Movilidad", r.niveles_motores?.length ? r.niveles_motores.map((n) => nivelMotorLabel[n]).join(", ") : "Todas"],
    ["No para", r.exclusiones?.length ? r.exclusiones.map(legible).join(", ") : <Falta key="x">Sin contraindicaciones anotadas</Falta>],
    ["Alérgenos", r.alergenos?.length ? r.alergenos.map(legible).join(", ") : r.modulo === "nutricion" ? <Falta key="a">Sin anotar</Falta> : null],
    ["Supervisión", r.requiere_supervision ? legible(r.requiere_supervision) : null],
    ["Plan individual", r.requiere_plan_individual ? "Sí" : null],
    ["Precaución", r.precaucion ?? r.ten_en_cuenta],
  ];
  return (
    <dl className="m-0 grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-2xl bg-campo px-4 py-3 text-[14px] leading-snug">
      {filas
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-semibold text-tinta">{k}</dt>
            <dd className="m-0 text-tinta-suave">{v}</dd>
          </div>
        ))}
    </dl>
  );
}

const Falta = ({ children }: { children: ReactNode }) => <span className="font-semibold text-aviso-texto">{children}</span>;

export function FichaParaRevisar({ r, children }: { r: MediaResource; children?: ReactNode }) {
  return (
    <div className="grid gap-4 min-w-0">
      <div>
        <h3 className="m-0 font-serif font-normal text-[24px] leading-tight text-tinta">{r.titulo}</h3>
        <p className="m-0 mt-1 text-[13.5px] text-tinta-suave">{[r.codigo, moduloLabel[r.modulo], tipoLabel[r.tipo], r.duracion].filter(Boolean).join(" · ")}</p>
      </div>
      <Cuidados r={r} />
      {children}
      <ResourceDetailView content={contenidoDeRecurso(r, tipoLabel[r.tipo], null)} />
    </div>
  );
}
