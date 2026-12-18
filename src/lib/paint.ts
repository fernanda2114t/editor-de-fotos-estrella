import { Canvas, FabricObject, FixedLayout, Group, LayoutManager, Path, PencilBrush, Point, Rect, classRegistry, util } from "fabric";
import { layerStack, nameLayer, recolorShape } from "./canvas";
import { HEIGHT, WIDTH } from "./documents";
import { FrameGroup } from "./image-frame";

const SAMPLE_SIZE = 384;

export class EraserBrush extends PencilBrush {
  straightLineKey = "shiftKey" as const;

  _addPoint(point: Point) {
    if (this.drawStraightLine && this._points.length > 1) {
      this._points.length = 1;
      this._hasStraightLine = true;
    }
    return super._addPoint(point);
  }

  onMouseUp(event: Parameters<PencilBrush["onMouseUp"]>[0]) {
    if (event.e.shiftKey) this.onMouseMove(this.canvas.getScenePoint(event.e), event);
    return super.onMouseUp(event);
  }
}

export function isPaintLayer(object: FabricObject | undefined): object is Group {
  return object instanceof Group && object.layerKind === "paint";
}

export function addPaintLayer(canvas: Canvas) {
  const titles = new Set(canvas.getObjects().map((object) => object.layerTitle));
  let position = 1;
  while (titles.has(`Capa ${position}`)) position++;
  const layer = nameLayer(new Group([], {
    originX: "center", originY: "center", left: WIDTH / 2, top: HEIGHT / 2, width: WIDTH, height: HEIGHT,
    strokeWidth: 0, layoutManager: new LayoutManager(new FixedLayout()),
  }), `Capa ${position}`, "paint");
  canvas.add(layer);
  canvas.setActiveObject(layer);
}

export function fillPaintLayer(layer: Group, color: string) {
  const existing = layer.getObjects().find((object) => object instanceof Rect);
  if (existing) {
    existing.set({ fill: color, clipPath: undefined });
    layer.set({ dirty: true });
    return;
  }
  const base = new Rect({
    originX: "center", originY: "center", left: 0, top: 0,
    width: layer.width, height: layer.height, strokeWidth: 0, fill: color,
  });
  util.sendObjectToPlane(base, layer.calcTransformMatrix());
  layer.insertAt(0, base);
}

export function fillPoster(canvas: Canvas, color: string) {
  const layer = nameLayer(new Rect({
    originX: "left", originY: "top", left: 0, top: 0,
    width: WIDTH, height: HEIGHT, strokeWidth: 0, fill: color,
  }), "Relleno de lienzo", "shape");
  canvas.add(layer);
  canvas.setActiveObject(layer);
}

function closedRegion(context: CanvasRenderingContext2D, x: number, y: number) {
  const { width, height } = context.canvas;
  const pixels = context.getImageData(0, 0, width, height).data;
  const start = y * width + x;
  if (pixels[start * 4 + 3] >= 96) return "ink" as const;

  const visited = new Uint8Array(width * height);
  const queue = [start];
  visited[start] = 1;
  function visit(index: number) {
    if (visited[index] || pixels[index * 4 + 3] >= 96) return;
    visited[index] = 1;
    queue.push(index);
  }
  let key = start;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor];
    const column = index % width;
    if (column === 0 || column === width - 1 || index < width || index >= width * (height - 1)) return;
    key = Math.min(key, index);
    visit(index - 1);
    visit(index + 1);
    visit(index - width);
    visit(index + width);
  }
  return { key: String(key), visited };
}

function regionPath(mask: Uint8Array, width: number, height: number, scale: number) {
  const stride = width + 1;
  const edges = new Map<number, number[]>();
  function edge(start: number, end: number) {
    const next = edges.get(start);
    if (next) next.push(end);
    else edges.set(start, [end]);
  }
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const index = y * width + x;
      if (!mask[index]) continue;
      const corner = y * stride + x;
      if (!mask[index - width]) edge(corner, corner + 1);
      if (!mask[index + 1]) edge(corner + 1, corner + stride + 1);
      if (!mask[index + width]) edge(corner + stride + 1, corner + stride);
      if (!mask[index - 1]) edge(corner + stride, corner);
    }
  }
  function coordinate(vertex: number) {
    return ((vertex % stride - width / 2) / scale).toFixed(4) + " " +
      ((Math.floor(vertex / stride) - height / 2) / scale).toFixed(4);
  }
  const commands: string[] = [];
  for (const start of edges.keys()) {
    let vertex = start;
    commands.push("M" + coordinate(vertex));
    do {
      const next = edges.get(vertex)!;
      const end = next.pop()!;
      if (!next.length) edges.delete(vertex);
      commands.push("L" + coordinate(end));
      vertex = end;
    } while (vertex !== start);
    commands.push("Z");
  }
  return commands.join(" ");
}

