import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { normalizeCrPhone } from "../../lib/phone";
import { PhoneIcon } from "../ui/Icons";
import { useMarcarPedidoVisto, usePedidosAyuda } from "../../lib/usePedidosAyuda";
import { cuandoFue } from "../../lib/cuandoFue";

// Arriba de Hoy, para el familiar: el participante tocó «Necesito ayuda».
// Queda hasta que el familiar toca «Ya lo vi».
export function AvisoPedidoAyuda({ patientId, nombre }: { patientId: string | undefined; nombre: string }) {
  const { data } = usePedidosAyuda(patientId, true);
  const marcar = useMarcarPedidoVisto();
  const [marcando, setMarcando] = useState<string | null>(null);
  const hay = !!data?.length;
  const { data: telefono } = useQuery({
    queryKey: ["telefono-participante", patientId],
    enabled: !!patientId && hay,
    queryFn: async () => {
      const { data: t, error } = await supabase.rpc("telefono_participante", { p_patient_id: patientId! });
      if (error) throw error;
      return t as string | null;
    },
  });
  if (!data || data.length === 0) return null;
  const ultimo = data[0];

  return (
    <section role="alert" className="rounded-[22px] border-[1.5px] border-mostaza-vital bg-aviso px-5 py-4">
      <p className="m-0 text-[18px] font-bold text-tinta">
        {nombre} pidió ayuda {cuandoFue(ultimo.created_at)}
      </p>
      <p className="m-0 mt-1 text-[15.5px] leading-relaxed text-tinta-suave">
        {ultimo.nota ? `Contó: «${ultimo.nota.replace(/[.\s]+$/, "")}». ` : ""}
        {data.length > 1 ? `Lo pidió ${data.length} veces. ` : ""}
        Acercate o llamale para ver qué necesita.
      </p>
      <div className="mt-3 flex flex-wrap gap-2.5">
      {telefono && (
        <a href={`tel:${normalizeCrPhone(telefono) ?? telefono}`} className="inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded-full bg-verde-profundo text-white font-semibold text-[16px] no-underline">
          <PhoneIcon className="w-5 h-5" /> Llamar a {nombre.split(" ")[0]}
        </a>
      )}
      <button
        type="button"
        disabled={marcando !== null}
        onClick={async () => {
          setMarcando(ultimo.id);
          await Promise.all(data.map((p) => marcar(p.id)));
          setMarcando(null);
        }}
        className={`inline-flex items-center justify-center min-h-12 px-6 rounded-full font-semibold text-[16px] cursor-pointer disabled:opacity-60 ${telefono ? "border-[1.5px] border-borde bg-white text-tinta" : "border-0 bg-verde-profundo text-white"}`}
      >
        {marcando ? "Guardando…" : "Ya lo vi"}
      </button>
      </div>
    </section>
  );
}
