import { useState } from "react";
import { supabase } from "./supabase";
import { useSession } from "./useSession";
import type { Area } from "./areas";

// Module-level, not component state: every Shell (and every remount of the
// same Shell — e.g. coming back from /app/perfil/resumen, which lives
// outside FamiliarShell) calls useSession() fresh, and that hook's profile
// snapshot can still say onboarding_tour_seen=false for a moment after the
// write below lands. Remembering the dismissal here (plus localStorage, for
// a reload before the profile refetch) means a dismissed tour can never
// reappear in the same browser, while the DB flag keeps it from reappearing
// on any other device.
const dismissedThisSession = new Set<string>();

// Cada área tiene su recorrido, y se muestra una vez por cuenta.
const COLUMNA = { cognitiva: "onboarding_tour_seen", nutricion: "recorrido_nutricion_visto" } as const;
const clave = (area: Area, userId: string) => (area === "nutricion" ? `im-tour-nutricion:${userId}` : `im-tour-seen:${userId}`);

// «Ver cómo se usa la app» desde el menú: se vuelve a mostrar el del área en
// la que está la persona, al llegar a su inicio.
let repetir: Area | null = null;
export function repetirRecorrido(area: Area) {
  repetir = area;
}

function seenLocally(k: string): boolean {
  if (dismissedThisSession.has(k)) return true;
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
}

// Once per account (or again on request, see repetirRecorrido) — the first time it reaches a dashboard where
// the tour actually describes what's on screen (`ready`).
export function useProductTour(ready = true, area: Area = "cognitiva") {
  const session = useSession();
  const [, rerender] = useState(0);
  const userId = session.status === "authed" ? session.session.user.id : null;

  const pending = ready && session.status === "authed" && !!userId && (repetir === area || (!session.profile[COLUMNA[area]] && !seenLocally(clave(area, userId))));

  async function dismiss() {
    if (!userId) return;
    if (repetir === area) repetir = null;
    const k = clave(area, userId);
    dismissedThisSession.add(k);
    try {
      localStorage.setItem(k, "1");
    } catch {
      // private mode / blocked storage — the module-level set still covers this session
    }
    rerender((n) => n + 1);
    // Awaited on purpose: a supabase-js query builder only runs once it's
    // awaited/then'd — the old fire-and-forget call never actually sent the
    // update, which is why the tour kept coming back.
    await supabase.from("profiles").update({ [COLUMNA[area]]: true }).eq("id", userId);
  }

  return { pending, dismiss };
}
