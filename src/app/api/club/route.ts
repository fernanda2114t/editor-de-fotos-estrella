import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { NextRequest, NextResponse } from "next/server";

const albums = [
  { name: "Las Terrazas", path: "vs terraza/fotos a ocupar" },
  { name: "Raúl Cohen", path: "Vs Raúl cohen/Imagenes" },
  { name: "Progreso", path: "porter vs progreso/assets" },
];
const types = new Map([[".jpg", "image/jpeg"], [".jpeg", "image/jpeg"], [".png", "image/png"], [".webp", "image/webp"]]);

export async function GET(request: NextRequest) {
  const root = process.env.ESTRELLA_ALBUMS;
  if (!root || request.headers.get("host") !== "127.0.0.1:3011" ||
      request.headers.get("sec-fetch-site") === "cross-site") return new NextResponse(null, { status: 403 });
  const search = request.nextUrl.searchParams;
  const album = search.get("album");
  if (!album) return NextResponse.json({ albums: albums.map(item => item.name) });
  const entry = albums.find(item => item.name === album);
  if (!entry) return new NextResponse(null, { status: 404 });
  const directory = join(root, entry.path);
  const files = (await readdir(directory, { withFileTypes: true }))
    .filter(file => file.isFile() && types.has(extname(file.name).toLowerCase()))
    .map(file => file.name).sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  const name = search.get("file");
  if (!name) return NextResponse.json({ files });
  if (!files.includes(name)) return new NextResponse(null, { status: 404 });
  return new Response(await readFile(join(directory, name)), { headers: {
    "Content-Type": types.get(extname(name).toLowerCase())!,
    "Cache-Control": "private, max-age=300", "Cross-Origin-Resource-Policy": "same-origin",
  } });
}
