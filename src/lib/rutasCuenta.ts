// Las pantallas que se abren desde el menú de la cuenta sin necesitar una
// persona registrada: funcionan aunque el cuestionario esté sin terminar.
// Las demás de /app/cuenta/… (perfil, programa, calendario) sí la necesitan.
export function esRutaDeLaCuenta(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "");
  return p === "/app/cuenta" || p === "/app/contacto" || p === "/app/mis-datos" || p.startsWith("/app/mis-datos/");
}
