"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Folder, RefreshCw, X } from "lucide-react";
import { readImage } from "@/lib/canvas";
import type { Resource } from "@/lib/documents";

type Entry = { id: string; name: string; mimeType?: string };
const api = "/api/auth/google/";
const folderType = "application/vnd.google-apps.folder";

export function ContentPanel({ resources, insert, close }: {
  resources: Resource[];
  insert: (src: string, title: string) => Promise<void>;
  close: () => void;
}) {
  const [path, setPath] = useState<Entry[]>([]);
  const [albums, setAlbums] = useState<string[]>([]);
  const [items, setItems] = useState<Entry[]>([]);
  const [cursor, setCursor] = useState("");
  const [next, setNext] = useState("");
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = path.at(-1);
  const local = current?.id === "local";
  const albumUrl = "/api/club?album=" + encodeURIComponent(current?.name ?? "");

  function navigate(destination: Entry[]) {
    setItems([]);
    setCursor("");
    setNext("");
    setPath(destination);
    setRevision(value => value + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/club", { signal: controller.signal }).then(res => res.json())
      .then(data => setAlbums(data.albums)).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ folder: current?.id ?? "root", cursor });
    setState("loading");
    setError("");
    fetch(local ? albumUrl : api + "images?" + params, { signal: controller.signal, cache: "no-store" })
      .then(response => response.json())
      .then(data => {
        if (controller.signal.aborted) return;
        const files: Entry[] = local ? data.files.map((name: string) => ({ id: name, name })) : data.files ?? [];
        setState(data.state ?? "ready");
        setItems(previous => [...(cursor ? previous : []), ...files]);
        setNext(data.nextPageToken ?? "");
      })
      .catch(() => { if (!controller.signal.aborted) setState("error"); });
    return () => controller.abort();
  }, [cursor, revision, current, local, albumUrl]);

  useEffect(() => {
    if (state !== "pending") return;
    const retry = () => setRevision(value => value + 1);
    window.addEventListener("focus", retry);
    return () => window.removeEventListener("focus", retry);
  }, [state]);

  function imageUrl(id: string, thumbnail = false) {
    if (local) return albumUrl + "&file=" + encodeURIComponent(id);
    return api + (thumbnail ? "thumbnail" : "image") + "?id=" + encodeURIComponent(id);
  }

  async function choose(photo: Entry) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(imageUrl(photo.id));
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) throw new Error();
      const blob = await response.blob();
      const src = await readImage(new File([blob], photo.name, { type: blob.type }));
      await insert(src, photo.name);
      close();
    } catch {
      setError("No se pudo insertar la foto. Revisa el acceso y el límite de 20 MB.");
    } finally {
      setBusy(false);
    }
  }

  function folder(entry: Entry) {
    return <button type="button" className="content-folder" key={entry.id + entry.name} disabled={busy}
      onClick={() => navigate([...path, entry])}><Folder size={17}/>{entry.name}</button>;
  }

  return <aside className="content-panel" aria-label="Contenido del editor">
    <header><strong>Contenido</strong>
      <button className="icon-button" disabled={busy} onClick={close} aria-label="Cerrar contenido"><X size={18}/></button>
    </header>
    <header>
      {current && <button className="icon-button" disabled={busy} aria-label="Volver a carpetas"
        onClick={() => navigate(path.slice(0, -1))}><ArrowLeft size={18}/></button>}
      {current?.name ?? "Google Drive"}
      <button className="icon-button" aria-label="Actualizar contenido" disabled={busy || state === "loading"}
        onClick={() => navigate(path)}><RefreshCw size={16}/></button>
    </header>
    {state === "loading" && <p role="status">Cargando fotos…</p>}
    {state === "ready" && !current && folder({ id: "recent", name: "Fotos recientes" })}
    {state === "ready" && current && !items.length && !next && <p>Esta carpeta está vacía.</p>}
    {state === "forbidden" && <p>Drive no tiene permiso de lectura.</p>}
    {(state === "unconfigured" || state === "pending") && <p>Drive pendiente de autorización inicial.</p>}
    {state === "error" && <p>No se pudo cargar la carpeta. Pulsa actualizar.</p>}
    {busy && <p role="status">Insertando imagen…</p>}
    {error && <p role="alert">{error}</p>}
    {items.filter(item => item.mimeType === folderType).map(folder)}
    <div className="content-tiles">
      {items.filter(item => item.mimeType !== folderType).map(photo =>
        <button disabled={busy} key={photo.id} onClick={() => choose(photo)} title={photo.name}>
          <img loading="lazy" alt="" src={imageUrl(photo.id, true)} />
          <span>{photo.name}</span>
        </button>)}
    </div>
    {next && state === "ready" && <button className="button secondary" onClick={() => setCursor(next)}>Ver más</button>}
    {!current && <>
      <header>Carpetas del equipo en este PC</header>
      {albums.map(name => folder({ id: "local", name }))}
      <header>Recursos locales</header>
      <div className="content-tiles">
        {resources.map(item => <button key={item.src} disabled={busy} title={item.title}
          onClick={() => { void insert(item.src, item.title); close(); }}>
          <img src={item.src} alt="" /><span>{item.title}</span>
        </button>)}
      </div>
    </>}
  </aside>;
}
