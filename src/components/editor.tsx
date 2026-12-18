"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Canvas, FabricObject, IText, Path, PencilBrush, Rect, util, type Point } from "fabric";
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowLeft, ArrowUp, Copy, Download, Eraser, Eye, EyeOff, FolderOpen, ImagePlus, Layers3,
  WandSparkles, Lock, Minus, MousePointer2, PaintBucket, Pencil, PersonStanding, Plus, Redo2, RotateCcw, RotateCw, Save, Scan, Shapes, Square, Trash2, Type, Unlock, Undo2,
} from "lucide-react";
import {
  addImage, addText, footballVector, recolorShape, layerFont, layerFontFamily, layerText, layerTextAlignment, nameLayer, objectColor, openPoster, readImage, replaceImage,
  hasLayer, layerStack, layerWidth, reviseText, snapshot, type LayerKind, type TextAlignment,
} from "@/lib/canvas";
import { ContourImage, applyContourLayer, DEFAULT_CONTOUR, prepareContour, type ContourStyle } from "@/lib/contour-image";
import { ContentPanel } from "./content-panel";
import { ContourToolbar } from "./contour-toolbar";
import { ShapesPicker, type ShapeIntent } from "./shapes-picker";
import type { FootballShape } from "@/lib/football-shapes";
import { addPaintLayer, EraserBrush, eraseStroke, fillPaintLayer, fillPoster, fillShape, isPaintLayer } from "@/lib/paint";
import { addPhotoToFrame, containingFrame, createImageFrame, FRAME_SHAPES, FrameCanvas, FrameGroup, ImageFrame, frameChild, transformLayer,
  upgradeImageFrames, type FramePoint, type FrameShape } from "@/lib/image-frame";
import { ImageFrameGuide, ImageFrameOverlay, ImageFrameToolbar, type FrameMode } from "./image-frame-tools";
import { HEIGHT, WIDTH, saveDraft, savePoster, type Draft, type EditorSource, type Resource, type Scene } from "@/lib/documents";

type Tool = "select" | "brush" | "fill" | "eraser" | "wand" | "contour" | "shapes" | "frame";
type LayerRow = { id: string; title: string; kind: LayerKind; visible: boolean; locked: boolean; depth: number; unavailable: boolean };
const HISTORY_SIZE = 30;
const INITIAL_COLOR = "#1749cf";
const TEXT_ALIGNMENTS = [
  { value: "left", label: "Alinear a la izquierda", icon: AlignLeft },
  { value: "center", label: "Centrar texto", icon: AlignCenter },
  { value: "right", label: "Alinear a la derecha", icon: AlignRight },
] as const;
const FONTS = [
  "Agency FB",
  "Algerian",
  "Arial",
  "Arial Black",
  "Arial Narrow",
  "Bahnschrift",
  "Baskerville Old Face",
  "Bauhaus 93",
  "Bell MT",
  "Berlin Sans FB",
  "Bernard MT Condensed",
  "Blackadder ITC",
  "Bodoni MT",
  "Book Antiqua",
  "Bookman Old Style",
  "Bradley Hand ITC",
  "Broadway",
  "Brush Script MT",
  "Calibri",
  "Calisto MT",
  "Cambria",
  "Candara",
  "Castellar",
  "Centaur",
  "Century Gothic",
  "Century Schoolbook",
  "Chiller",
  "Consolas",
  "Cooper Black",
  "Courier New",
  "Elephant",
  "Engravers MT",
  "Felix Titling",
  "Forte",
  "Franklin Gothic Heavy",
  "Garamond",
  "Georgia",
  "Gill Sans MT",
  "Goudy Stout",
  "Haettenschweiler",
  "Impact",
  "Lucida Handwriting",
  "Magneto",
  "Mistral",
  "Niagara Solid",
  "Onyx",
  "Playbill",
  "Ravie",
  "Rockwell",
  "Segoe Script",
  "Segoe UI",
  "Showcard Gothic",
  "Snap ITC",
  "Stencil",
  "Tahoma",
  "Times New Roman",
  "Trebuchet MS",
  "Tw Cen MT",
  "Verdana",
  "Wide Latin"
];

function label(source: EditorSource) {
  if (source.kind === "draft") return source.draft.title;
  if (source.kind === "poster") return source.saved?.title ?? source.poster.title;
  return "Póster sin título";
}

function layerRows(objects: FabricObject[], depth = 0, unavailable = false): LayerRow[] {
  return [...objects].reverse().flatMap((object) => {
    const row: LayerRow = {
      id: object.layerId ?? "", title: object.layerTitle ?? "Capa", kind: object.layerKind ?? "image",
      visible: object.visible, locked: !object.selectable, depth, unavailable,
    };
    return object instanceof FrameGroup
      ? [row, ...layerRows(object.getObjects(), depth + 1, unavailable || row.locked || !row.visible)]
      : [row];
  });
}

