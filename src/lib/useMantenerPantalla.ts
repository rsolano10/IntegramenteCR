import { useEffect } from "react";

// Que la pantalla no se apague mientras el teléfono guía apoyado en la mesa.
type Bloqueo = { release: () => Promise<void> };
export function useMantenerPantalla(activo: boolean) {
  useEffect(() => {
    if (!activo) return;
    let lock: Bloqueo | null = null;
    let vivo = true;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Bloqueo> } }).wakeLock;
    const pedir = () =>
      wl
        ?.request("screen")
        .then((l) => {
          if (vivo) lock = l;
          else void l.release().catch(() => {});
        })
        .catch(() => {});
    void pedir();
    // Al volver a la app, el sistema lo suelta: se pide de nuevo.
    const alVolver = () => document.visibilityState === "visible" && void pedir();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", alVolver);
      void lock?.release().catch(() => {});
    };
  }, [activo]);
}
