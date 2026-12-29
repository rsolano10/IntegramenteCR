import { useInicioCuenta } from "../../lib/cuenta";
import { useMyPatient } from "../../lib/useMyPatient";
import { ErrorDeCarga } from "../../components/ui/ErrorDeCarga";
import { useResumen } from "../../lib/resumen";
import { ResumenSeguimiento } from "../../components/resumen/ResumenSeguimiento";
import { CompartirResumen } from "../../components/resumen/CompartirResumen";
import { Cargando } from "../../components/ui/Cargando";
import { BotonVolver } from "../../components/ui/BotonVolver";

// «Resumen para el médico»: lo que hicieron en casa, listo para llevar a la
// consulta (impreso) o mandar por enlace.
export function ResumenMedico() {
  const inicio = useInicioCuenta();
  const { data: myPatient, isPending: cargandoPaciente } = useMyPatient();
  const { data, isPending, error, refetch } = useResumen(myPatient?.id ?? null, !!myPatient);
  const isLoading = cargandoPaciente || (!!myPatient && isPending && !error);
  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 grid gap-5">
      <div className="print:hidden">
        <BotonVolver respaldo={inicio} className="mb-1" />
        <h1 className="m-0 font-serif font-normal text-[30px] text-tinta">Resumen para el médico</h1>
        <p className="m-0 mt-1 text-base leading-relaxed text-tinta-suave">
          Lo que hicieron en casa estas semanas, en una página. Así el médico entiende rápido cómo va{myPatient?.nombre ? ` ${myPatient.nombre.split(" ")[0]}` : ""}.
        </p>
      </div>
      {isLoading ? (
        <Cargando />
      ) : error || !data ? (
        <ErrorDeCarga onReintentar={() => void refetch()} />
      ) : (
        <>
          <CompartirResumen patientId={myPatient?.id} nombre={myPatient?.nombre?.split(" ")[0]} />
          <ResumenSeguimiento datos={data} para="familia" />
        </>
      )}
    </div>
  );
}
