// La fecha de hoy como la ficha de un calendario: la misma en Hoy y en Mi menú.
export function FichaFecha() {
  const ahora = new Date();
  const tz = "America/Costa_Rica";
  const parte = (o: Intl.DateTimeFormatOptions) => ahora.toLocaleDateString("es-CR", { timeZone: tz, ...o }).replace(".", "");
  const fecha = parte({ weekday: "long", day: "numeric", month: "long" });
  return (
    <div
      className="shrink-0 w-[60px] rounded-2xl bg-verde-profundo text-white text-center py-2 shadow-[0_10px_22px_-14px_rgba(31,51,56,0.7)]"
      role="img"
      aria-label={fecha}
      title={fecha.charAt(0).toUpperCase() + fecha.slice(1)}
    >
      <span className="block text-base leading-tight font-semibold first-letter:uppercase text-[#e6f0f0]">{parte({ weekday: "short" }).slice(0, 3)}</span>
      <span className="block font-serif text-[26px] leading-none my-0.5">{ahora.toLocaleDateString("es-CR", { timeZone: tz, day: "numeric" })}</span>
      <span className="block text-base leading-tight font-semibold first-letter:uppercase text-[#f9e3b6]">{parte({ month: "short" }).slice(0, 3)}</span>
    </div>
  );
}
