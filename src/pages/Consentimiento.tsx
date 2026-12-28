import { useEffect, useState } from "react";
import { detenerVoz, lecturaDisponible, leerEnVoz } from "../lib/voz";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useSession } from "../lib/useSession";
import { Button } from "../components/ui/Button";
import {
  consentimientosDeRol,
  FECHA_LEGAL,
  useMisConsentimientos,
  useRegistrarConsentimientos,
  type DefConsentimiento,
  type RolCuenta,
  type TipoConsentimiento,
} from "../lib/consentimientos";

// Aceptación de la versión vigente de las condiciones y la privacidad, con
// cada consentimiento por separado (Ley 8968: expreso y específico). Los
// obligatorios habilitan el botón; los opcionales arrancan apagados (un
// permiso ya marcado no es consentimiento) salvo que la persona ya los
// hubiera dado antes. RouteGuard manda acá a toda cuenta que no haya
// aceptado VERSION_LEGAL.
export function Consentimiento() {
  const session = useSession();
  const rol = (session.status === "authed" ? session.profile.role : null) as RolCuenta | null;
  const { data: guardados } = useMisConsentimientos(!!rol);
  const registrar = useRegistrarConsentimientos();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [marcas, setMarcas] = useState<Partial<Record<TipoConsentimiento, boolean>>>({});
  const [iniciado, setIniciado] = useState(false);

  const defs = rol ? consentimientosDeRol(rol).filter((d) => !d.enContexto) : [];
  const obligatorios = defs.filter((d) => d.obligatorio);
  const opcionales = defs.filter((d) => !d.obligatorio);

  useEffect(() => {
    if (iniciado || !guardados) return;
    const previos: Partial<Record<TipoConsentimiento, boolean>> = {};
    for (const d of opcionales) previos[d.tipo] = !!guardados.find((g) => g.tipo === d.tipo)?.otorgado;
    setMarcas(previos);
    setIniciado(true);
  }, [guardados, opcionales, iniciado]);

  if (!rol) return null;
  // El participante: letra más grande y cada permiso se puede escuchar.
  const grande = rol === "paciente";
  const listo = obligatorios.every((d) => marcas[d.tipo]);
  const faltan = obligatorios.filter((d) => !marcas[d.tipo]).length;
  const actualizacion = (guardados ?? []).some((g) => g.tipo === "terminos");

  async function aceptar() {
    if (!rol) return;
    const decisiones: Partial<Record<TipoConsentimiento, boolean>> = {};
    for (const d of defs) decisiones[d.tipo] = !!marcas[d.tipo];
    try {
      await registrar.mutateAsync({ rol, decisiones });
    } catch {
      return; // el aviso sale de registrar.isError; las casillas quedan como estaban
    }
    const next = params.get("next");
    navigate(next && next.startsWith("/app/") ? next : "/app/login", { replace: true });
  }

  const alternar = (t: TipoConsentimiento) => setMarcas((m) => ({ ...m, [t]: !m[t] }));

  return (
    <div className="im-in max-w-[680px] mx-auto px-5 py-10 pb-20 sm:px-8">
      <p className="m-0 mb-2 text-[14px] tracking-[0.16em] uppercase font-semibold text-tinta-suave">Vigente desde el {FECHA_LEGAL}</p>
      <h1 className="m-0 mb-3 font-serif font-normal text-[30px] sm:text-[36px] leading-tight">
        {actualizacion ? "Actualizamos nuestras condiciones" : "Antes de empezar"}
      </h1>
      <p className={`m-0 mb-2 leading-relaxed text-tinta-suave ${grande ? "text-[19px]" : "text-[16.5px]"}`}>
        {rol === "profesional"
          ? "Para usar la plataforma con información de salud necesitamos tu aceptación y tu compromiso de confidencialidad."
          : "Cuidamos información sensible. Por eso te pedimos cada autorización por separado, en pocas palabras; el texto completo de cada una está a un toque."}
      </p>
      <p className="m-0 mb-8 text-base leading-relaxed text-tinta-suave">
        Podés leer las{" "}
        <Link to="/legal/condiciones" target="_blank" className="text-verde-profundo font-semibold">
          Condiciones de uso
        </Link>{" "}
        y la{" "}
        <Link to="/legal/privacidad" target="_blank" className="text-verde-profundo font-semibold">
          Política de privacidad
        </Link>{" "}
        completas.
      </p>

      <h2 className="m-0 mb-3 font-serif font-normal text-[22px]">Necesarias para usar el programa</h2>
      <div className="grid gap-3 mb-9">
        {obligatorios.map((d) => (
          <Permiso key={d.tipo} def={d} rol={rol} grande={grande} marcado={!!marcas[d.tipo]} onAlternar={() => alternar(d.tipo)} />
        ))}
      </div>

      {opcionales.length > 0 && (
        <>
          <h2 className="m-0 mb-1.5 font-serif font-normal text-[22px]">Opcionales</h2>
          <p className="m-0 mb-3 text-base leading-relaxed text-tinta-suave">
            El programa funciona igual sin estas. Las podés activar o desactivar cuando quieras en <strong className="text-tinta">Mis datos y permisos</strong>.
          </p>
          <div className="grid gap-3 mb-9">
            {opcionales.map((d) => (
              <Permiso key={d.tipo} def={d} rol={rol} grande={grande} marcado={!!marcas[d.tipo]} onAlternar={() => alternar(d.tipo)} />
            ))}
          </div>
        </>
      )}

      {registrar.isError && (
        <p role="alert" className="m-0 mb-4 text-base text-alerta-texto">
          No pudimos guardar tu respuesta. Revisá la conexión y probá de nuevo.
        </p>
      )}
      {/* El motivo va antes del botón desactivado: se lee antes de tocarlo. */}
      {!listo && (
        <p id="falta-marcar" className={`m-0 mb-3 text-center leading-relaxed text-tinta-suave ${grande ? "text-[18px]" : "text-base"}`}>
          Para seguir, marcá las {faltan === 1 ? "autorización necesaria que falta" : `${faltan} autorizaciones necesarias que faltan`}.
        </p>
      )}
      <Button variant="principal" fullWidth onClick={aceptar} disabled={!listo || registrar.isPending} aria-describedby={!listo ? "falta-marcar" : undefined}>
        {registrar.isPending ? "Guardando…" : "Aceptar y seguir"}
      </Button>
    </div>
  );
}

