import { Canvas, FabricImage, FabricObject, Group, IText, Point, loadSVGFromString, util } from "fabric";
import { vectorMarkup, type FootballShape } from "./football-shapes";
import { HEIGHT, WIDTH, type Poster, type Scene } from "./documents";
import { FrameGroup, ImageFrame, frameChild } from "./image-frame";

interface TextStyle {
  value: string;
  font: string;
  size: number;
  weight: number;
  track: number;
  color: number[];
  transform: number[];
  italic?: boolean;
}

interface TemplateLayer {
  title: string;
  src: string;
  left: number;
  top: number;
  blend: string;
  text?: TextStyle;
}

export type TextAlignment = "left" | "center" | "right";

export type LayerKind = "text" | "image" | "shape" | "stroke" | "paint" | "frame";

declare module "fabric" {
  interface FabricObject {
    layerId?: string;
    layerTitle?: string;
    layerKind?: LayerKind;
    sourceText?: TextStyle;
    vectorId?: string;
    vectorColor?: string;
    regionFill?: string;
    photoFrame?: boolean;
  }

  interface SerializedObjectProps {
    vectorId?: string;
    vectorColor?: string;
    regionFill?: string;
    photoFrame?: boolean;
    layerId?: string;
    layerTitle?: string;
    layerKind?: LayerKind;
    sourceText?: TextStyle;
  }
}

FabricObject.customProperties = ["layerId", "layerTitle", "layerKind", "sourceText", "selectable", "evented", "contour", "personMask", "backgroundRemoved", "vectorId", "vectorColor", "regionFill", "photoFrame",
  "frameGeometry", "frameZoom", "frameOffset", "frameHasPhoto", "frameFullPhoto", "frameShapeId", "frameVertices"];

export function nameLayer(object: FabricObject, title: string, kind: LayerKind) {
  object.layerId = crypto.randomUUID();
  object.layerTitle = title;
  object.layerKind = kind;
  return object;
}

export function layerStack(canvas: Canvas, object: FabricObject) {
  return object.group instanceof FrameGroup ? object.group : canvas;
}

export function hasLayer(canvas: Canvas, object: FabricObject) {
  const stack = layerStack(canvas, object);
  return stack.getObjects().includes(object) && (!(stack instanceof FrameGroup) || canvas.getObjects().includes(stack));
}

export function layerWidth(object: FabricObject) {
  if (!(object.group instanceof FrameGroup)) return object.getScaledWidth();
  const [x, y] = object.calcTransformMatrix();
  return (object.width + object.strokeWidth) * Math.hypot(x, y);
}

export function layerFont(object: FabricObject) {
  if (object instanceof IText) return object.fontSize;
  return object.sourceText?.size;
}

export function layerFontFamily(object: FabricObject) {
  return object instanceof IText ? object.fontFamily : object.sourceText?.font;
}

export function layerTextAlignment(object: FabricObject): TextAlignment {
  if (object instanceof IText && (object.textAlign === "center" || object.textAlign === "right")) {
    return object.textAlign;
  }
  return "left";
}

export function layerText(object: FabricObject) {
  return object instanceof IText ? object.text : object.sourceText?.value;
}

function rgb(parts: number[]) {
  return "#" + parts.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("");
}

export function objectColor(object: FabricObject) {
  if (object.vectorColor) return object.vectorColor;
  if (object.sourceText) return rgb(object.sourceText.color);
  const value = object.layerKind === "stroke" || (object instanceof IText && !object.fill) ? object.stroke : object.fill;
  return typeof value === "string" && /^#[a-f0-9]{6}$/i.test(value) ? value : "#1749cf";
}

export function snapshot(canvas: Canvas): Scene {
  return canvas.toObject() as Scene;
}

