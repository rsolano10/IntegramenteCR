import { useMemo } from "react";
import { citaVigente } from "./cita";
import { menuPara, normalizarMenu } from "./menuNutricion";
import { adaptarTextura } from "./nutricion";
import { hoyLocal, useMenusSemana } from "./useNutricion";
import { useAreaNutricion } from "./useNutricionArea";
import { usePerfilRecursos } from "./usePerfilRecursos";

const ALERGIAS: Record<string, string> = { pescado: "pescado", frutos_secos: "frutos secos", huevo: "huevo", leche: "leche" };

// Lo que hay que cuidar en cada comida: alergias, textura, lo que indicó la
// nutricionista y las notas del menú que vale hoy.
export function useCuidados(patientId: string | null | undefined) {
  const { data: perfil } = usePerfilRecursos(patientId ?? undefined);
  const { data: area } = useAreaNutricion(patientId);
  const { data: menus } = useMenusSemana(patientId);
  return useMemo(() => {
    const hoy = hoyLocal();
    const vale = menuPara((menus ?? []).filter((m) => m.estado === "aprobado"), hoy);
    const alergias = Object.entries(perfil?.nutricion?.alergias ?? {}).filter(([, v]) => v).map(([k]) => ALERGIAS[k] ?? k.replaceAll("_", " "));
    if (perfil?.nutricion?.alergia_contada) alergias.push(perfil.nutricion.alergia_contada);
    const textura = adaptarTextura(perfil?.nutricion);
    const indicaciones = area?.indicaciones?.trim() || null;
    const nota = vale?.menu.nota ?? null;
    const notas = vale ? normalizarMenu(vale.menu.contenido).notas : [];
    const cita = citaVigente(area?.proxima_consulta, area?.proxima_hora, hoy);
    const metas = area?.metas ?? [];
    return { alergias, textura, indicaciones, nota, notas, metas, cita, paraCocinar: alergias.length > 0 || textura.length > 0 || !!indicaciones, hay: alergias.length > 0 || textura.length > 0 || !!indicaciones || !!nota || notas.length > 0 || metas.length > 0 };
  }, [perfil, area, menus]);
}
