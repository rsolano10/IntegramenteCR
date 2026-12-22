export interface FilterDropdownOption {
  value: string;
  label: string;
}

// One dropdown per facet — replaces a row of toggle chips per category
// (that got noisy once Cuentas needed 3 facet groups at once). Single-
// select per facet plus an explicit "Todos" is the standard, compact
// pattern for this; combining several facets still narrows the same way
// chips did, just without a wall of buttons.
export function FilterDropdown({
  label,
  options,
  value,
  onChange,
  allLabel = "Todos",
}: {
  label: string;
  options: FilterDropdownOption[];
  value: string;
  onChange: (value: string) => void;
  allLabel?: string;
}) {
  // Compacto: el nombre del filtro va dentro del menú («Tipo: todos»), para
  // que los filtros entren en una sola fila junto a la búsqueda.
  return (
    <label className="inline-flex">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`min-h-11 pl-3.5 pr-8 rounded-full border-[1.5px] bg-white font-sans text-[15px] font-semibold cursor-pointer ${value ? "border-verde-profundo text-verde-profundo" : "border-borde-control text-tinta"}`}
      >
        <option value="">
          {label}: {allLabel.toLowerCase()}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
