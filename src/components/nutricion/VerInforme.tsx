import { useState } from "react";
import { Modal } from "../ui/Modal";
import { useArchivoMedicion } from "../../lib/useNutricionArea";

// El informe tal como salió de la máquina. La foto se abre acá mismo; el PDF,
// en el visor del teléfono.
export function VerInforme({ path, mime, fecha }: { path: string; mime: string | null; fecha: string }) {
  const [abierto, setAbierto] = useState(false);
  const pdf = mime === "application/pdf";
  const { data: url, isError } = useArchivoMedicion(pdf || abierto ? path : null);
  const cls = "inline-flex min-h-11 items-center rounded-full border-[1.5px] border-borde bg-white px-5 font-sans text-base font-semibold text-tinta no-underline cursor-pointer hover:border-verde-serenidad";
  if (pdf)
    return url ? (
      <a href={url} target="_blank" rel="noopener noreferrer" className={cls}>
        Ver el PDF<span className="sr-only"> del {fecha}</span>
      </a>
    ) : (
      <span className="text-base text-tinta-suave">{isError ? "No se pudo abrir" : "Abriendo…"}</span>
    );
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={cls}>
        Ver el informe<span className="sr-only"> del {fecha}</span>
      </button>
      {abierto && (
        <Modal size="xl" onClose={() => setAbierto(false)}>
          <h2 className="m-0 mb-3 font-serif text-seccion font-normal text-tinta">Informe del {fecha}</h2>
          {url ? <img src={url} alt={`Informe de composición corporal del ${fecha}`} className="block w-full rounded-fila" /> : <p className="m-0 text-base text-tinta-suave">{isError ? "No se pudo abrir. Probá de nuevo." : "Abriendo…"}</p>}
          <p className="m-0 mt-3 text-base leading-relaxed text-tinta-suave">Los números de la máquina son una referencia, no un diagnóstico. Cualquier duda, conversala con la nutricionista.</p>
        </Modal>
      )}
    </>
  );
}