export async function openPoster(canvas: Canvas, poster: Poster) {
  if (poster.scene) {
    const response = await fetch(poster.scene);
    if (!response.ok) throw new Error("No se pudo cargar la plantilla.");
    await canvas.loadFromJSON(await response.json() as Scene);
    return;
  }
  if (!poster.layers) {
    const image = await FabricImage.fromURL(poster.image);
    image.set({ originX: "left", originY: "top", left: 0, top: 0, scaleX: WIDTH / image.width, scaleY: HEIGHT / image.height });
    canvas.add(nameLayer(image, "Imagen base", "image"));
    return;
  }

  const response = await fetch(poster.layers);
  if (!response.ok) throw new Error("No se pudo cargar la plantilla.");
  const layers: TemplateLayer[] = await response.json();
  const objects = await Promise.all(layers.map(async (layer) => {
    const image = await FabricImage.fromURL(layer.src);
    const object = nameLayer(image, layer.title, layer.text ? "text" : "image");
    const locked = layer.title === "Fondo base" || layer.blend === "soft light";
    object.sourceText = layer.text;
    object.set({
      originX: "left", originY: "top", left: layer.left,
      top: layer.top,
      selectable: !locked,
      evented: !locked,
      globalCompositeOperation: layer.blend === "soft light" ? "soft-light" : "source-over",
    });
    return object;
  }));
  canvas.add(...objects);
}

export function addText(canvas: Canvas, color: string, frame?: FrameGroup) {
  const text = new IText("Tu texto", {
    originX: "left", originY: "top", left: 144, top: 155, fill: color, fontFamily: "Arial",
    fontSize: frame ? Math.max(12, Math.min(76, frame.width / 5)) : 76, fontWeight: 700,
  });
  nameLayer(text, "Tu texto", "text");
  if (frame) frameChild(frame, text);
  else canvas.add(text);
  canvas.setActiveObject(text);
}

export async function footballVector(canvas: Canvas, shape: FootballShape, color: string, previous?: FabricObject, frame?: FrameGroup) {
  const { objects, options } = await loadSVGFromString(vectorMarkup(shape, color));
  const children = objects.filter((object): object is FabricObject => object !== null);
  if (!children.length) throw new Error("No se pudo cargar la forma.");
  if ((previous && (!hasLayer(canvas, previous) || canvas.getActiveObject() !== previous)) ||
    (frame && !hasLayer(canvas, frame))) return;
  const vector = util.groupSVGElements(children, options);
  nameLayer(vector, shape.title, "shape");
  vector.vectorId = shape.id;
  vector.vectorColor = color;
  vector.scaleToWidth(previous?.getScaledWidth() ?? (frame ? Math.min(frame.width, frame.height) * 0.7 : 250));
  if (previous) {
    vector.layerId = previous.layerId;
    vector.set({
      angle: previous.angle, opacity: previous.opacity, flipX: previous.flipX, flipY: previous.flipY,
      globalCompositeOperation: previous.globalCompositeOperation,
    });
    vector.setPositionByOrigin(previous.getRelativeCenterPoint(), "center", "center");
    const stack = layerStack(canvas, previous);
    const index = stack.getObjects().indexOf(previous);
    if (stack instanceof FrameGroup) util.sendObjectToPlane(vector, stack.calcTransformMatrix());
    stack.remove(previous);
    stack.insertAt(index, vector);
  } else if (frame) {
    frameChild(frame, vector);
  } else {
    vector.setPositionByOrigin(new Point(WIDTH / 2, HEIGHT / 2), "center", "center");
    canvas.add(vector);
  }
  canvas.setActiveObject(vector);
}

export function recolorShape(object: FabricObject, color: string) {
  if (!object.vectorId && !(object instanceof Group)) {
    object.set({ fill: color });
    return;
  }
  function recolorPart(part: FabricObject) {
    if (part.regionFill !== undefined) return;
    if (part instanceof Group) {
      part.getObjects().forEach(recolorPart);
      part.set({ dirty: true });
    } else {
      if (part.stroke && part.stroke !== "none") part.set({ stroke: color });
      if (part.fill && part.fill !== "none" && part.fill !== "transparent") part.set({ fill: color });
    }
  }
  object.vectorColor = color;
  recolorPart(object);
}

