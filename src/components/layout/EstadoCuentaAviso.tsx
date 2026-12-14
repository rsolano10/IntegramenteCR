import type { MyPatient } from "../../lib/useMyPatient";
import { waEquipo } from "../../lib/whatsapp";
import { BotonWhatsApp } from "../ui/BotonWhatsApp";

// Cuenta rechazada: la única situación de la cuenta que ocupa la pantalla.
// Los demás avisos de la cuenta (semana gratis, revisión, fin de la prueba)
// viven en la campana del encabezado (CampanaAvisos, lib/avisosCuenta).

export function CuentaRechazada({ patient }: { patient: MyPatient }) {
  return (
    <div className="max-w-[560px] mx-auto pt-4 pb-16">
      <h1 className="font-serif font-normal text-[26px] sm:text-[30px] leading-tight m-0 mb-3">Revisamos la solicitud de {patient.nombre}</h1>
      <p className="m-0 mb-5 text-[16px] leading-relaxed text-tinta-suave">
        Gracias por confiar en IntegraMente. Por ahora no podemos habilitar esta cuenta. El equipo te dejó este mensaje:
      </p>
      {patient.rechazo_motivo && (
        <div className="bg-white border border-borde border-l-4 border-l-verde-serenidad rounded-3xl p-5 mb-6">
          <p className="m-0 text-[16px] leading-relaxed text-tinta whitespace-pre-wrap">{patient.rechazo_motivo}</p>
        </div>
      )}
      <div className="bg-campo border border-borde-suave rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <p className="m-0 flex-1 text-base leading-relaxed text-tinta-suave">¿Querés conversarlo? Con gusto vemos otras alternativas.</p>
        <BotonWhatsApp href={waEquipo("Quisiera conversar sobre la revisión de mi solicitud.", patient.nombre)} />
      </div>
    </div>
  );
}
