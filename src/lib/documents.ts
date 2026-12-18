import { entries, get, set } from "idb-keyval";

export const WIDTH = 1080;
export const HEIGHT = 1350;

export interface Poster {
  id: string;
  title: string;
  category: string;
  image: string;
  layers?: string;
  scene?: string;
  collection?: string;
}

export interface Resource {
  title: string;
  src: string;
}

export interface Scene {
  objects: Record<string, unknown>[];
  background?: string;
}

export interface Draft {
  schema: 1;
  id: string;
  title: string;
  updated: number;
  scene: Scene;
  thumbnail: string;
}

export type EditorSource =
  | { kind: "poster"; poster: Poster; saved?: Draft }
  | { kind: "draft"; draft: Draft }
  | { kind: "blank" };

const prefix = "estrella:v1:";

export function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Draft;
  return draft.schema === 1 && typeof draft.id === "string" &&
    typeof draft.title === "string" && typeof draft.updated === "number" &&
    typeof draft.thumbnail === "string" && Array.isArray(draft.scene?.objects);
}

export async function listDrafts() {
  return (await entries())
    .filter(([key]) => typeof key === "string" && key.startsWith(prefix))
    .map(([, value]) => value)
    .filter(isDraft)
    .sort((a, b) => b.updated - a.updated);
}

export async function readDraft(id: string) {
  const value: unknown = await get(prefix + id);
  return isDraft(value) ? value : null;
}

export function saveDraft(draft: Draft) {
  return set(prefix + draft.id, draft);
}

export type PosterPreview = Pick<Draft, "id" | "title" | "updated" | "thumbnail">;

const posterEndpoint = "/api/posters";

function posterUrl(id: string) {
  return posterEndpoint + "?id=" + encodeURIComponent(id);
}

export async function listSavedPosters(): Promise<PosterPreview[]> {
  const response = await fetch(posterEndpoint, { cache: "no-store" });
  if (!response.ok) throw new Error("No se pudieron cargar los pósteres guardados.");
  return response.json();
}

export async function readSavedPoster(id: string): Promise<Draft | undefined> {
  const response = await fetch(posterUrl(id), { cache: "no-store" });
  if (response.status === 404) return;
  if (!response.ok) throw new Error("No se pudo abrir la última versión del póster.");
  const saved: unknown = await response.json();
  if (!isDraft(saved)) throw new Error("La versión guardada del póster no se pudo leer.");
  return saved;
}

export async function savePoster(draft: Draft, base: number | null): Promise<Draft> {
  const response = await fetch(posterUrl(draft.id), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ draft, base }),
  });
  if (response.status === 409) throw new Error("El póster tiene una versión más nueva en la galería.");
  if (!response.ok) throw new Error("No se pudo guardar en la galería.");
  const { updated } = await response.json() as { updated: number };
  return { ...draft, updated };
}
