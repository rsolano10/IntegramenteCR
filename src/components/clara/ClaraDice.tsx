import type { ReactNode } from "react";
import { ClaraAvatar } from "./ClaraAvatar";

// Clara le habla a la persona: su avatar y un globo, igual que en Ayuda.
export function ClaraDice({ children, pensando = false, tam = 44 }: { children: ReactNode; pensando?: boolean; tam?: number }) {
  return (
    <div className="clara-entra flex items-start gap-3">
      <span className="mt-1 shrink-0">
        <ClaraAvatar tam={tam} animado={pensando} />
      </span>
      <div className="min-w-0 flex-1 rounded-[6px_22px_22px_22px] border border-borde bg-white px-4.5 py-3.5 text-[17px] leading-relaxed text-tinta">
        <span className="sr-only">Clara dice: </span>
        {children}
      </div>
    </div>
  );
}
