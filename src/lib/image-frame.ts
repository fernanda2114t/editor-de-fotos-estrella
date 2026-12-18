import { ActiveSelection, Canvas, FabricImage, FabricObject, FixedLayout, Group, LayoutManager, Path, Point, classRegistry, util, type GroupProps, type ImageProps, type TMat2D } from "fabric";

export const FRAME_GREEN = "#48ff00";

export const FRAME_SHAPES = {
  rectangle: "Rectángulo",
  rounded: "Redondeado",
  circle: "Círculo",
  oval: "Óvalo",
  diamond: "Rombo",
  triangle: "Triángulo",
  pentagon: "Pentágono",
  hexagon: "Hexágono",
  star: "Estrella de cinco puntas",
  starSix: "Estrella de seis puntas",
  shield: "Escudo",
  ball: "Balón facetado",
  trophy: "Copa",
  medal: "Medalla con cintas",
  goal: "Arco",
  pitch: "Cancha",
  jersey: "Camiseta",
  boot: "Botín",
  glove: "Guante de arquera",
  whistle: "Silbato",
  flag: "Banderín",
  ticket: "Entrada",
  polygon: "Polígono libre",
} as const;

export type FrameShape = keyof typeof FRAME_SHAPES;
export type FramePoint = { x: number; y: number };
type Geometry = { shape: FrameShape; vertices?: FramePoint[] };
const center = { x: 0, y: 0 };

function starPath(tips: number) {
  const points = Array.from({ length: tips * 2 }, (_, index) => {
    const angle = index * Math.PI / tips - Math.PI / 2;
    const radius = index % 2 ? 23 : 49;
    return `${50 + Math.cos(angle) * radius} ${50 + Math.sin(angle) * radius}`;
  });
  return "M " + points.join(" L ") + " Z";
}

const oval = "M 50 0 A 50 50 0 1 1 50 100 A 50 50 0 1 1 50 0 Z";
const geometries: Record<Exclude<FrameShape, "polygon">, string> = {
  rectangle: "M0 0H100V100H0Z",
  rounded: "M13 0H87Q100 0 100 13V87Q100 100 87 100H13Q0 100 0 87V13Q0 0 13 0Z",
  circle: oval,
  oval,
  diamond: "M50 0L100 50L50 100L0 50Z",
  triangle: "M50 0L100 100H0Z",
  pentagon: "M50 0L100 39L81 100H19L0 39Z",
  hexagon: "M24 0H76L100 50L76 100H24L0 50Z",
  star: starPath(5),
  starSix: starPath(6),
  shield: "M0 12Q25 11 50 0Q75 11 100 12V48Q94 81 50 100Q6 81 0 48Z",
  ball: "M34 0H66L88 12L100 34V66L88 88L66 100H34L12 88L0 66V34L12 12Z",
  trophy: "M20 0H80V11H100V29Q95 50 73 53Q66 65 55 69V82H74L87 100H13L26 82H45V69Q34 65 27 53Q5 50 0 29V11H20Z",
  medal: "M25 0H75L65 32C85 38 96 52 96 70C96 88 76 100 50 100C24 100 4 88 4 70C4 52 15 38 35 32Z",
  goal: "M0 100V20L13 0H87L100 20V100H83V83H17V100Z",
  pitch: "M11 0H89L100 11V89L89 100H11L0 89V11Z",
  jersey: "M30 0Q50 25 70 0L100 19L87 49L78 45V100H22V45L13 49L0 19Z",
  boot: "M0 44L37 38L54 0Q71 18 94 12L100 70L97 88H91V100H78V89H59V100H46V89H26V100H13V89H5Z",
  glove: "M21 100L18 72L0 50Q0 39 13 39L24 51V10Q33 0 41 9V42L44 4Q52 0 60 6L59 42L66 10Q75 4 81 12L77 44L89 25Q97 21 100 31L91 70L77 83V100Z",
  whistle: "M34 14H69L82 0H100V40H73Q54 42 51 69Q47 100 24 100Q0 100 0 67Q0 28 34 14Z",
  flag: "M0 0H100V58L50 100L0 58Z",
  ticket: "M0 0H100V29Q77 51 100 71V100H0V71Q23 51 0 29Z",
};

export function frameOutline(shape: FrameShape, vertices?: FramePoint[]) {
  if (shape !== "polygon") return geometries[shape];
  if (!vertices?.length) return geometries.rectangle;
  return "M " + vertices.map(({ x, y }) => `${x * 100} ${y * 100}`).join(" L ") + " Z";
}
type FrameOptions = Partial<ImageProps> & {
  frameGeometry?: Geometry;
  frameZoom?: number;
  frameOffset?: FramePoint;
  frameHasPhoto?: boolean;
  frameFullPhoto?: boolean;
};

