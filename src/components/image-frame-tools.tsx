import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ImagePlus, Scan } from "lucide-react";
import { HEIGHT, WIDTH } from "@/lib/documents";
import { FRAME_GREEN, FRAME_SHAPES, frameOutline, type FrameGroup, type FramePoint, type FrameShape, type ImageFrame } from "@/lib/image-frame";

export type FrameMode = "draw" | "guide" | "adjust" | "transform";
const MAX_VERTICES = 24;

export function ImageFrameToolbar({
  container, frame, shape, mode, vertices, onShape, onStart, onClosePolygon, onFinish, onUpload, onResources, onAdjust, onTransform,
  onZoom, onReset,
}: {
  container?: FrameGroup;
  frame?: ImageFrame;
  shape: FrameShape;
  mode?: FrameMode;
  vertices: number;
  onShape: (shape: FrameShape) => void;
  onStart: () => void;
  onClosePolygon: () => void;
  onFinish: () => void;
  onUpload: () => void;
  onResources: () => void;
  onAdjust: () => void;
  onTransform: () => void;
  onZoom: (zoom: number) => void;
  onReset: () => void;
}) {
  if (mode === "adjust" && frame) return <>
    <label className="editing-field editing-range"><span>Zoom de foto <output>{Math.round(frame.frameZoom * 100)}%</output></span>
      <input aria-label="Zoom de la foto en el marco" type="range" min="25" max="400" value={Math.round(frame.frameZoom * 100)}
        onChange={(event) => onZoom(Number(event.target.value) / 100)} />
    </label>
    <button type="button" className="button secondary editing-action" onClick={onReset}>Restablecer encuadre</button>
    <button type="button" className="button primary editing-action" onClick={onFinish}>Aplicar</button>
    <p className="editing-hint">Arrastra la foto para moverla.</p>
  </>;

  return <>
    <label className="editing-field"><span>Forma del marco</span>
      <select aria-label="Forma del marco" value={shape} onChange={(event) => onShape(event.target.value as FrameShape)}>
        {Object.entries(FRAME_SHAPES).map(([key, label]) => key !== "polygon" || mode === "draw" || !container || container.frameVertices
          ? <option key={key} value={key}>{label}</option> : null)}
      </select>
    </label>
    {mode === "draw" ? <>
      {shape === "polygon" && <button type="button" className="button primary editing-action" disabled={vertices < 3}
        onClick={onClosePolygon}>Cerrar polígono</button>}
      <button type="button" className="button secondary editing-action" onClick={onFinish}>Cancelar</button>
      <p className="editing-hint">{shape === "polygon" ? "Marca las esquinas en el lienzo." : "Arrastra sobre el lienzo para dibujar el marco."}</p>
    </> : <button type="button" className="button secondary editing-action" onClick={onStart}><Scan size={16} /> Dibujar marco</button>}
    {mode !== "draw" && (container || frame) && <>
      <button type="button" className="button secondary editing-action" onClick={onUpload}><ImagePlus size={16} />
        {!container && frame?.frameHasPhoto ? "Reemplazar foto del marco" : "Insertar foto"}</button>
      <button type="button" className="button secondary editing-action" onClick={onResources}>Elegir de Recursos</button>
      {container && mode !== "transform" &&
        <button type="button" className="button secondary editing-action" onClick={onTransform}>Editar marco</button>}
      {frame?.frameHasPhoto && <button type="button" className="button primary editing-action" onClick={onAdjust}>Editar encuadre</button>}
      {(mode === "guide" || mode === "transform") &&
        <button type="button" className="button primary editing-action" onClick={onFinish}>Aplicar</button>}
      {mode === "transform" ? <p className="editing-hint">Arrastra el marco para moverlo, los cuadrados para redimensionarlo y el círculo para girarlo.</p>
        : container && <p className="editing-hint">Agrega fotos, formas o texto para colocarlos dentro del marco.</p>}
    </>}
  </>;
}

export function ImageFrameGuide({ frame }: { frame: FrameGroup }) {
  const guide = useRef<SVGGElement>(null);
  const outline = frame.getOutline();
  useEffect(() => {
    const sync = () => guide.current?.setAttribute("transform", `matrix(${frame.calcTransformMatrix().join(" ")})`);
    const dispose = frame.on({ moving: sync, scaling: sync, rotating: sync, modified: sync });
    return dispose;
  }, [frame]);
  return <svg className="image-frame-guide" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
    <g ref={guide} transform={`matrix(${frame.calcTransformMatrix().join(" ")})`}>
      <path d={outline.d} transform={`matrix(${outline.transform.join(" ")})`}
        fill={frame.size() ? "none" : "#48ff0055"} stroke={FRAME_GREEN} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
    </g>
  </svg>;
}

