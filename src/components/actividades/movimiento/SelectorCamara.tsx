// Elegir la cámara cuando hay más de una (la del monitor, la de la compu, la
// del iPhone por continuidad…). La elección se recuerda en este dispositivo.
export function SelectorCamara({ camaras, camaraId, onCambiar, className = "" }: { camaras: MediaDeviceInfo[]; camaraId: string | null; onCambiar: (id: string | null) => void; className?: string }) {
  if (camaras.length < 2) return null;
  return (
    <label className={`flex items-center gap-2 rounded-full bg-fondo-papel/95 px-3 py-2 text-[15px] font-semibold text-tinta shadow-elevada ${className}`}>
      Cámara
      <select value={camaraId ?? ""} onChange={(e) => onCambiar(e.target.value || null)} className="min-h-10 max-w-[16rem] rounded-lg border border-borde bg-white px-2 py-1 text-[15px]">
        {camaras.map((c, i) => (
          <option key={c.deviceId || i} value={c.deviceId}>
            {c.label || `Cámara ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}