const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export class ImageFrame extends FabricImage {
  static type = "EstrellaImageFrame";
  frameGeometry: Geometry;
  frameZoom: number;
  frameOffset: FramePoint;
  frameHasPhoto: boolean;
  frameFullPhoto: boolean;

  constructor(element: Parameters<FabricImage["setElement"]>[0], options: FrameOptions = {}) {
    super(element, options);
    this.frameGeometry = options.frameGeometry ?? { shape: "rectangle" };
    this.frameZoom = options.frameZoom ?? 1;
    this.frameOffset = options.frameOffset ?? { ...center };
    this.frameHasPhoto = options.frameHasPhoto ?? false;
    this.frameFullPhoto = options.frameFullPhoto ?? false;
  }

  setPhoto(element: Parameters<FabricImage["setElement"]>[0]) {
    this.setElement(element);
    this.frameHasPhoto = true;
    this.resetFraming();
  }

  resetFraming() {
    const frame = this.group instanceof FrameGroup ? this.group : undefined;
    this.frameZoom = 1;
    this.frameOffset = { ...center };
    if (frame) {
      const { width, height } = this.getOriginalSize();
      const scale = Math.min(frame.width / width, frame.height / height);
      this.set({ width, height, scaleX: scale, scaleY: scale, cropX: 0, cropY: 0 });
      this.setPositionByOrigin(new Point(0, 0), "center", "center");
    }
    this.setCoords();
    this.set({ dirty: true });
  }

  setPhotoZoom(value: number) {
    const zoom = limit(value, 0.25, 4);
    const factor = zoom / this.frameZoom;
    const middle = this.getRelativeCenterPoint();
    this.set({ scaleX: this.scaleX * factor, scaleY: this.scaleY * factor });
    this.setPositionByOrigin(middle, "center", "center");
    this.frameZoom = zoom;
    this.setCoords();
    this.set({ dirty: true });
  }

  restoreFullPhoto() {
    if (this.frameFullPhoto || !this.frameHasPhoto) return;
    const { width, height } = this.getOriginalSize();
    if (!width || !height) return;
    const cover = Math.max(this.width / width, this.height / height) * this.frameZoom;
    const fit = Math.min(this.width / width, this.height / height) * this.frameZoom;
    const middle = new Point(
      this.frameOffset.x * (width * cover - this.width) / 2,
      this.frameOffset.y * (height * cover - this.height) / 2,
    ).transform(this.calcOwnMatrix());
    this.set({ width, height, cropX: 0, cropY: 0, scaleX: this.scaleX * fit, scaleY: this.scaleY * fit });
    this.setPositionByOrigin(middle, "center", "center");
    this.frameFullPhoto = true;
    this.setCoords();
    this.set({ dirty: true });
  }

  containsPhotoPoint(point: FramePoint) {
    if (this.group instanceof FrameGroup) return this.group.containsGuidePoint(point);
    return this.containsPoint(new Point(point.x, point.y));
  }

  panPhoto(start: FramePoint, end: FramePoint, initial: FramePoint) {
    const delta = new Point(end.x - start.x, end.y - start.y);
    const offset = this.group ? delta.transform(util.invertTransform(this.group.calcTransformMatrix()), true) : delta;
    this.set({ left: initial.x + offset.x, top: initial.y + offset.y });
    this.setCoords();
    this.set({ dirty: true });
  }
}

classRegistry.setClass(ImageFrame);

type FrameGroupOptions = Partial<GroupProps> & { frameShapeId?: FrameShape; frameVertices?: FramePoint[] };

export class FrameGroup extends Group {
  static type = "EstrellaFrameGroup";
  frameShapeId: FrameShape;
  frameVertices?: FramePoint[];
  private outline?: { d: string; transform: TMat2D; path: Path2D };