// Un permiso: el título y una línea en palabras simples; el texto completo
// (lo que se acepta y queda registrado) a un toque. Para el participante,
// más grande y con «Escuchar» (la voz del teléfono, sin enviar el texto).
function Permiso({ def, rol, grande, marcado, onAlternar }: { def: DefConsentimiento; rol: RolCuenta; grande: boolean; marcado: boolean; onAlternar: () => void }) {
  const [completo, setCompleto] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  useEffect(() => () => detenerVoz(), []);
  const escuchar = () => {
    if (leyendo) {
      detenerVoz();
      setLeyendo(false);
      return;
    }
    setLeyendo(true);
    leerEnVoz(`${def.titulo}. ${completo ? def.texto(rol) : def.resumen}`, () => setLeyendo(false), { soloDispositivo: true });
  };
  const chico = grande ? "text-[18px]" : "text-base";
  return (
    <div className={`rounded-2xl border-[1.5px] ${marcado ? "border-verde-serenidad bg-verde-tenue" : "border-borde bg-white"}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={marcado}
        onClick={onAlternar}
        className={`w-full grid gap-3.5 items-start text-left border-0 bg-transparent font-sans text-tinta cursor-pointer ${grande ? "grid-cols-[36px_1fr] p-4.5 pb-2" : "grid-cols-[28px_1fr] p-3.5 pb-1.5"}`}
      >
        <span
          aria-hidden="true"
          className={`rounded-lg flex items-center justify-center text-white border-[1.5px] shrink-0 ${grande ? "w-9 h-9 text-[21px]" : "w-7 h-7 text-[17px]"} ${
            marcado ? "bg-verde-serenidad border-verde-serenidad" : "bg-white border-borde-control"
          }`}
        >
          {marcado ? "✓" : ""}
        </span>
        <span className="leading-snug">
          <strong className={`block mb-1 text-tinta ${grande ? "text-[19px]" : "text-[16px]"}`}>
            {def.titulo}
            {def.obligatorio && (
              <span className={`ml-2 inline-block align-middle rounded-full bg-fila-calida border border-mostaza-vital px-2 py-0.5 font-semibold text-tinta ${grande ? "text-base" : "text-base"}`}>
                Necesaria
              </span>
            )}
          </strong>
          <span className={`text-tinta-suave ${grande ? "text-[18px]" : "text-base"}`}>{def.resumen}</span>
        </span>
      </button>
      {completo && <p className={`m-0 mx-3.5 mb-2 rounded-xl bg-white/70 border border-borde-suave px-3.5 py-3 leading-relaxed text-tinta-suave ${grande ? "text-[18px]" : "text-base"}`}>{def.texto(rol)}</p>}
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 pb-3 ${grande ? "pl-[70px] pr-4" : "pl-[56px] pr-3.5"}`}>
        <button type="button" onClick={() => setCompleto((v) => !v)} aria-expanded={completo} className={`min-h-11 p-0 border-0 bg-transparent font-sans font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer ${chico}`}>
          {completo ? "Ocultar el texto completo" : "Leer el texto completo"}
        </button>
        {grande && lecturaDisponible && (
          <button type="button" onClick={escuchar} className={`min-h-11 inline-flex items-center gap-1.5 p-0 border-0 bg-transparent font-sans font-semibold text-verde-profundo cursor-pointer ${chico}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 10v4h4l5 4V6L8 10H4Z" />
              {!leyendo && <path d="M16.5 8.5a5 5 0 0 1 0 7" />}
              {leyendo && <path d="M16 9v6M19 9v6" />}
            </svg>
            {leyendo ? "Detener" : "Escuchar"}
          </button>
        )}
      </div>
    </div>
  );
}
