import { classRegistry, FabricImage, FabricObject, type Canvas, type ImageProps, type SerializedImageProps } from "fabric";
import { ImageFrame } from "./image-frame";

export interface ContourStyle {
  mode: "silhouette" | "border";
  color: string;
  thickness: number;
  blur: number;
  opacity: number;
}

export const DEFAULT_CONTOUR: ContourStyle = {
  mode: "silhouette",
  color: "#ffffff",
  thickness: 12,
  blur: 0,
  opacity: 100,
};

const DIAGONAL = Math.SQRT2;

function drawing(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("El navegador no pudo preparar el contorno.");
  return { canvas, context };
}

function alphaDistance(data: Uint8ClampedArray, width: number, height: number) {
  const distances = new Float32Array(width * height);
  for (let i = 0; i < distances.length; i++) distances[i] = data[i * 4 + 3] >= 96 ? 0 : 1e6;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      distances[i] = Math.min(distances[i], distances[i - 1] + 1, distances[i - width] + 1,
        distances[i - width - 1] + DIAGONAL, distances[i - width + 1] + DIAGONAL);
    }
  }
  for (let y = height - 2; y >= 1; y--) {
    for (let x = width - 2; x >= 1; x--) {
      const i = y * width + x;
      distances[i] = Math.min(distances[i], distances[i + 1] + 1, distances[i + width] + 1,
        distances[i + width + 1] + DIAGONAL, distances[i + width - 1] + DIAGONAL);
    }
  }
  return distances;
}

declare module "fabric" {
  interface SerializedObjectProps {
    contour?: ContourStyle;
    personMask?: string;
  }
}

type ContourOptions = Partial<ImageProps> & { contour?: ContourStyle; personMask?: string };

export class ContourImage extends FabricImage {
  static type = "EstrellaContourImage";
  contour?: ContourStyle;
  personMask?: string;
  declare backgroundRemoved?: boolean;
  private maskElement?: HTMLImageElement;
  private cutout?: HTMLCanvasElement;
  private halo?: { key: string; canvas: HTMLCanvasElement; pad: number; ratio: number };

  constructor(element: Parameters<typeof FabricImage.prototype.setElement>[0], options: ContourOptions = {}) {
    super(element, options);
    this.contour = options.contour;
    if (options.personMask) {
      this.personMask = options.personMask;
      const mask = new Image();
      this.maskElement = mask;
      mask.src = options.personMask;
    }
  }

  static async fromObject<T extends Partial<SerializedImageProps>>(object: T, options?: { signal?: AbortSignal }) {
    const instance = await super.fromObject(object, options) as ContourImage;
    await instance.maskElement?.decode();
    return instance;
  }

  async setPersonMask(source: string) {
    const mask = new Image();
    mask.src = source;
    await mask.decode();
    this.personMask = source;
    this.maskElement = mask;
    this.cutout = undefined;
    this.halo = undefined;
  }

  sample(limit = 750) {
    const scale = Math.min(1, limit / Math.max(this.width, this.height, 1));
    const { canvas, context } = drawing(this.width * scale, this.height * scale);
    const source = this.getElement();
    context.drawImage(source, this.cropX, this.cropY, this.width, this.height, 0, 0, canvas.width, canvas.height);
    return { canvas, context };
  }

  hasTransparency() {
    const { canvas, context } = this.sample(80);
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparent = 0;
    for (let index = 3; index < data.length; index += 4) {
      if (data[index] < 160) transparent++;
    }
    return transparent > data.length * 0.002;
  }

  private getCutout() {
    if (!this.maskElement?.complete || !this.maskElement.naturalWidth) return undefined;
    if (!this.cutout) {
      const { canvas, context } = this.sample(2300);
      context.globalCompositeOperation = "destination-in";
      context.drawImage(this.maskElement, 0, 0, canvas.width, canvas.height);
      this.cutout = canvas;
    }
    return this.cutout;
  }