  constructor(objects: FabricObject[] = [], options: FrameGroupOptions = {}) {
    super(objects, {
      subTargetCheck: true, interactive: true, strokeWidth: 0,
      cornerSize: 24, touchCornerSize: 42, transparentCorners: false,
      cornerColor: "#ffffff", cornerStrokeColor: "#164432", borderColor: "#267249",
      layoutManager: new LayoutManager(new FixedLayout()), ...options, clipPath: undefined, objectCaching: false,
    });
    this.frameShapeId = options.frameShapeId ?? "rectangle";
    this.frameVertices = options.frameVertices;
    const turn = this.controls.mtr;
    turn.render = (context, x, y, _options, object) => {
      const radius = (turn.sizeX || object.cornerSize) / 2;
      context.save();
      context.translate(x, y);
      context.scale(radius, radius);
      context.fillStyle = "#ffffff";
      context.strokeStyle = "#164432";
      context.lineWidth = .14;
      context.beginPath();
      context.arc(0, 0, .92, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.lineWidth = .18;
      context.lineJoin = "round";
      context.lineCap = "round";
      context.beginPath();
      context.arc(0, 0, .47, Math.PI * .13, Math.PI * 1.72);
      context.moveTo(.08, -.38);
      context.lineTo(.31, -.36);
      context.lineTo(.33, -.62);
      context.stroke();
      context.restore();
    };
  }

  setHandleScale(scale: number, posterWidth: number, posterHeight: number) {
    this.set({ cornerSize: 12 / scale, touchCornerSize: 29 / scale });
    const turn = this.controls.mtr;
    turn.sizeX = turn.sizeY = 19 / scale;
    turn.touchSizeX = turn.touchSizeY = 32 / scale;
    const [tl, tr] = this.getCoords();
    const top = tl.midPointFrom(tr);
    const direction = top.subtract(this.getCenterPoint());
    const distance = 29 / scale;
    const outside = top.add(direction.scalarMultiply(distance / (Math.hypot(direction.x, direction.y) || 1)));
    const clearance = turn.sizeX / 2;
    turn.offsetY = outside.x > clearance && outside.x < posterWidth - clearance &&
      outside.y > clearance && outside.y < posterHeight - clearance ? -distance : distance;
    this.setCoords();
  }

  setFrameShape(shape: FrameShape) {
    this.frameShapeId = shape;
    this.outline = undefined;
    this.set({ dirty: true });
  }

  keepContentsInPlace() {
    const poses = this.getObjects().map((child) => ({ child, matrix: child.calcTransformMatrix() }));
    return () => {
      const toFrame = util.invertTransform(this.calcTransformMatrix());
      for (const { child, matrix } of poses) {
        if (child.group !== this) continue;
        util.applyTransformToObject(child, util.multiplyTransformMatrices(toFrame, matrix));
        child.setCoords();
      }
      this.set({ dirty: true });
    };
  }

  getOutline() {
    if (this.outline) return this.outline;
    const d = frameOutline(this.frameShapeId, this.frameVertices);
    const bounds = new Path(d);
    const width = this.frameShapeId === "circle" ? Math.min(this.width, this.height) : this.width;
    const height = this.frameShapeId === "circle" ? width : this.height;
    const sx = width / bounds.width;
    const sy = height / bounds.height;
    const transform: TMat2D = [sx, 0, 0, sy, -bounds.pathOffset.x * sx, -bounds.pathOffset.y * sy];
    const path = new Path2D();
    path.addPath(new Path2D(d), new DOMMatrix(transform));
    this.outline = { d, transform, path };
    return this.outline;
  }

  containsGuidePoint(point: FramePoint, includeEdge = false) {
    const context = this.canvas?.getContext();
    if (!context) return false;
    const local = new Point(point.x, point.y).transform(util.invertTransform(this.calcTransformMatrix()));
    const { path } = this.getOutline();
    context.save();
    context.resetTransform();
    context.lineWidth = 8;
    const inside = context.isPointInPath(path, local.x, local.y, "evenodd") ||
      (includeEdge && context.isPointInStroke(path, local.x, local.y));
    context.restore();
    return inside;
  }

  drawObject(context: CanvasRenderingContext2D) {
    context.save();
    context.clip(this.getOutline().path, "evenodd");
    for (const child of this.getObjects()) {
      if (child.group === this) {
        child.render(context);
      } else if (this.canvas?.preserveObjectStacking) {
        context.save();
        context.transform(...util.invertTransform(this.calcTransformMatrix()));
        child.render(context);
        context.restore();
      }
    }
    context.restore();
  }
}

classRegistry.setClass(FrameGroup);

export class FrameCanvas extends Canvas {
  transformFrame?: FrameGroup;

