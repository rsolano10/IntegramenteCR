import { Button } from "./Button";
import { Atras } from "./Atras";

// Cuando el servidor no respondió (sin conexión, por ejemplo): se dice
// tal cual, sin culpa, y se ofrece «Reintentar» además de volver. Nunca un
// vacío falso («día libre») ni «No encontramos…» por algo que no cargó.
export function ErrorDeCarga({
  onReintentar,
  onVolver,
  large = false,
}: {
  onReintentar: () => void;
  onVolver?: () => void;
  large?: boolean;
}) {
  return (
    <div role="alert" className="grid gap-4 justify-items-start">
      <p className={`m-0 ${large ? "text-[22px]" : "text-[17px]"} leading-relaxed text-tinta`}>No pudimos cargar esto. Revisá la conexión y probá de nuevo.</p>
      <div className="flex flex-wrap gap-3">
        <Button variant="principal" onClick={onReintentar}>
          Reintentar
        </Button>
        {onVolver && (
          <Button variant="secondary" onClick={onVolver}>
            <Atras />
          </Button>
        )}
      </div>
    </div>
  );
}
