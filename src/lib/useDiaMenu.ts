import { useMemo } from "react";
import { estadoDelDia } from "./menuNutricion";
import { useMenusSemana, useNutricionPersona } from "./useNutricion";
import { useElecciones } from "./useNutricionArea";

// Cómo va cada día del menú de una persona (ver estadoDelDia). null mientras
// carga o sin Nutrición activa.
export function useDiaMenu(patientId: string | null | undefined, activa = true) {
  const id = activa ? patientId : null;
  const { data: menus } = useMenusSemana(id);
  const { data: elecciones } = useElecciones(id);
  const { data: persona } = useNutricionPersona(id);
  return useMemo(() => {
    if (!menus || !elecciones || !persona) return null;
    const aprobados = menus.filter((m) => m.estado === "aprobado");
    return (iso: string) => estadoDelDia(aprobados, { elecciones, ingesta: persona.ingesta, agua: persona.agua }, iso);
  }, [menus, elecciones, persona]);
}