export function reviseText(
  canvas: Canvas, object: FabricObject, value: string,
  options: { color?: string; size?: number; family?: string; alignment?: TextAlignment; outline?: boolean } = {},
) {
  const { color, size, family, alignment } = options;
  const outline = options.outline ?? (object instanceof IText && !object.fill && !!object.stroke);
  const ink = color ?? objectColor(object);
  const paint = outline
    ? { fill: null, stroke: ink, strokeWidth: Math.max(0.6, (size ?? layerFont(object) ?? 76) * 0.016) }
    : { fill: ink, stroke: null, strokeWidth: 1 };
  if (object instanceof IText) {
    object.set({ text: value, ...(outline || options.outline !== undefined ? paint : color ? { fill: color } : {}), ...(size ? { fontSize: size } : {}),
      ...(family ? { fontFamily: family } : {}), ...(alignment ? { textAlign: alignment } : {}) });
    object.layerTitle = value || "Texto";
    object.setCoords();
    return object;
  }
  const style = object.sourceText;
  if (!style) return object;
  const [a, b, , d] = style.transform;
  const angle = Math.atan2(b, a) * 180 / Math.PI;
  const text = new IText(value, {
    originX: "left", originY: "top", left: object.left,
    top: object.top - style.size * 0.12,
    angle: object.angle + angle,
    fontFamily: family ?? style.font,
    textAlign: alignment ?? "left",
    fontWeight: style.weight,
    fontStyle: style.italic ? "italic" : "normal",
    fontSize: size ?? style.size,
    ...paint,
    charSpacing: style.track,
    opacity: object.opacity,
    globalCompositeOperation: object.globalCompositeOperation,
  });
  text.scaleX = Math.hypot(a, b) * object.scaleX;
  text.scaleY = Math.hypot(b, d) * object.scaleY;
  const stack = layerStack(canvas, object);
  const index = stack.getObjects().indexOf(object);
  nameLayer(text, value || "Texto", "text").layerId = object.layerId;
  if (stack instanceof FrameGroup) util.sendObjectToPlane(text, stack.calcTransformMatrix());
  stack.remove(object);
  stack.insertAt(index, text);
  canvas.setActiveObject(text);
  return text;
}

export async function addImage(canvas: Canvas, source: string, title: string) {
  const image = await FabricImage.fromURL(source);
  const scale = Math.min(560 / image.width, 690 / image.height);
  image.set({ originX: "left", originY: "top", scaleX: scale, scaleY: scale, left: (WIDTH - image.width * scale) / 2, top: (HEIGHT - image.height * scale) / 2 });
  canvas.add(nameLayer(image, title, "image"));
  canvas.setActiveObject(image);
}

export async function replaceImage(canvas: Canvas, original: FabricObject, source: string) {
  if (original instanceof ImageFrame) {
    const photo = await util.loadImage(source);
    if (!hasLayer(canvas, original)) return;
    original.setPhoto(photo);
    canvas.requestRenderAll();
    return;
  }
  const image = await FabricImage.fromURL(source);
  if (original.photoFrame) {
    const naturalWidth = image.width;
    const naturalHeight = image.height;
    const factor = Math.max(original.width / naturalWidth, original.height / naturalHeight);
    const width = original.width / factor;
    const height = original.height / factor;
    const clipPath = await original.clipPath?.clone();
    image.set({ width, height, cropX: (naturalWidth - width) / 2, cropY: (naturalHeight - height) / 2, opacity: original.opacity });
    util.applyTransformToObject(image, original.calcTransformMatrix());
    image.set({ scaleX: image.scaleX * factor, scaleY: image.scaleY * factor });
    image.setPositionByOrigin(original.getCenterPoint(), "center", "center");
    if (clipPath instanceof FabricObject && !clipPath.absolutePositioned) {
      util.sendObjectToPlane(clipPath, original.calcTransformMatrix(), image.calcTransformMatrix());
    }
    image.set({ clipPath });
    image.photoFrame = true;
  } else {
    const width = original.getScaledWidth();
    const height = original.getScaledHeight();
    const scale = Math.min(width / image.width, height / image.height);
    image.set({
      originX: "left", originY: "top", left: original.left + (width - image.width * scale) / 2,
      top: original.top + (height - image.height * scale) / 2,
      scaleX: scale, scaleY: scale, angle: original.angle, opacity: original.opacity,
    });
  }
  const index = canvas.getObjects().indexOf(original);
  if (index < 0) return;
  nameLayer(image, original.layerTitle || "Foto", "image").layerId = original.layerId;
  canvas.remove(original);
  canvas.insertAt(index, image);
  canvas.setActiveObject(image);
}

export async function readImage(file: File) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 20 * 1024 * 1024) {
    throw new Error("Elige un archivo PNG, JPG o WebP de hasta 20 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 2300 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("El navegador no pudo abrir la imagen.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/webp", 0.92);
  } finally {
    bitmap.close();
  }
}