  constructor(...args: ConstructorParameters<typeof Canvas>) {
    super(...args);
    let restoreContents: (() => void)[] = [];
    const restore = () => restoreContents.forEach((keepInPlace) => keepInPlace());
    this.on("before:transform", ({ transform: { target } }) => {
      const targets = target instanceof ActiveSelection ? target.getObjects() : [target];
      restoreContents = targets.filter((part): part is FrameGroup => part instanceof FrameGroup)
        .map((frame) => frame.keepContentsInPlace());
    });
    this.on({
      "object:moving": restore,
      "object:scaling": restore,
      "object:rotating": restore,
      "object:skewing": restore,
      "object:modified": () => { restore(); restoreContents = []; },
      "mouse:up": () => { restoreContents = []; },
    });
  }

  _checkTarget(object: FabricObject, pointer: Point) {
    if (object instanceof FrameGroup && !this.isDrawingMode) {
      return object.visible && object.evented && object.containsGuidePoint(pointer, true);
    }
    if (object.group instanceof FrameGroup &&
      (object.group === this.transformFrame || !object.group.containsGuidePoint(pointer))) return false;
    return super._checkTarget(object, pointer);
  }
}

export function transformLayer(object: FabricObject, change: () => void) {
  const keepInPlace = object instanceof FrameGroup ? object.keepContentsInPlace() : undefined;
  change();
  keepInPlace?.();
  object.setCoords();
}

export function containingFrame(object: FabricObject | undefined) {
  if (object instanceof FrameGroup) return object;
  return object?.group instanceof FrameGroup ? object.group : undefined;
}

export function frameChild(frame: FrameGroup, object: FabricObject, centered = true) {
  if (centered) {
    object.setPositionByOrigin(new Point(0, 0), "center", "center");
    util.sendObjectToPlane(object, frame.calcTransformMatrix());
  }
  frame.add(object);
  object.setCoords();
  frame.set({ dirty: true });
}

export async function addPhotoToFrame(canvas: Canvas, frame: FrameGroup, source: string, title: string) {
  const element = await util.loadImage(source);
  if (!canvas.getObjects().includes(frame)) return;
  const image = new ImageFrame(element, {
    originX: "center", originY: "center", strokeWidth: 0, frameHasPhoto: true, frameFullPhoto: true,
  });
  Object.assign(image, { layerId: crypto.randomUUID(), layerTitle: title, layerKind: "image" });
  frameChild(frame, image);
  image.resetFraming();
  canvas.setActiveObject(image);
}

export function upgradeImageFrames(canvas: Canvas) {
  canvas.getObjects().forEach((object, index) => {
    if (object instanceof FrameGroup) {
      object.forEachObject((child) => { if (child instanceof ImageFrame) child.restoreFullPhoto(); });
      return;
    }
    if (!(object instanceof ImageFrame)) return;
    const { width, height, frameGeometry, layerId, layerTitle, visible, selectable, evented, opacity } = object;
    const frame = new FrameGroup([], { width, height, frameVertices: frameGeometry.vertices, visible, selectable, evented, opacity });
    Object.assign(frame, { layerId, layerTitle, layerKind: "frame" });
    util.applyTransformToObject(frame, object.calcTransformMatrix());
    frame.setFrameShape(frameGeometry.shape);
    canvas.remove(object);
    canvas.insertAt(index, frame);
    if (object.frameHasPhoto) {
      object.frameGeometry = { shape: "rectangle" };
      Object.assign(object, { layerId: crypto.randomUUID(), layerTitle: "Foto del marco", layerKind: "image" });
      object.set({ visible: true, selectable: true, evented: true, opacity: 1, dirty: true });
      frameChild(frame, object, false);
      object.restoreFullPhoto();
    }
  });
}

export function createImageFrame(shape: FrameShape, points: FramePoint[]) {
  const left = Math.min(...points.map(({ x }) => x));
  const top = Math.min(...points.map(({ y }) => y));
  const width = Math.max(...points.map(({ x }) => x)) - left;
  const height = Math.max(...points.map(({ y }) => y)) - top;
  if (width < 20 || height < 20) return;
  const vertices = shape === "polygon"
    ? points.map(({ x, y }) => ({ x: (x - left) / width, y: (y - top) / height }))
    : undefined;
  if (vertices) {
    const area = vertices.reduce((sum, point, index) => {
      const next = vertices[(index + 1) % vertices.length];
      return sum + point.x * next.y - next.x * point.y;
    }, 0);
    if (vertices.length < 3 || Math.abs(area) < 0.02) return;
  }
  const frame = new FrameGroup([], {
    originX: "center", originY: "center", left: left + width / 2, top: top + height / 2,
    width, height, frameVertices: vertices,
  });
  frame.setFrameShape(shape);
  return frame;
}
