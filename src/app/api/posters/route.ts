import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import catalog from "@/data/catalogo.json";
import { isDraft, type Draft, type PosterPreview } from "@/lib/documents";

const ids = new Set(catalog.posters.map(({ id }) => id));
const directory = process.env.ESTRELLA_POSTERS_DIR ?? join(process.cwd(), ".estrella-data");
const headers = { "Cache-Control": "no-store" };
let writes = Promise.resolve();

async function readPoster(id: string): Promise<Draft | undefined> {
  try {
    return JSON.parse(await readFile(join(directory, id + ".json"), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (id !== null) {
    const draft = ids.has(id) ? await readPoster(id) : undefined;
    return Response.json(draft ?? null, { headers, status: draft ? 200 : 404 });
  }
  const posters: PosterPreview[] = [];
  for (const id of ids) {
    const draft = await readPoster(id);
    if (draft) posters.push({ id, title: draft.title, updated: draft.updated, thumbnail: draft.thumbnail });
  }
  return Response.json(posters, { headers });
}

export async function PUT(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !ids.has(id)) return new Response(null, { status: 404 });
  const body = await request.json().catch(() => null);
  if (!isDraft(body?.draft) || body.draft.id !== id || (body.base !== null && !Number.isSafeInteger(body.base))) {
    return new Response(null, { status: 400 });
  }
  const { draft, base } = body as { draft: Draft; base: number | null };
  const operation = writes.then(async () => {
    const previous = await readPoster(id);
    if ((previous?.updated ?? null) !== base) return new Response(null, { status: 409 });
    const updated = Math.max(Date.now(), (previous?.updated ?? 0) + 1);
    await mkdir(directory, { recursive: true });
    const temporary = join(directory, randomUUID() + ".tmp");
    try {
      await writeFile(temporary, JSON.stringify({ ...draft, updated }), "utf8");
      await rename(temporary, join(directory, id + ".json"));
    } finally {
      await rm(temporary, { force: true });
    }
    return Response.json({ updated });
  });
  writes = operation.then(() => undefined, () => undefined);
  return operation;
}
