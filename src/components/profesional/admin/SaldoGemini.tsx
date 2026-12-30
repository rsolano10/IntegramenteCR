import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { Button } from "../../ui/Button";
import { Modal } from "../../ui/Modal";
import { Seccion } from "./Piezas";

// Google no informa el saldo prepago: se anota al recargar y la app le
// resta lo que consume. Si queda poco, avisa por correo a la administración.
interface Saldo {
  fecha: string;
  anotado: number;
  saldo: number;
  dias: number | null;
  bajo: boolean;
}
const usd = (n: number) => `US$${Number(n).toFixed(2).replace(".", ",")}`;

export function SaldoGemini({ onAviso }: { onAviso: (t: string, error?: boolean) => void }) {
  const [anotar, setAnotar] = useState(false);
  const { data: s, isLoading } = useQuery({
    queryKey: ["saldo-gemini"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("saldo_gemini");
      if (error) throw error;
      return (data ?? null) as Saldo | null;
    },
  });
  if (isLoading) return null;
  return (
    <Seccion titulo="Saldo de Gemini" accion={<Button dense variant="secondary" onClick={() => setAnotar(true)}>Anotar recarga</Button>}>
      {s ? (
        <p className={`m-0 rounded-fila px-4 py-3 text-base ${s.bajo ? "bg-alerta text-alerta-texto" : "bg-campo text-tinta"}`} role="status">
          <strong>Quedan unos {usd(s.saldo)}</strong>
          {s.dias !== null && `, para ${s.dias} ${s.dias === 1 ? "día" : "días"}`}. Estimado desde el {new Date(s.fecha).toLocaleDateString("es-CR", { day: "numeric", month: "long" })}.
        </p>
      ) : (
        <p className="m-0 text-base text-tinta-suave">Anotá el saldo que muestra Google para que la app avise antes de que se acabe.</p>
      )}
      {anotar && (
        <Anotar
          onClose={() => setAnotar(false)}
          onListo={() => {
            setAnotar(false);
            onAviso("Saldo anotado.");
          }}
        />
      )}
    </Seccion>
  );
}

function Anotar({ onClose, onListo }: { onClose: () => void; onListo: () => void }) {
  const qc = useQueryClient();
  const [monto, setMonto] = useState("");
  const n = Number(monto.replace(",", "."));
  const guardar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("recargas_gemini").insert({ saldo_usd: n });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saldo-gemini"] });
      onListo();
    },
  });
  return (
    <Modal onClose={onClose}>
      <h3 className="m-0 mb-4 pr-10 font-serif text-seccion font-normal text-tinta">Saldo de Gemini</h3>
      <div className="grid gap-4">
        <label className="grid gap-1.5 text-base font-semibold text-tinta">
          Saldo total ahora, en Google (US$)
          <input autoFocus inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} className="w-full min-h-11 px-3.5 rounded-campo border border-borde-control bg-white font-sans text-base font-normal text-tinta" />
        </label>
        {guardar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">{(guardar.error as Error).message}</p>}
        <Button disabled={!monto.trim() || !Number.isFinite(n) || n < 0 || guardar.isPending} onClick={() => guardar.mutate()}>
          Guardar
        </Button>
      </div>
    </Modal>
  );
}
