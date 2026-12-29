import { Fila, TRAZO, cajaLista } from "../../components/nutricion/Fila";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { rutaNutricion } from "../../lib/areas";
import { useMyPatient } from "../../lib/useMyPatient";
import { waEquipo } from "../../lib/whatsapp";

// «Hablar con el equipo» sin salir de Nutrición: las mismas vías de
// Contactanos, con los colores y el menú del área.
export function EquipoNutricion() {
  const { data: paciente } = useMyPatient();
  return (
    <div className="grid gap-5.5">
      <div>
        <BotonVolver respaldo={rutaNutricion("ayuda", false)} className="mb-1" />
        <h1 className="m-0 font-serif text-titulo font-normal leading-tight text-tinta">Hablar con el equipo</h1>
      </div>
      <ul className={cajaLista}>
        <Fila href={waEquipo(undefined, paciente?.nombre)} titulo="WhatsApp" detalle="Lun a sáb, 8 a.m. a 5 p.m." icono={TRAZO.chat} />
        <Fila href="tel:+50683435772" titulo="Llamar" detalle="+506 8343 5772" icono={TRAZO.telefono} />
        <Fila href="mailto:programas.integramente@gmail.com" titulo="Correo" detalle="Para enviar documentos" icono={TRAZO.correo} />
      </ul>
      <a href="tel:911" className="flex min-h-18 items-center gap-4 rounded-caja bg-alerta px-4.5 py-3 text-lectura font-semibold text-alerta-texto no-underline ring-1 ring-alerta-texto/30">
        <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-alerta-texto text-white">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{TRAZO.telefono}</svg>
        </span>
        Urgencias: 9-1-1
      </a>
    </div>
  );
}
