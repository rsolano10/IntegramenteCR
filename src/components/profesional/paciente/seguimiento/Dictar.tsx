import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Grabadora, type NotaDeVoz } from "../../../sesion/Grabadora";
import { aBase64, ordenarNota } from "../../../../lib/iaClinica";
import { Button } from "../../../ui/Button";

// Dictar una nota: la IA la ordena y queda en el cuadro para corregirla. El
// audio sigue a mano para comparar, y no se guarda en ningún lado.
export function Dictar({ patientId, onTexto }: { patientId: string; onTexto: (t: string) => void }) {
  const [audio, setAudio] = useState<NotaDeVoz | null>(null);
  const ordenar = useMutation({
    mutationFn: async (n: NotaDeVoz) => (await ordenarNota(patientId, await aBase64(n.blob), n.blob.type)).datos,
    onSuccess: (d) => {
      onTexto([d.observacion, d.acuerdo && `Acuerdo: ${d.acuerdo}`, d.proximo_paso && `Próximo paso: ${d.proximo_paso}`].filter(Boolean).join("\n"));
    },
  });
  return (
    <div className="grid gap-2">
      <Grabadora
        nota={audio}
        onNota={(n) => {
          setAudio(n);
          ordenar.reset();
        }}
      />
      {audio && !ordenar.isSuccess && (
        <Button dense variant="secondary" disabled={ordenar.isPending} onClick={() => ordenar.mutate(audio)}>
          {ordenar.isPending ? "Pasando a texto…" : "Pasar a texto"}
        </Button>
      )}
      {ordenar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">{(ordenar.error as Error).message}</p>}
      <p role="status" className={`m-0 text-nota ${ordenar.isSuccess ? "font-semibold text-aviso-texto" : "text-tinta-suave"}`}>
        {ordenar.isSuccess ? "Compará con el audio antes de guardar: la IA puede confundir quién hizo qué." : "El audio no se guarda."}
      </p>
    </div>
  );
}
