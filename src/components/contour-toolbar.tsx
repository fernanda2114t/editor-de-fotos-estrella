import type { ContourStyle } from "@/lib/contour-image";

export function ContourToolbar({ selectedImage, busy, contour, onMode, onChange, onRemove }: {
  selectedImage: boolean;
  busy: boolean;
  contour?: ContourStyle;
  onMode: (mode: ContourStyle["mode"]) => void;
  onChange: (changes: Partial<ContourStyle>) => void;
  onRemove: () => void;
}) {
  if (!selectedImage) return <p className="editing-hint">Selecciona una imagen a la que quieras aplicar el contorno.</p>;
  if (busy) return <p className="editing-hint" role="status">Preparando el contorno…</p>;
  if (!contour) return <button type="button" className="button secondary editing-action" onClick={() => onMode("silhouette")}>Aplicar contorno</button>;

  return <>
    <label className="editing-field outline-mode"><span>Contorno</span>
      <select aria-label="Tipo de contorno" value={contour.mode} onChange={(event) => onMode(event.target.value as ContourStyle["mode"])}>
        <option value="silhouette">Silueta</option>
        <option value="border">Borde de la foto</option>
      </select>
    </label>
    <label className="editing-field editing-color"><span>Color</span>
      <input aria-label="Color del contorno" type="color" value={contour.color}
        onChange={(event) => onChange({ color: event.target.value })} />
    </label>
    <label className="editing-field editing-range"><span>Grosor <output>{contour.thickness} px</output></span>
      <input aria-label="Grosor del contorno" type="range" min="1" max="64" value={contour.thickness}
        onChange={(event) => onChange({ thickness: +event.target.value })} />
    </label>
    <label className="editing-field editing-range"><span>Difuminado <output>{contour.blur} px</output></span>
      <input aria-label="Difuminado del contorno" type="range" min="0" max="48" value={contour.blur}
        onChange={(event) => onChange({ blur: +event.target.value })} />
    </label>
    <label className="editing-field editing-range"><span>Opacidad <output>{contour.opacity}%</output></span>
      <input aria-label="Opacidad del contorno" type="range" min="0" max="100" value={contour.opacity}
        onChange={(event) => onChange({ opacity: +event.target.value })} />
    </label>
    <button className="button secondary editing-action" type="button" onClick={onRemove}>Quitar contorno</button>
  </>;
}