function wrapShape(canvas: Canvas, object: FabricObject) {
  const stack = layerStack(canvas, object);
  const index = stack.getObjects().indexOf(object);
  const transform = object.calcTransformMatrix();
  const { opacity, clipPath, layerTitle, layerKind, layerId, vectorId, vectorColor, globalCompositeOperation } = object;
  stack.remove(object);
  util.resetObjectTransform(object);
  object.set({ opacity: 1, clipPath: undefined, globalCompositeOperation: "source-over" });
  object.setPositionByOrigin(new Point(0, 0), "center", "center");
  const group = new Group([object], { opacity, clipPath, globalCompositeOperation });
  Object.assign(group, { layerTitle, layerKind, layerId, vectorId, vectorColor });
  util.applyTransformToObject(group, transform);
  stack.insertAt(index, group);
  group.setCoords();
  return group;
}

export function fillShape(canvas: Canvas, object: FabricObject, point: Point, color: string) {
  const existing = object instanceof Group ? object.getObjects().filter((child) => child.regionFill !== undefined) : [];
  const local = point.transform(util.invertTransform(object.calcTransformMatrix()));
  const longest = Math.max(object.width + object.strokeWidth, object.height + object.strokeWidth);
  if (longest <= 0) return object;
  const scale = SAMPLE_SIZE / Math.ceil(longest);
  const { opacity, clipPath } = object;
  object.set({ opacity: 1, clipPath: undefined, dirty: true });
  existing.forEach((fill) => fill.set({ visible: false }));
  let sample: HTMLCanvasElement;
  try {
    sample = object.toCanvasElement({ multiplier: scale, withoutTransform: true, withoutShadow: true });
  } finally {
    existing.forEach((fill) => fill.set({ visible: true }));
    object.set({ opacity, clipPath, dirty: true });
  }
  // Pad the sample so open contours always connect to the exterior.
  const padded = document.createElement("canvas");
  padded.width = sample.width + 4;
  padded.height = sample.height + 4;
  const context = padded.getContext("2d", { willReadFrequently: true });
  if (!context) return object;
  context.drawImage(sample, 2, 2);
  const x = Math.floor(padded.width / 2 + local.x * scale);
  const y = Math.floor(padded.height / 2 + local.y * scale);
  if (x < 0 || y < 0 || x >= padded.width || y >= padded.height) return;

  const region = closedRegion(context, x, y);
  if (region === "ink") {
    recolorShape(object, color);
    return object;
  }
  if (!region) return;
  const painted = existing.find((fill) => fill.regionFill === region.key);
  if (painted) {
    painted.set({ fill: color, stroke: color });
    return object;
  }
  const shape = object instanceof Group ? object : wrapShape(canvas, object);
  const fill = new Path(regionPath(region.visited, padded.width, padded.height, scale), {
    fill: color, stroke: color, strokeWidth: 0.8 / scale, strokeLinejoin: "round",
  });
  fill.regionFill = region.key;
  util.sendObjectToPlane(fill, shape.calcTransformMatrix());
  shape.insertAt(0, fill);
  shape.setCoords();
  return shape;
}

class EraseStroke extends Path {
  static type = "EstrellaEraseStroke";

  _render(context: CanvasRenderingContext2D) {
    this._renderPathCommands(context);
    context.strokeStyle = "#000";
    context.lineWidth = this.strokeWidth;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.stroke();
  }
}

classRegistry.setClass(EraseStroke);

export function eraseStroke(object: FabricObject, path: Path) {
  if (isPaintLayer(object) || object instanceof FrameGroup) {
    for (const child of object.getObjects()) {
      child.setCoords();
      if (child.isOverlapping(path)) eraseStroke(child, path);
    }
    object.set({ dirty: true });
    return;
  }
  const stroke = new EraseStroke(path.path, { strokeWidth: path.strokeWidth, fill: null });
  util.applyTransformToObject(stroke, path.calcTransformMatrix());
  util.sendObjectToPlane(stroke, undefined, object.calcTransformMatrix());
  const previous = object.clipPath;
  if (previous instanceof Group && previous.inverted && previous.getObjects().every((part) => part instanceof EraseStroke)) {
    previous.add(stroke);
    object.set({ dirty: true });
    return;
  }
  const mask = new Group([stroke], { inverted: true });
  object.set({ clipPath: previous instanceof FabricObject ? util.mergeClipPaths(previous, mask) : mask, dirty: true });
}