  private contourBitmap(style: ContourStyle, cutout?: HTMLCanvasElement) {
    const objectScale = this.getObjectScaling();
    const scale = Math.max(0.04, Math.round(Math.sqrt(Math.abs(objectScale.x * objectScale.y)) * 100) / 100);
    const key = JSON.stringify([style.mode, style.color, style.thickness, style.blur, scale, this.width, this.height]);
    if (this.halo?.key === key) return this.halo;
    const spread = (style.thickness + style.blur * 3 + 3) / scale;
    const ratio = Math.min(1, 660 / (Math.max(this.width, this.height) + spread * 2));
    const pad = Math.max(2, Math.ceil(spread * ratio));
    const width = Math.ceil(this.width * ratio);
    const height = Math.ceil(this.height * ratio);
    const { canvas, context } = drawing(width + pad * 2, height + pad * 2);
    if (style.mode === "border") {
      context.fillRect(pad, pad, width, height);
    } else {
      const source = cutout ?? this.getElement();
      const sourceX = cutout ? 0 : this.cropX;
      const sourceY = cutout ? 0 : this.cropY;
      context.drawImage(source, sourceX, sourceY, cutout?.width ?? this.width, cutout?.height ?? this.height,
        pad, pad, width, height);
    }
    const rgba = context.getImageData(0, 0, canvas.width, canvas.height);
    const distance = alphaDistance(rgba.data, canvas.width, canvas.height);
    const radius = style.thickness * ratio / scale;
    const rgb = parseInt(style.color.slice(1), 16);
    for (let i = 0; i < distance.length; i++) {
      const j = i * 4;
      rgba.data[j] = (rgb >> 16) & 255;
      rgba.data[j + 1] = (rgb >> 8) & 255;
      rgba.data[j + 2] = rgb & 255;
      rgba.data[j + 3] = 255 * Math.min(1, Math.max(0, radius + 0.5 - distance[i]));
    }
    context.putImageData(rgba, 0, 0);
    const feather = style.blur * ratio / scale;
    if (feather < 0.2) {
      this.halo = { key, canvas, pad, ratio };
    } else {
      const soft = drawing(canvas.width, canvas.height);
      soft.context.filter = "blur(" + feather + "px)";
      soft.context.drawImage(canvas, 0, 0);
      this.halo = { key, canvas: soft.canvas, pad, ratio };
    }
    return this.halo;
  }

  _render(context: CanvasRenderingContext2D) {
    if ((!this.contour && !this.backgroundRemoved) || this.width <= 0 || this.height <= 0) {
      super._render(context);
      return;
    }
    const cutout = this.backgroundRemoved || this.contour?.mode === "silhouette" ? this.getCutout() : undefined;
    if (this.contour && this.contour.opacity > 0) {
      const { canvas, pad, ratio } = this.contourBitmap(this.contour, cutout);
      context.save();
      context.globalAlpha *= this.contour.opacity / 100;
      context.drawImage(canvas, -this.width / 2 - pad / ratio, -this.height / 2 - pad / ratio,
        canvas.width / ratio, canvas.height / ratio);
      context.restore();
    }
    if (cutout) context.drawImage(cutout, -this.width / 2, -this.height / 2, this.width, this.height);
    else super._render(context);
  }
}

classRegistry.setClass(ContourImage);

export async function prepareContour(object: FabricObject): Promise<ContourImage | null> {
  if (object instanceof ContourImage) return object;
  if (!(object instanceof FabricImage) || object instanceof ImageFrame || object.layerKind !== "image" || !object.selectable) return null;
  return ContourImage.fromObject(object.toObject());
}

export function applyContourLayer(canvas: Canvas, original: FabricObject, image: ContourImage) {
  if (original === image) return;
  const index = canvas.getObjects().indexOf(original);
  if (index < 0) return;
  canvas.remove(original);
  canvas.insertAt(index, image);
  canvas.setActiveObject(image);
}