type Gesture = { pointer: number; start: FramePoint; initial?: FramePoint; frame?: ImageFrame };

function canvasPoint(event: PointerEvent<HTMLDivElement>, clamp: boolean) {
  const bounds = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * WIDTH / bounds.width;
  const y = (event.clientY - bounds.top) * HEIGHT / bounds.height;
  return clamp ? { x: Math.min(WIDTH, Math.max(0, x)), y: Math.min(HEIGHT, Math.max(0, y)) } : { x, y };
}

export function ImageFrameOverlay({
  mode, shape, frame, vertices, onVertices, onCreate, onPreview, onCommit,
}: {
  mode: "draw" | "adjust";
  shape: FrameShape;
  frame?: ImageFrame;
  vertices: FramePoint[];
  onVertices: (points: FramePoint[]) => void;
  onCreate: (points: FramePoint[]) => void;
  onPreview: () => void;
  onCommit: () => void;
}) {
  const gesture = useRef<Gesture>(undefined);
  const [preview, setPreview] = useState<{ start: FramePoint; end: FramePoint }>();
  const drawingPolygon = mode === "draw" && shape === "polygon";

  useEffect(() => () => {
    const current = gesture.current;
    if (current?.frame && current.initial) {
      current.frame.set({ left: current.initial.x, top: current.initial.y, dirty: true });
      current.frame.setCoords();
      current.frame.group?.set({ dirty: true });
      current.frame.canvas?.requestRenderAll();
    }
  }, []);

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || gesture.current) return;
    const point = canvasPoint(event, mode === "draw");
    if (drawingPolygon) {
      const last = vertices.at(-1);
      if (vertices.length < MAX_VERTICES && (!last || Math.hypot(last.x - point.x, last.y - point.y) >= 6)) {
        onVertices([...vertices, point]);
      }
      return;
    }
    if (mode === "adjust" && !frame?.containsPhotoPoint(point)) return;
    gesture.current = { pointer: event.pointerId, start: point, initial: frame ? { x: frame.left, y: frame.top } : undefined, frame };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (mode === "draw") setPreview({ start: point, end: point });
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (current?.pointer !== event.pointerId) return;
    const end = canvasPoint(event, mode === "draw");
    if (mode === "draw") {
      setPreview({ start: current.start, end });
    } else if (current.frame && current.initial) {
      current.frame.panPhoto(current.start, end, current.initial);
      onPreview();
    }
  }

  function finish(event: PointerEvent<HTMLDivElement>, canceled = false) {
    const current = gesture.current;
    if (current?.pointer !== event.pointerId) return;
    gesture.current = undefined;
    setPreview(undefined);
    if (!canceled && mode === "draw") onCreate([current.start, canvasPoint(event, true)]);
    if (current.frame) onCommit();
  }

  const x = preview ? Math.min(preview.start.x, preview.end.x) : 0;
  const y = preview ? Math.min(preview.start.y, preview.end.y) : 0;
  const w = preview ? Math.abs(preview.start.x - preview.end.x) : 0;
  const h = preview ? Math.abs(preview.start.y - preview.end.y) : 0;
  const shapeW = shape === "circle" ? Math.min(w, h) : w;
  const shapeH = shape === "circle" ? shapeW : h;
  return <div className={mode === "adjust" ? "image-frame-overlay adjust" : "image-frame-overlay"}
    aria-label={mode === "adjust" ? "Arrastrar foto dentro del marco" : "Dibujar marco sobre el lienzo"}
    onPointerDown={down} onPointerMove={move} onPointerUp={finish}
    onPointerCancel={(event) => finish(event, true)} onLostPointerCapture={(event) => finish(event, true)}>
    {mode === "draw" && <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      <g fill="#48ff0070" stroke={FRAME_GREEN} strokeWidth={4}>
        {drawingPolygon && <polyline points={vertices.map(({ x, y }) => x + "," + y).join(" ")} />}
        {drawingPolygon && vertices.map(({ x, y }, index) => <circle key={index} cx={x} cy={y} r="8" fill="#fff" />)}
        {preview && <path d={frameOutline(shape)} vectorEffect="non-scaling-stroke"
          transform={`translate(${x + (w - shapeW) / 2} ${y + (h - shapeH) / 2}) scale(${shapeW / 100} ${shapeH / 100})`} />}
      </g>
    </svg>}
  </div>;
}