export function Editor({ source, resources, onClose, onSaved }: {
  source: EditorSource;
  resources: Resource[];
  onClose: () => void;
  onSaved: (draft: Draft, gallery: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const replacement = useRef<HTMLInputElement>(null);
  const api = useRef<Canvas | null>(null);
  const initialId = source.kind === "draft" ? source.draft.id : undefined;
  const id = useRef(initialId ?? "");
  const sharedId = useRef(source.kind === "poster" ? source.poster.id : undefined);
  const baseVersion = useRef(source.kind === "poster" ? source.saved?.updated ?? null : null);
  const title = useRef(label(source));
  const [titleValue, setTitleValue] = useState(title.current);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("Preparando lienzo…");
  const [error, setError] = useState("");
  const [layers, setLayers] = useState<LayerRow[]>([]);
  const [selected, setSelected] = useState<string>();
  const [quickPosition, setQuickPosition] = useState<{ left: number; top: number; width: number }>();
  const [properties, setProperties] = useState<{ value?: string; family?: string; alignment: TextAlignment; opacity: number; color: string }>();
  const [textValue, setTextValue] = useState("");
  const [fontValue, setFontValue] = useState(76);
  const textEdits = useRef<{ object: FabricObject; value?: string; size?: number }>(undefined);
  const [widthValue, setWidthValue] = useState(0);
  const [tool, setTool] = useState<Tool>("select");
  const [frameShape, setFrameShape] = useState<FrameShape>("rectangle");
  const [frameMode, setFrameMode] = useState<FrameMode>();
  const [framePoints, setFramePoints] = useState<FramePoint[]>([]);
  const frameTarget = useRef<FabricObject>(undefined);
  const [color, setColor] = useState(INITIAL_COLOR);
  const [brush, setBrush] = useState(18);
  const [eraserWidth, setEraserWidth] = useState(36);
  const paintGesture = useRef<{ tool: "fill" | "eraser" | "brush"; point: Point; target?: FabricObject }>(undefined);
  const [shapePicker, setShapePicker] = useState<ShapeIntent | null>(null);
  const [contourBusy, setContourBusy] = useState(false);
  const contourRequest = useRef(0);
  const [contentOpen, setContentOpen] = useState(false);
  const [panel, setPanel] = useState<"layers" | "resources">("layers");
  const [historyView, setHistoryView] = useState({ undo: false, redo: false });
  const [percent, setPercent] = useState(0);
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const history = useRef<{ entries: string[]; at: number }>({ entries: [], at: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const saving = useRef(false);
  const [recovered, setRecovered] = useState(false);
  const working = useRef(false);
  const fitScale = useRef(1);
  const zoomFactor = useRef(1);
  const writeQueue = useRef<Promise<unknown>>(Promise.resolve());
  const onSavedRef = useRef(onSaved);
  useEffect(() => { onSavedRef.current = onSaved; }, [onSaved]);

  const report = useCallback((message: unknown) => {
    setError(message instanceof Error ? message.message : "No se pudo completar la acción.");
  }, []);

  const positionQuickTools = useCallback(() => {
    const object = api.current?.getActiveObject();
    const area = viewport.current;
    const poster = host.current;
    if (!object?.layerId || !object.selectable || !area || !poster || (object instanceof IText && object.isEditing)) {
      setQuickPosition(undefined);
      return;
    }
    const view = area.getBoundingClientRect();
    const canvas = poster.getBoundingClientRect();
    const scaleX = canvas.width / WIDTH;
    const scaleY = canvas.height / HEIGHT;
    if (object instanceof FrameGroup && scaleX > 0) object.setHandleScale(scaleX, WIDTH, HEIGHT);
    const bounds = object.getBoundingRect();
    const left = Math.max(0, view.left - canvas.left);
    const right = Math.min(canvas.width, view.left + area.clientWidth - canvas.left);
    const top = Math.max(0, view.top - canvas.top);
    const bottom = Math.min(canvas.height, view.top + area.clientHeight - canvas.top);
    const objectLeft = Math.max(left, bounds.left * scaleX);
    const objectRight = Math.min(right, (bounds.left + bounds.width) * scaleX);
    const objectTop = Math.max(top, bounds.top * scaleY);
    const objectBottom = Math.min(bottom, (bounds.top + bounds.height) * scaleY);
    const width = Math.min(object.layerKind === "text" ? 254 : 148, right - left - 12);
    const height = 38;
    if (objectLeft >= objectRight || objectTop >= objectBottom || width < 148 || bottom - top < height + 12) {
      setQuickPosition(undefined);
      return;
    }
    const above = objectTop - height - Math.max(16, 40 * scaleY + 10);
    const below = objectBottom + 10;
    setQuickPosition({
      left: Math.min(right - width - 6, Math.max(left + 6, (objectLeft + objectRight - width) / 2)),
      top: above >= top + 6 ? above : below + height <= bottom - 6 ? below : bottom - height - 6,
      width,
    });
  }, []);

  const refresh = useCallback(() => {
    const canvas = api.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    setLayers(layerRows(canvas.getObjects()));
    setSelected(active?.layerId);
    positionQuickTools();
    if (textEdits.current?.object !== active) textEdits.current = undefined;
    if (!active) {
      setProperties(undefined);
      return;
    }
    const value = layerText(active);
    const size = layerFont(active);
    setTextValue(textEdits.current?.value ?? value ?? "");
    setFontValue(textEdits.current?.size ?? Math.round(size ?? 76));
    setWidthValue(Math.round(layerWidth(active)));
    setProperties({ value, family: layerFontFamily(active), alignment: layerTextAlignment(active), opacity: active.opacity, color: objectColor(active) });
  }, [positionQuickTools]);

  const saveNow = useCallback(async (force = false) => {
    clearTimeout(timer.current);
    const canvas = api.current;
    if (!canvas) return true;
    if (working.current) return false;
    if (!dirty.current && !force) return writeQueue.current.then(() => true, () => false);
    try {
      const draft: Draft = {
        schema: 1,
        id: "",
        title: title.current.trim() || "Póster sin título",
        updated: Date.now(),
        scene: snapshot(canvas),
        thumbnail: canvas.toDataURL({ format: "jpeg", multiplier: 0.22, quality: 0.77 }),
      };
      setStatus("Guardando…");
      dirty.current = false;
      saving.current = true;
      const pending = writeQueue.current.catch(() => undefined).then(async () => {
        const posterId = sharedId.current;
        let problem: unknown;
        if (posterId) {
          try {
            const saved = await savePoster({ ...draft, id: posterId }, baseVersion.current);
            baseVersion.current = saved.updated;
            return { saved, gallery: true };
          } catch (error) {
            problem = error;
          }
        }
        if (!id.current) id.current = crypto.randomUUID();
        const saved = { ...draft, id: id.current };
        await saveDraft(saved);
        if (posterId) {
          sharedId.current = undefined;
          setRecovered(true);
          const message = problem instanceof Error ? problem.message : "No se pudo actualizar el póster de la galería.";
          setError(message + " Tus cambios quedaron en Mis borradores en este navegador.");
        }
        return { saved, gallery: false };
      });
      writeQueue.current = pending;
      const { saved, gallery } = await pending;
      if (!dirty.current && writeQueue.current === pending) {
        setStatus(gallery ? "Guardado en la galería" : "Guardado en este equipo");
        onSavedRef.current(saved, gallery);
      }
      if (writeQueue.current === pending) saving.current = false;
      return true;
    } catch (problem) {
      dirty.current = true;
      saving.current = false;
      setStatus("Guardado pendiente");
      report(problem);
      return false;
    }
  }, [report]);

  const queueSave = useCallback(() => {
    dirty.current = true;
    setStatus("Cambios pendientes");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void saveNow(), 650);
  }, [saveNow]);

  const reflectHistory = useCallback(() => {
    const state = history.current;
    setHistoryView({ undo: state.at > 0, redo: state.at + 1 < state.entries.length });
  }, []);

  const commit = useCallback(() => {
    const canvas = api.current;
    if (!canvas || working.current) return;
    const next = JSON.stringify(snapshot(canvas));
    const state = history.current;
    if (state.entries[state.at] !== next) {
      state.entries = [...state.entries.slice(0, state.at + 1), next].slice(-HISTORY_SIZE);
      state.at = state.entries.length - 1;
      reflectHistory();
      queueSave();
    }
    canvas.requestRenderAll();
    refresh();
  }, [queueSave, reflectHistory, refresh]);

  const travel = useCallback(async (offset: number) => {
    const canvas = api.current;
    const state = history.current;
    const at = state.at + offset;
    if (!canvas || working.current || !state.entries[at]) return;
    setFrameMode(undefined);
    working.current = true;
    setStatus("Restaurando cambios…");
    try {
      canvas.discardActiveObject();
      await canvas.loadFromJSON(JSON.parse(state.entries[at]) as Scene);
      state.at = at;
      canvas.requestRenderAll();
      refresh();
      reflectHistory();
      queueSave();
    } catch (problem) {
      setStatus("No se pudieron restaurar los cambios");
      report(problem);
    } finally {
      working.current = false;
    }
  }, [queueSave, reflectHistory, refresh, report]);

  const setCanvasScale = useCallback(() => {
    const canvas = api.current;
    const area = viewport.current;
    if (!canvas || !area) return;
    const margin = area.clientWidth < 620 ? 28 : 64;
    fitScale.current = Math.max(0.08, Math.min(1, (area.clientWidth - margin) / WIDTH, (area.clientHeight - margin) / HEIGHT));
    const scale = fitScale.current * zoomFactor.current;
    canvas.setDimensions({ width: Math.round(WIDTH * scale), height: Math.round(HEIGHT * scale) }, { cssOnly: true });
    canvas.calcOffset();
    setPercent(Math.round(100 * scale));
    positionQuickTools();
  }, [positionQuickTools]);

  useEffect(() => {
    const parent = host.current;
    const area = viewport.current;
    if (!parent || !area) return;
    let alive = true;
    const mount = document.createElement("div");
    const element = document.createElement("canvas");
    mount.append(element);
    parent.append(mount);
    const canvas = new FrameCanvas(element, {
      width: WIDTH, height: HEIGHT, backgroundColor: "#f5f6fa", preserveObjectStacking: true,
      perPixelTargetFind: true,
      selectionColor: "rgba(126,169,255,.22)", selectionBorderColor: "#86a8ff",
    });
    api.current = canvas;
    const observer = new ResizeObserver(setCanvasScale);
    observer.observe(area);
    setCanvasScale();

    canvas.on("selection:created", refresh);
    canvas.on("selection:updated", refresh);
    canvas.on("selection:cleared", refresh);
    canvas.on("object:modified", commit);
    const hideQuickTools = () => setQuickPosition(undefined);
    canvas.on("object:moving", hideQuickTools);
    canvas.on("object:scaling", hideQuickTools);
    canvas.on("object:rotating", hideQuickTools);
    canvas.on("text:editing:entered", hideQuickTools);
    canvas.on("text:editing:exited", positionQuickTools);
    canvas.on("mouse:up", positionQuickTools);
    canvas.on("text:changed", ({ target }) => {
      if (target instanceof IText) {
        target.layerTitle = target.text || "Texto";
        if (textEdits.current?.object === target) textEdits.current.value = undefined;
      }
      commit();
    });
    canvas.on("path:created", ({ path }) => {
      const gesture = paintGesture.current;
      if (gesture?.tool === "eraser") {
        canvas.remove(path);
        const target = gesture.target;
        if (path instanceof Path && target?.layerId && target.selectable && hasLayer(canvas, target)) {
          eraseStroke(target, path);
          canvas.setActiveObject(target);
          commit();
        }
        return;
      }
      if (gesture?.tool === "brush" && isPaintLayer(gesture.target) && canvas.getObjects().includes(gesture.target)) {
        canvas.remove(path);
        gesture.target.add(path);
        canvas.setActiveObject(gesture.target);
        commit();
        return;
      }
      nameLayer(path, "Trazo de pincel", "stroke");
      const frame = gesture?.tool === "brush" ? containingFrame(gesture.target) : undefined;
      if (frame && hasLayer(canvas, frame)) {
        canvas.remove(path);
        frameChild(frame, path, false);
        canvas.setActiveObject(path);
      }
      commit();
    });

    async function initialize() {
      working.current = true;
      try {
        if (source.kind === "draft") await canvas.loadFromJSON(source.draft.scene);
        if (source.kind === "poster") {
          if (source.saved) await canvas.loadFromJSON(source.saved.scene);
          else await openPoster(canvas, source.poster);
        }
        if (!alive) return;
        upgradeImageFrames(canvas);
        canvas.requestRenderAll();
        history.current = { entries: [JSON.stringify(snapshot(canvas))], at: 0 };
        reflectHistory();
        refresh();
        setReady(true);
        setStatus(source.kind === "draft" ? "Guardado en este equipo" :
          source.kind === "poster" && source.saved ? "Guardado en la galería" : "Borrador nuevo");
      } catch (problem) {
        if (alive) {
          report(problem);
          setStatus("Falló la carga");
        }
      } finally {
        if (alive) working.current = false;
      }
    }
    void initialize();
    return () => {
      alive = false;
      clearTimeout(timer.current);
      observer.disconnect();
      api.current = null;
      mount.remove();
      void canvas.dispose();
    };
  }, [commit, positionQuickTools, reflectHistory, refresh, report, setCanvasScale, source]);

  useEffect(() => {
    const canvas = api.current;
    if (!canvas || !ready) return;
    const drawing = tool === "brush" || tool === "eraser" || tool === "fill";
    canvas.isDrawingMode = drawing;
    canvas.freeDrawingCursor = tool === "fill" ? "cell" : "crosshair";
    if (tool === "fill") {
      canvas.freeDrawingBrush = undefined;
    } else if (tool === "brush" || tool === "eraser") {
      const pencil = tool === "eraser" ? new EraserBrush(canvas) : new PencilBrush(canvas);
      pencil.width = tool === "eraser" ? eraserWidth : brush;
      pencil.color = tool === "eraser" ? "#ffa4b599" : color;
      pencil.limitedToCanvasSize = true;
      canvas.freeDrawingBrush = pencil;
    }
    if (!drawing) return;
    const down = canvas.on("mouse:down:before", ({ e, target, scenePoint }) => {
      if (("button" in e && e.button !== 0) || working.current) return;
      paintGesture.current = {
        tool, point: scenePoint,
        target: canvas.getActiveObject() ?? (tool === "eraser" && target?.selectable ? target : undefined),
      };
    });
    const up = canvas.on("mouse:up", () => {
      const gesture = paintGesture.current;
      paintGesture.current = undefined;
      if (!gesture || gesture.tool !== "fill") return;
      const { target, point } = gesture;
      if (point.x < 0 || point.x >= WIDTH || point.y < 0 || point.y >= HEIGHT) return;
      try {
        setError("");
        if (!target) {
          fillPoster(canvas, color);
        } else if (isPaintLayer(target)) {
          fillPaintLayer(target, color);
          canvas.setActiveObject(target);
        } else if (target instanceof FrameGroup) {
          const fill = new Rect({ width: target.width, height: target.height, fill: color, strokeWidth: 0 });
          frameChild(target, nameLayer(fill, "Relleno", "shape"));
          canvas.setActiveObject(fill);
        } else if (target.layerId && target.selectable && target.layerKind === "shape") {
          const filled = fillShape(canvas, target, point, color);
          canvas.setActiveObject(filled ?? target);
          if (!filled) setError("Haz clic dentro de una zona cerrada del vector.");
        } else {
          canvas.setActiveObject(target);
          setError("Selecciona una forma o una capa de dibujo para rellenarla.");
        }
        commit();
      } catch (problem) {
        if (target && hasLayer(canvas, target)) canvas.setActiveObject(target);
        report(problem);
      }
    });
    return () => {
      down();
      up();
      paintGesture.current = undefined;
    };
  }, [tool, color, brush, eraserWidth, ready, commit, report]);

  useEffect(() => {
    const canvas = api.current;
    if (!canvas || !ready || (tool !== "select" && tool !== "shapes" && tool !== "contour" && tool !== "wand" && tool !== "frame")) return;
    return canvas.on("mouse:down", ({ target }) => {
      if (!target?.selectable || !target.layerId) return;
      if (canvas instanceof FrameCanvas && target === canvas.transformFrame) return;
      if ((tool === "select" || tool === "frame") && (target instanceof FrameGroup || target instanceof ImageFrame) &&
        canvas.getActiveObject() === target) {
        setTool("frame");
        setFrameMode(target instanceof FrameGroup ? "transform" : "guide");
        return;
      }
      if (tool === "select") return;
      const compatible = tool === "shapes" ? target.layerKind === "shape" :
        (tool === "contour" || tool === "wand") ? target.layerKind === "image" && !(target instanceof ImageFrame) :
          target instanceof FrameGroup || target instanceof ImageFrame;
      if (!compatible) {
        setTool("select");
        setShapePicker(null);
      }
    });
  }, [ready, tool]);

  useEffect(() => {
    if (tool !== "frame") setFrameMode(undefined);
  }, [tool]);

  const remove = useCallback(() => {
    const canvas = api.current;
    const object = canvas?.getActiveObject();
    if (!canvas || !object || !object.selectable) return;
    const targets = canvas.getActiveObjects();
    canvas.discardActiveObject();
    targets.forEach((target) => layerStack(canvas, target).remove(target));
    commit();
  }, [commit]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable=true]")) return;
      const active = api.current?.getActiveObject();
      if (active instanceof IText && active.isEditing) return;
      if (frameMode && event.key === "Escape") {
        setFrameMode(undefined);
        setFramePoints([]);
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        void travel(event.shiftKey ? 1 : -1);
      } else if (event.key === "Delete" || event.key === "Backspace") {
        if (active) event.preventDefault();
        remove();
      } else if ((!frameMode || frameMode === "transform") && active?.selectable &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        transformLayer(active, () => {
          active.left += event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
          active.top += event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        });
        commit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commit, frameMode, remove, travel]);


  const setContourMode = useCallback(async (mode: ContourStyle["mode"] | "wand") => {
    const canvas = api.current;
    const original = canvas?.getActiveObject();
    if (!canvas || !original || original instanceof ImageFrame || original.layerKind !== "image" || !original.selectable) return;
    const request = ++contourRequest.current;
    const isCurrent = () => request === contourRequest.current && api.current === canvas &&
      canvas.getActiveObject() === original;
    setContourBusy(true);
    try {
      const image = await prepareContour(original);
      if (!image || !isCurrent()) return;
      if (mode === "wand") {
        setError("");
        if (!image.personMask) {
          const { detectPersonMask } = await import("@/lib/person-mask");
          if (!isCurrent()) return;
          const mask = await detectPersonMask(image.sample(1024).canvas);
          if (!isCurrent()) return;
          if (!mask) {
            setError("No se detectó una persona. Prueba con una foto donde se vea más grande.");
            return;
          }
          await image.setPersonMask(mask);
          if (!isCurrent()) return;
        }
        image.backgroundRemoved = true;
        image.dirty = true;
        applyContourLayer(canvas, original, image);
        commit();
        return;
      }
      let appliedMode = mode;
      if (mode === "silhouette" && !image.personMask && !image.hasTransparency()) {
        try {
          const { detectPersonMask } = await import("@/lib/person-mask");
          if (!isCurrent()) return;
          const mask = await detectPersonMask(image.sample(680).canvas);
          if (!isCurrent()) return;
          if (mask) await image.setPersonMask(mask);
          else appliedMode = "border";
        } catch {
          if (!isCurrent()) return;
          appliedMode = "border";
        }
        if (appliedMode === "border") setError("No se pudo separar a la persona del fondo. Se aplicó el borde de la foto.");
      }
      if (!isCurrent()) return;
      image.contour = { ...(image.contour ?? DEFAULT_CONTOUR), mode: appliedMode };
      applyContourLayer(canvas, original, image);
      commit();
    } catch (problem) {
      if (isCurrent()) report(problem);
    } finally {
      if (request === contourRequest.current) setContourBusy(false);
    }
  }, [commit, report]);

  useEffect(() => {
    const object = api.current?.getActiveObject();
    setContourBusy(false);
    if (tool === "contour" && selected && object?.layerKind === "image" && !(object instanceof ImageFrame) &&
      !(object instanceof ContourImage && object.contour)) {
      void setContourMode("silhouette");
    }
    return () => { contourRequest.current++; };
  }, [selected, setContourMode, tool]);

  function restoreBackground() {
    const image = api.current?.getActiveObject();
    if (!(image instanceof ContourImage)) return;
    image.backgroundRemoved = false;
    if (image.contour?.mode === "silhouette") image.contour = undefined;
    image.dirty = true;
    commit();
  }

  function changeContour(changes: Partial<ContourStyle>) {
    const object = api.current?.getActiveObject();
    if (!(object instanceof ContourImage) || !object.contour) return;
    object.contour = { ...object.contour, ...changes };
    commit();
  }

  function removeContour() {
    const object = api.current?.getActiveObject();
    if (!(object instanceof ContourImage)) return;
    object.contour = undefined;
    setTool("select");
    commit();
  }

  function byId(layerId: string) {
    return api.current?.getObjects().flatMap((object) => object instanceof FrameGroup
      ? [object, ...object.getObjects()] : [object]).find((object) => object.layerId === layerId);
  }

  function selectLayer(layerId: string) {
    const object = byId(layerId);
    const canvas = api.current;
    const frame = containingFrame(object);
    if (!object || !canvas || !object.visible || !object.selectable || (frame && (!frame.visible || !frame.selectable))) return;
    const showGuide = (tool === "select" || tool === "frame") && frame &&
      (object instanceof FrameGroup || object instanceof ImageFrame);
    setFrameMode(showGuide ? (object instanceof FrameGroup ? "transform" : "guide") : undefined);
    if (showGuide) setTool("frame");
    else if (tool !== "fill" && tool !== "eraser" && !(tool === "brush" && (isPaintLayer(object) || frame)) &&
      !(tool === "frame" && object instanceof FrameGroup) &&
      ((tool !== "contour" && tool !== "wand") || object.layerKind !== "image" || object instanceof ImageFrame)) {
      setTool("select");
    }
    canvas.setActiveObject(object);
    canvas.requestRenderAll();
    refresh();
  }

  function createLayer() {
    const canvas = api.current;
    if (!canvas || !ready || working.current) return;
    if (tool !== "brush" && tool !== "fill" && tool !== "eraser") setTool("select");
    addPaintLayer(canvas);
    commit();
  }

  function toggleLayer(layer: LayerRow, property: "visible" | "locked") {
    const object = byId(layer.id);
    const canvas = api.current;
    if (!object || !canvas) return;
    if (property === "visible") object.set({ visible: !object.visible });
    else object.set({ selectable: !object.selectable, evented: !object.evented });
    const active = canvas.getActiveObject();
    if ((!object.visible || !object.selectable) && (active === object || active?.group === object)) canvas.discardActiveObject();
    object.group?.set({ dirty: true });
    commit();
  }

  function moveLayer(offset: number) {
    const canvas = api.current;
    const object = canvas?.getActiveObject();
    if (!canvas || !object) return;
    const stack = layerStack(canvas, object);
    const objects = stack.getObjects();
    const pending = objects.indexOf(object) + offset;
    if (pending < 0 || pending >= objects.length) return;
    stack.moveObjectTo(object, pending);
    commit();
  }

  async function duplicate() {
    const canvas = api.current;
    const object = canvas?.getActiveObject();
    if (!canvas || !object) return;
    try {
      const copy = await object.clone();
      if (!hasLayer(canvas, object)) return;
      copy.layerId = crypto.randomUUID();
      if (copy instanceof FrameGroup) copy.forEachObject((part) => { part.layerId = crypto.randomUUID(); });
      copy.layerTitle = (object.layerTitle ?? "Capa") + " · copia";
      copy.set({ left: object.left + 30, top: object.top + 30 });
      const stack = layerStack(canvas, object);
      if (stack instanceof FrameGroup) util.sendObjectToPlane(copy, stack.calcTransformMatrix());
      stack.insertAt(stack.getObjects().indexOf(object) + 1, copy);
      canvas.setActiveObject(copy);
      commit();
    } catch (problem) { report(problem); }
  }

  async function imageAction(src: string, title: string, replace = false, target?: FabricObject) {
    const canvas = api.current;
    if (!canvas || !ready) return;
    try {
      const active = target ?? canvas.getActiveObject();
      const frame = containingFrame(active);
      setTool(frame || (replace && active instanceof ImageFrame) ? "frame" : "select");
      if (replace) {
        if (!active || active.layerKind !== "image") throw new Error("Selecciona la foto que quieres reemplazar.");
        await replaceImage(canvas, active, src);
      } else if (frame) {
        await addPhotoToFrame(canvas, frame, src, title);
        setPanel("layers");
      } else await addImage(canvas, src, title);
      if (frame && containingFrame(canvas.getActiveObject()) === frame) setFrameMode("guide");
      commit();
    } catch (problem) { report(problem); }
  }

  async function fileAction(event: ChangeEvent<HTMLInputElement>, replace = false) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const target = api.current?.getActiveObject();
    try {
      await imageAction(await readImage(file), file.name.replace(/\.[^.]+$/, ""), replace, target);
    } catch (problem) { report(problem); }
  }

  function placeText() {
    const canvas = api.current;
    if (!canvas || !ready) return;
    setTool("select");
    addText(canvas, color, containingFrame(canvas.getActiveObject()));
    commit();
  }

  function startFrame() {
    const canvas = api.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    frameTarget.current = isPaintLayer(active) && !active.size() ? active : undefined;
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setFramePoints([]);
    setError("");
    setFrameMode("draw");
  }

  function finishFrame(points: FramePoint[]) {
    const canvas = api.current;
    if (!canvas) return;
    const frame = createImageFrame(frameShape, points);
    if (!frame) {
      setError(frameShape === "polygon" ? "Marca esquinas que delimiten un área." : "Arrastra para crear un marco más grande.");
      return;
    }
    const target = frameTarget.current;
    nameLayer(frame, target?.layerTitle ?? "Marco · " + FRAME_SHAPES[frameShape], "frame");
    if (isPaintLayer(target) && !target.size() && canvas.getObjects().includes(target)) {
      const index = canvas.getObjects().indexOf(target);
      frame.layerId = target.layerId;
      canvas.remove(target);
      canvas.insertAt(index, frame);
    } else {
      canvas.add(frame);
    }
    frameTarget.current = undefined;
    canvas.setActiveObject(frame);
    setFrameMode("transform");
    setFramePoints([]);
    setError("");
    commit();
  }

  function editFrame() {
    const canvas = api.current;
    if (canvas && framePhoto) canvas.setActiveObject(framePhoto);
    setTool("frame");
    setFrameMode("adjust");
  }

  function editFrameTransform() {
    const canvas = api.current;
    const frame = containingFrame(canvas?.getActiveObject());
    if (!canvas || !frame?.selectable) return;
    frame.setCoords();
    canvas.setActiveObject(frame);
    setTool("frame");
    setFrameMode("transform");
    canvas.requestRenderAll();
  }

  function changeFrameShape(shape: FrameShape) {
    setFrameShape(shape);
    setFramePoints([]);
    const frame = containingFrame(api.current?.getActiveObject());
    if (frame && frameMode !== "draw") {
      if (frame.layerTitle === "Marco · " + FRAME_SHAPES[frame.frameShapeId]) frame.layerTitle = "Marco · " + FRAME_SHAPES[shape];
      frame.setFrameShape(shape);
      setTool("frame");
      setFrameMode(frame === api.current?.getActiveObject() ? "transform" : "guide");
      commit();
    }
  }

  async function chooseShape(shape: FootballShape, intent: ShapeIntent) {
    const canvas = api.current;
    if (!canvas || !ready) return;
    const current = canvas.getActiveObject();
    const previous = intent === "replace" && current?.layerKind === "shape" ? current : undefined;
    if (intent === "replace" && !previous) return;
    try {
      await footballVector(canvas, shape, previous ? objectColor(previous) : color, previous, containingFrame(current));
      setTool("shapes");
      commit();
    } catch (problem) {
      report(problem);
    }
  }

  function stageText(changes: { value?: string; size?: number }) {
    const object = api.current?.getActiveObject();
    if (object?.layerKind !== "text") return;
    const current = textEdits.current?.object === object ? textEdits.current : undefined;
    textEdits.current = { ...current, ...changes, object };
    if (changes.value !== undefined) setTextValue(changes.value);
    if (changes.size !== undefined) setFontValue(changes.size);
  }

  function applyText(overrides: { family?: string; color?: string; opacity?: number; alignment?: TextAlignment; outline?: boolean } = {}, keepCenter = false) {
    const canvas = api.current;
    const object = canvas?.getActiveObject();
    if (!canvas || !object || object.layerKind !== "text") return;
    const edits = textEdits.current?.object === object ? textEdits.current : undefined;
    const currentSize = layerFont(object) ?? 76;
    const size = edits?.size === undefined || edits.size === Math.round(currentSize)
      ? currentSize
      : Math.min(Math.max(360, Math.ceil(currentSize)), Math.max(10, edits.size));
    const center = keepCenter ? object.getRelativeCenterPoint() : undefined;
    textEdits.current = undefined;
    const updated = reviseText(canvas, object, edits?.value ?? layerText(object) ?? "", { ...overrides, size });
    if (center) {
      updated.setPositionByOrigin(center, "center", "center");
      updated.setCoords();
    }
    if (overrides.opacity !== undefined) updated.set({ opacity: overrides.opacity });
    commit();
  }

  function changeColor(value: string) {
    setColor(value);
    const object = api.current?.getActiveObject();
    if (tool === "brush" || tool === "fill" || tool === "eraser" || !object || object.layerKind === "image" ||
      (tool === "shapes" && object.layerKind !== "shape")) return;
    if (object.layerKind === "text") {
      applyText({ color: value });
      return;
    }
    if (object.layerKind === "shape") recolorShape(object, value);
    else object.set({ stroke: value });
    commit();
  }

  function applyWidth() {
    const object = api.current?.getActiveObject();
    if (!object || object.layerKind === "text") return;
    const width = layerWidth(object);
    if (width <= 0) return;
    const factor = Math.max(1, Math.min(5000, widthValue)) / width;
    transformLayer(object, () => object.set({ scaleX: object.scaleX * factor, scaleY: object.scaleY * factor }));
    commit();
  }

  function resizeSelection(multiplier: number) {
    const object = api.current?.getActiveObject();
    if (!object?.layerId || !object.selectable) return;
    const width = layerWidth(object);
    if (width <= 0) return;
    const center = object.getRelativeCenterPoint();
    const factor = Math.min(5000, Math.max(1, width * multiplier)) / width;
    transformLayer(object, () => {
      if (object instanceof IText) {
        object.set({ fontSize: object.fontSize * factor, strokeWidth: object.stroke ? object.strokeWidth * factor : object.strokeWidth });
      } else {
        object.set({ scaleX: object.scaleX * factor, scaleY: object.scaleY * factor });
      }
      object.setPositionByOrigin(center, "center", "center");
    });
    commit();
  }

  function rotateSelection(degrees: number) {
    const object = api.current?.getActiveObject();
    if (!object?.layerId || !object.selectable) return;
    transformLayer(object, () => object.rotate((object.angle + degrees + 360) % 360));
    commit();
  }

  function changeOpacity(opacity: number) {
    const object = api.current?.getActiveObject();
    if (!object) return;
    if (object.layerKind === "text" && (textValue !== layerText(object) || fontValue !== Math.round(layerFont(object) ?? 76))) {
      applyText({ opacity });
      return;
    }
    object.set({ opacity });
    commit();
  }

  function download() {
    const canvas = api.current;
    if (!canvas || !ready || working.current) return;
    applyPendingFields();
    canvas.discardActiveObject();
    const link = document.createElement("a");
    link.href = canvas.toDataURL({ format, multiplier: 1, quality: 0.96 });
    canvas.requestRenderAll();
    link.download = (title.current.trim() || "Estrella").replace(/[<>:"/\\|?*]/g, "-") + (format === "png" ? ".png" : ".jpg");
    document.body.append(link);
    link.click();
    link.remove();
    refresh();
    void saveNow();
  }

  function zoom(delta: number) {
    zoomFactor.current = delta === 0 ? 1 : Math.max(0.6, Math.min(2.6, zoomFactor.current + delta));
    setCanvasScale();
  }

  const activeLayer = layers.find((layer) => layer.id === selected);
  const liveColor = tool === "brush" || tool === "fill" || (tool === "shapes" && activeLayer?.kind !== "shape") ? color : properties?.color ?? color;
  const family = properties?.family ?? "Arial";
  const fonts = FONTS.includes(family) ? FONTS : [family, ...FONTS];
  const editingText = tool === "select" && properties?.value !== undefined;
  const editingObject = (tool === "select" && Boolean(activeLayer) && activeLayer?.kind !== "frame" && !editingText) ||
    (tool === "shapes" && activeLayer?.kind === "shape");
  const activeObject = api.current?.getActiveObject();
  const outlined = activeObject instanceof IText && !activeObject.fill && !!activeObject.stroke;
  const fontChoice = outlined ? "outline:" + family : family;
  const fontOptions = (
    <>
      <optgroup label="Con relleno">
        {fonts.map((item) => <option key={item} value={item} style={{ fontFamily: item }}>{item}</option>)}
      </optgroup>
      <optgroup label="Solo contorno">
        {fonts.map((item) => <option key={item} value={"outline:" + item} style={{ fontFamily: item }}>{item} · Sin relleno</option>)}
      </optgroup>
    </>
  );

  function chooseFont(choice: string, keepCenter = false) {
    applyText({ family: choice.replace(/^outline:/, ""), outline: choice.startsWith("outline:") }, keepCenter);
  }
  const imageFrame = activeObject instanceof ImageFrame ? activeObject : undefined;
  const currentFrame = containingFrame(activeObject);
  const framePhoto = imageFrame ?? currentFrame?.getObjects().findLast((object): object is ImageFrame => object instanceof ImageFrame && object.visible && object.selectable);
  const framing = tool === "frame" ? (
    frameMode === "draw" || ((frameMode === "guide" || frameMode === "transform") && currentFrame) ||
      (frameMode === "adjust" && framePhoto?.frameHasPhoto)
      ? frameMode : undefined
  ) : undefined;
  const showFrameTools = tool === "frame" || (tool === "select" && activeObject instanceof FrameGroup);
  const contour = activeObject instanceof ContourImage ? activeObject.contour : undefined;
  const editableShape = activeLayer?.kind === "shape" ? { title: activeLayer.title, id: activeObject?.vectorId } : undefined;
  const showShapes = tool === "shapes" || (tool === "select" && Boolean(editableShape));
  const icons = { text: Type, image: ImagePlus, stroke: Pencil, shape: Square, paint: Layers3, frame: Scan };
  const saveLabel = source.kind === "poster" && !recovered ? "Guardar póster" : "Guardar borrador";
  const pendingText = Boolean(editingText && activeObject && (
    textValue !== layerText(activeObject) || fontValue !== Math.round(layerFont(activeObject) ?? 76)
  ));
  const pendingWidth = Boolean(editingObject && activeObject && widthValue !== Math.round(layerWidth(activeObject)));

  useEffect(() => {
    const canvas = api.current;
    if (!(canvas instanceof FrameCanvas) || framing !== "transform" || !currentFrame) return;
    canvas.transformFrame = currentFrame;
    return () => { canvas.transformFrame = undefined; };
  }, [currentFrame, framing]);

  useEffect(() => {
    function warnOnClose(event: BeforeUnloadEvent) {
      if (dirty.current || saving.current || pendingText || pendingWidth || (ready && working.current)) event.preventDefault();
    }
    function flushWhenHidden() {
      if (document.visibilityState === "hidden" && dirty.current) void saveNow();
    }
    window.addEventListener("beforeunload", warnOnClose);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("beforeunload", warnOnClose);
      document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, [pendingText, pendingWidth, ready, saveNow]);

  function applyPendingFields() {
    if (pendingText) applyText();
    if (pendingWidth) applyWidth();
  }

  function saveEditor(force = false) {
    applyPendingFields();
    return saveNow(force);
  }

  function applyAndDeselect() {
    const canvas = api.current;
    if (!canvas || (!editingText && !editingObject)) return;
    if (editingText) applyText();
    else applyWidth();
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    void saveNow();
  }

  return (
    <main className="edit-shell">
      <header className="edit-header">
        <button className="icon-button" title="Volver a la galería" aria-label="Volver a la galería"
          onClick={async () => { if (await saveEditor()) onClose(); }}><ArrowLeft size={20} /></button>
        <div className="edit-name">
          <input aria-label="Nombre del póster" value={titleValue}
            onChange={(event) => { title.current = event.target.value; setTitleValue(event.target.value); queueSave(); }} />
          <span role="status">{status}</span>
        </div>
        <div className="edit-actions">
          <button className="icon-button" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!historyView.undo}
            onClick={() => void travel(-1)}><Undo2 size={19} /></button>
          <button className="icon-button" aria-label="Rehacer" title="Rehacer (Ctrl+Mayús+Z)" disabled={!historyView.redo}
            onClick={() => void travel(1)}><Redo2 size={19} /></button>
          <button className="icon-button" aria-label={saveLabel} title={saveLabel} disabled={!ready}
            onClick={() => void saveEditor(true)}><Save size={19} /></button>
          <select className="export-format" aria-label="Formato de exportación" value={format}
            onChange={(event) => setFormat(event.target.value as "png" | "jpeg")}>
            <option value="png">PNG</option><option value="jpeg">JPG</option>
          </select>
          <button className="button primary" onClick={download} disabled={!ready}><Download size={18} /> Descargar</button>
        </div>
      </header>

      <form className="editing-bar" aria-label="Propiedades de edición" noValidate
        onSubmit={(event) => { event.preventDefault(); applyAndDeselect(); }}>
        {editingText ? <>
          <label className="editing-field editing-content"><span>Texto</span>
            <textarea aria-label="Contenido de la capa" value={textValue} rows={2}
              onChange={(event) => stageText({ value: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  applyAndDeselect();
                }
              }} />
          </label>
          <label className="editing-field editing-family"><span>Tipografía</span>
            <select aria-label="Tipografía" value={fontChoice} onChange={(event) => chooseFont(event.target.value)}>{fontOptions}
            </select>
          </label>
          <label className="editing-field editing-size"><span>Tamaño</span>
            <input aria-label="Tamaño del texto" type="number" min="10"
              max={Math.max(360, Math.ceil(activeObject ? layerFont(activeObject) ?? 76 : 76))} value={fontValue}
              onChange={(event) => stageText({ size: Number(event.target.value) })} />
          </label>
          <div className="editing-field"><span>Alineación</span>
            <div className="editing-align" role="group" aria-label="Alineación del texto">
              {TEXT_ALIGNMENTS.map(({ value, label, icon: Icon }) => (
                <button key={value} type="button" aria-label={label} title={label}
                  aria-pressed={properties?.alignment === value} onClick={() => applyText({ alignment: value })}>
                  <Icon size={17} />
                </button>
              ))}
            </div>
          </div>
        </> : null}
        {showShapes && <ShapesPicker open={shapePicker} current={editableShape}
          onOpen={setShapePicker} onChoose={(shape, intent) => void chooseShape(shape, intent)} />}
        {(tool === "shapes" || tool === "brush" || tool === "fill" ||
          (tool !== "eraser" && activeLayer && activeLayer.kind !== "image" && activeLayer.kind !== "paint" && activeLayer.kind !== "frame" && properties)) && (
          <label className="editing-field editing-color"><span>Color</span>
            <input aria-label="Color del elemento" type="color" value={liveColor} onChange={(event) => changeColor(event.target.value)} />
          </label>
        )}
        {editingObject && <label className="editing-field editing-size"><span>Ancho (px)</span>
          <input aria-label="Ancho de la capa" type="number" min="1" max="5000" value={widthValue}
            onChange={(event) => setWidthValue(Number(event.target.value))} />
        </label>}
        {(editingText || editingObject) && <button className="button primary editing-action" type="submit">Aplicar</button>}
        {tool === "brush" && <label className="editing-field editing-range"><span>Grosor <output>{brush} px</output></span>
          <input aria-label="Grosor del lápiz" type="range" min="2" max="100" value={brush} onChange={(event) => setBrush(+event.target.value)} />
        </label>}
        {tool === "eraser" && <>
          <label className="editing-field editing-range"><span>Grosor <output>{eraserWidth} px</output></span>
            <input aria-label="Grosor de la goma" type="range" min="2" max="160" value={eraserWidth} onChange={(event) => setEraserWidth(+event.target.value)} />
          </label>
          <p className="editing-hint">{activeLayer ? `Borra sobre «${activeLayer.title}».` : "Selecciona una capa o arrastra sobre lo que quieras borrar."} Mantén Shift para borrar en línea recta.</p>
        </>}
        {tool === "fill" && <>
          <button className="button secondary editing-action" type="button" onClick={() => {
            api.current?.discardActiveObject();
            api.current?.requestRenderAll();
            setError("");
          }}><Layers3 size={16} /> Capa nueva</button>
          <p className="editing-hint">{activeLayer?.kind === "frame" ? "Haz clic para agregar el relleno dentro del marco." :
            activeLayer?.kind === "paint" ? "Haz clic para rellenar la capa seleccionada." :
            activeLayer ? "Haz clic en una zona cerrada del vector." : "Haz clic en el lienzo para rellenar una capa nueva."}</p>
        </>}
        {tool === "select" && activeLayer?.kind === "image" && (
          <button className="button secondary editing-action" type="button" onClick={() => replacement.current?.click()}>
            <ImagePlus size={16} /> {imageFrame && !imageFrame.frameHasPhoto ? "Insertar foto" : "Reemplazar imagen"}
          </button>
        )}
        {tool === "select" && imageFrame?.frameHasPhoto && <button className="button secondary editing-action" type="button"
          onClick={editFrame}><Scan size={16} /> Editar encuadre</button>}
        {showFrameTools && <ImageFrameToolbar
          container={currentFrame} frame={framePhoto} shape={framing === "draw" ? frameShape : currentFrame?.frameShapeId ?? frameShape}
          mode={framing} vertices={framePoints.length}
          onShape={changeFrameShape} onStart={() => { setTool("frame"); startFrame(); }} onClosePolygon={() => finishFrame(framePoints)}
          onFinish={() => {
            const canvas = api.current;
            if (framing === "draw") {
              const target = frameTarget.current;
              if (canvas && target && hasLayer(canvas, target)) canvas.setActiveObject(target);
              frameTarget.current = undefined;
            } else {
              canvas?.discardActiveObject();
              canvas?.requestRenderAll();
              setTool("select");
              void saveNow();
            }
            setFrameMode(undefined); setFramePoints([]); setError("");
          }}
          onUpload={() => currentFrame ? upload.current?.click() : replacement.current?.click()}
          onResources={() => setPanel("resources")} onAdjust={editFrame}
          onTransform={editFrameTransform}
          onZoom={(value) => { framePhoto?.setPhotoZoom(value); framePhoto?.group?.set({ dirty: true }); commit(); }}
          onReset={() => { framePhoto?.resetFraming(); framePhoto?.group?.set({ dirty: true }); commit(); }} />}
        {(tool === "select" || (tool === "shapes" && editableShape)) && properties && activeLayer && <label className="editing-field editing-range"><span>Opacidad <output>{Math.round(properties.opacity * 100)}%</output></span>
          <input aria-label="Opacidad de la capa" type="range" min="0" max="100" value={Math.round(properties.opacity * 100)}
            onChange={(event) => changeOpacity(+event.target.value / 100)} />
        </label>}
        {tool === "wand" && <>
          <strong>Varita mágica</strong>
          {activeLayer?.kind === "image" && !imageFrame && activeObject?.selectable && !activeObject.group ? <>
            <button type="button" className="button primary" disabled={contourBusy}
              onClick={() => void setContourMode("wand")}>
              {contourBusy ? "Detectando personas…" : "Quitar fondo automáticamente"}
            </button>
            {activeObject instanceof ContourImage && (activeObject.backgroundRemoved ||
              (activeObject.personMask && contour?.mode === "silhouette")) &&
              <button type="button" className="button secondary" disabled={contourBusy}
                onClick={restoreBackground}>Restaurar fondo</button>}
          </> : <span>Selecciona una capa de foto independiente y desbloqueada.</span>}
          <button type="button" className="button secondary" onClick={() => setTool("select")}>Cerrar</button>
        </>}
        {tool === "contour" && <ContourToolbar
          selectedImage={activeLayer?.kind === "image" && !imageFrame} busy={contourBusy} contour={contour}
          onMode={(mode) => void setContourMode(mode)} onChange={changeContour} onRemove={removeContour} />}
        {tool === "select" && !activeLayer && <>
          <button className="button secondary editing-action" type="button" disabled={!ready} onClick={placeText}><Type size={17} /> Agregar texto</button>
          <p className="editing-hint">Selecciona una capa para editar sus propiedades.</p>
        </>}
      </form>

      {error && <div className="editor-message" role="alert">{error}<button type="button" onClick={() => setError("")}>Cerrar</button></div>}
      <section className="editor-grid">
        <aside className="editor-tools" aria-label="Herramientas del lienzo">
          <button className={tool === "select" ? "tool active" : "tool"} aria-label="Seleccionar" aria-pressed={tool === "select"} title="Seleccionar"
            onClick={() => setTool("select")}><MousePointer2 size={21} /></button>
          <button className={contentOpen ? "tool labeled-tool active" : "tool labeled-tool"} aria-expanded={contentOpen}
            title="Contenido" disabled={!ready} onClick={() => setContentOpen(open => !open)}>
            <FolderOpen size={21}/><span>Contenido</span>
          </button>
          <button className="tool" aria-label="Agregar texto" title="Agregar texto" disabled={!ready} onClick={placeText}><Type size={21} /></button>
          <button className="tool" aria-label="Subir imagen" title="Subir imagen" disabled={!ready} onClick={() => upload.current?.click()}><ImagePlus size={21} /></button>
          <button type="button" className={tool === "frame" ? "tool labeled-tool active" : "tool labeled-tool"}
            aria-label="Marco de imagen" aria-pressed={tool === "frame"} title="Marco de imagen" disabled={!ready}
            onClick={() => {
              if (tool === "frame") setTool("select");
              else {
                setTool("frame");
                if (!currentFrame) startFrame();
              }
            }}><Scan size={21} /><span>Marco de imagen</span></button>
          <button className={tool === "fill" ? "tool labeled-tool active" : "tool labeled-tool"} aria-label="Relleno" aria-pressed={tool === "fill"} title="Relleno" disabled={!ready}
            onClick={() => setTool(tool === "fill" ? "select" : "fill")}><PaintBucket size={20} /><span>Relleno</span></button>
          <button className={tool === "eraser" ? "tool labeled-tool active" : "tool labeled-tool"} aria-label="Goma" aria-pressed={tool === "eraser"} title="Goma" disabled={!ready}
            onClick={() => setTool(tool === "eraser" ? "select" : "eraser")}><Eraser size={20} /><span>Goma</span></button>
          <button className={tool === "brush" ? "tool labeled-tool active" : "tool labeled-tool"} aria-label="Lápiz" aria-pressed={tool === "brush"} title="Lápiz" disabled={!ready}
            onClick={() => setTool(tool === "brush" ? "select" : "brush")}><Pencil size={20} /><span>Lápiz</span></button>
          <button type="button" className={tool === "wand" ? "tool labeled-tool active" : "tool labeled-tool"}
            aria-label="Varita mágica" aria-pressed={tool === "wand"} title="Varita mágica" disabled={!ready}
            onClick={() => setTool(tool === "wand" ? "select" : "wand")}>
            <WandSparkles size={21} /><span>Varita mágica</span>
          </button>
          <button type="button" className={tool === "contour" ? "tool labeled-tool active" : "tool labeled-tool"}
            aria-label="Contorno" aria-pressed={tool === "contour"} title="Contorno de imagen" disabled={!ready}
            onClick={() => { setContourBusy(false); setTool(tool === "contour" ? "select" : "contour"); }}>
            <PersonStanding size={22} aria-hidden="true" /><span>Contorno</span>
          </button>
          <span className="tool-separator" />
          <button type="button" className={tool === "shapes" ? "tool labeled-tool active" : "tool labeled-tool"}
            aria-label="Formas" aria-haspopup="dialog" aria-expanded={shapePicker === "insert"} title="Agregar una forma" disabled={!ready}
            onClick={() => {
              setTool("shapes");
              setShapePicker("insert");
            }}>
            <Shapes size={21} aria-hidden="true" /><span>Formas</span>
          </button>
        </aside>
        <div className="work-area">
          {contentOpen && <ContentPanel resources={resources} insert={imageAction} close={() => setContentOpen(false)} />}
          <div ref={viewport} className="work-viewport" onScroll={positionQuickTools}>
            <div className="artboard">
              <div className="poster-surface">
                {!ready && <div className="canvas-placeholder">{status}</div>}
                <div ref={host} className={ready ? "canvas-host" : "canvas-host loading"} />
                {currentFrame && framing && framing !== "draw" && <ImageFrameGuide frame={currentFrame} />}
                {(framing === "draw" || framing === "adjust") && <ImageFrameOverlay key={framing + (framePhoto?.layerId ?? "")} mode={framing} shape={frameShape}
                  frame={framePhoto} vertices={framePoints} onVertices={setFramePoints} onCreate={finishFrame}
                  onPreview={() => { framePhoto?.group?.set({ dirty: true }); api.current?.requestRenderAll(); }} onCommit={commit} />}
                {ready && !framing && activeLayer && tool !== "brush" && tool !== "fill" && tool !== "eraser" && quickPosition && (
                  <div className="poster-shortcuts" role="group" aria-label="Atajos del póster" style={quickPosition}>
                    <button type="button" aria-label="Reducir tamaño" title="Reducir tamaño" onClick={() => resizeSelection(1 / 1.1)}><Minus size={17} /></button>
                    <button type="button" aria-label="Aumentar tamaño" title="Aumentar tamaño" onClick={() => resizeSelection(1.1)}><Plus size={17} /></button>
                    <button type="button" aria-label="Girar 15° a la izquierda" title="Girar 15° a la izquierda" onClick={() => rotateSelection(-15)}><RotateCcw size={16} /></button>
                    <button type="button" aria-label="Girar 15° a la derecha" title="Girar 15° a la derecha" onClick={() => rotateSelection(15)}><RotateCw size={16} /></button>
                    {activeLayer.kind === "text" && <select aria-label="Tipografía en el póster" title="Cambiar tipografía" value={fontChoice} onChange={(event) => chooseFont(event.target.value, true)}>{fontOptions}
                    </select>}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="zoom-bar">
            <span>1080 × 1350 px</span>
            <div className="zoom-controls">
              <button className="icon-button" aria-label="Alejar" onClick={() => zoom(-0.18)}><Minus size={16} /></button>
              <button className="zoom-fit" title="Ajustar a la pantalla" aria-label="Ajustar a la pantalla" onClick={() => zoom(0)}>{percent || "–"}%</button>
              <button className="icon-button" aria-label="Acercar" onClick={() => zoom(0.18)}><Plus size={16} /></button>
            </div>
          </div>
        </div>

        <aside className="inspector" aria-label="Capas y recursos">
          <div className="inspector-tabs">
            <button className={panel === "layers" ? "selected" : ""} onClick={() => setPanel("layers")}><Layers3 size={16} /> Capas</button>
            <button className={panel === "resources" ? "selected" : ""} onClick={() => setPanel("resources")}><ImagePlus size={16} /> Recursos</button>
          </div>
          {panel === "layers" ? <>
            <button type="button" className="button secondary new-layer-button" onClick={createLayer} disabled={!ready}>
              <Plus size={17} /> Nueva capa
            </button>
            <div className="layer-commands" aria-label="Acciones de capa">
              <button className="icon-button" aria-label="Subir capa" title="Subir capa" disabled={!activeLayer} onClick={() => moveLayer(1)}><ArrowUp size={16} /></button>
              <button className="icon-button" aria-label="Bajar capa" title="Bajar capa" disabled={!activeLayer} onClick={() => moveLayer(-1)}><ArrowDown size={16} /></button>
              <button className="icon-button" aria-label="Duplicar capa" title="Duplicar capa" disabled={!activeLayer} onClick={() => void duplicate()}><Copy size={16} /></button>
              <button className="icon-button" aria-label="Eliminar capa" title="Eliminar capa" disabled={!activeLayer} onClick={remove}><Trash2 size={16} /></button>
            </div>
            <div className="layer-list" aria-label="Lista de capas">
              {!layers.length && <p className="panel-note">Agrega un texto, una forma o una imagen.</p>}
              {layers.map((layer) => {
                const Icon = icons[layer.kind];
                return <div key={layer.id} data-depth={layer.depth} className={layer.id === selected ? "layer-row selected" : "layer-row"}>
                  <button className="layer-label" disabled={layer.unavailable || layer.locked || !layer.visible} onClick={() => selectLayer(layer.id)} title={layer.title}>
                    <Icon size={15} />
                    {layer.kind === "frame" && <span className="frame-layer-dot" title="Marco de imagen" aria-hidden="true" />}
                    <span>{layer.title}</span>
                  </button>
                  <button className="icon-button" aria-label={(layer.visible ? "Ocultar " : "Mostrar ") + layer.title} onClick={() => toggleLayer(layer, "visible")}>
                    {layer.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                  <button className="icon-button" aria-label={(layer.locked ? "Desbloquear " : "Bloquear ") + layer.title} onClick={() => toggleLayer(layer, "locked")}>
                    {layer.locked ? <Lock size={14} /> : <Unlock size={14} />}
                  </button>
                </div>;
              })}
            </div>
          </> : <div className="editor-resources">
            {resources.map((asset) => <button className="editor-resource" key={asset.src} disabled={!ready}
              onClick={() => void imageAction(asset.src, asset.title)}>
              <img src={asset.src} alt="" /><span>{asset.title}</span><Plus size={15} />
            </button>)}
            <button className="button secondary" disabled={!ready} onClick={() => upload.current?.click()}><ImagePlus size={17} /> Subir imagen</button>
          </div>}
        </aside>
      </section>
      <input type="file" ref={upload} accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => void fileAction(event)} />
      <input type="file" ref={replacement} accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => void fileAction(event, true)} />
    </main>
  );
}





