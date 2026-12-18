"use client";

import { DriveConnection } from "./drive-connection";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, FolderOpen, ImageIcon, LayoutGrid, Layers3, Plus, Search, Shield, SlidersHorizontal, Star } from "lucide-react";
import catalog from "@/data/catalogo.json";
import { listDrafts, listSavedPosters, readDraft, readSavedPoster, type Draft, type EditorSource, type Poster, type PosterPreview } from "@/lib/documents";

const Editor = dynamic(() => import("./editor").then((module) => module.Editor), {
  ssr: false,
  loading: () => <div className="studio-loading" role="status">Abriendo el editor…</div>,
});

const posters: Poster[] = catalog.posters;
const resources = catalog.resources;
const pinterestTab = "Colección Pinterest";
const tabs = ["Todas", pinterestTab, "Match Day", "Resultados", "Campeonas", "Alineación"];
const featured = ["match-01", "resultado-06", "campeonas-01"];
const ordered = [...posters].sort((first, second) => {
  const rank = (id: string) => featured.indexOf(id) === -1 ? featured.length : featured.indexOf(id);
  return Number(second.collection === "pinterest") - Number(first.collection === "pinterest") || rank(first.id) - rank(second.id);
});
const pages = [
  { id: "gallery", text: "Plantillas", icon: LayoutGrid },
  { id: "drafts", text: "Mis borradores", icon: FolderOpen },
  { id: "assets", text: "Recursos", icon: ImageIcon },
] as const;
type Page = typeof pages[number]["id"];

export function Studio() {
  const [page, setPage] = useState<Page>("gallery");
  const [source, setSource] = useState<EditorSource>();
  const [category, setCategory] = useState(tabs[0]);
  const [query, setQuery] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [savedPosters, setSavedPosters] = useState<Record<string, PosterPreview>>({});
  const [opening, setOpening] = useState(false);
  const openRequest = useRef(0);
  const [notice, setNotice] = useState("");
  const [showAll, setShowAll] = useState(false);

  const refreshPosters = useCallback(async () => {
    try {
      const saved = await listSavedPosters();
      setSavedPosters((previous) => {
        const next = { ...previous };
        for (const poster of saved) {
          if (!next[poster.id] || next[poster.id].updated < poster.updated) next[poster.id] = poster;
        }
        return next;
      });
    } catch {
      setNotice("No se pudieron cargar las versiones guardadas de la galería.");
    }
  }, []);

  const openGalleryPoster = useCallback(async (poster: Poster) => {
    const request = ++openRequest.current;
    setOpening(true);
    setNotice("");
    try {
      const saved = await readSavedPoster(poster.id);
      if (request !== openRequest.current) return;
      setSource({ kind: "poster", poster, saved });
      window.history.replaceState(null, "", "#poster=" + poster.id);
    } catch (error) {
      if (request === openRequest.current) setNotice((error as Error).message);
    } finally {
      if (request === openRequest.current) setOpening(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void refreshPosters();
    window.addEventListener("focus", refreshPosters);
    async function restore() {
      try {
        const all = await listDrafts();
        if (!active) return;
        setDrafts(all);
        const hash = window.location.hash.startsWith("#borrador=") ? window.location.hash.slice(10) : "";
        if (hash) {
          const draft = await readDraft(hash);
          if (active && draft) setSource({ kind: "draft", draft });
        }
      } catch {
        if (active) setNotice("No se pudo acceder al almacenamiento de borradores.");
      }
    }
    void restore();
    const posterId = window.location.hash.startsWith("#poster=") ? window.location.hash.slice(8) : "";
    const poster = posters.find((item) => item.id === posterId);
    if (poster) void openGalleryPoster(poster);
    return () => {
      active = false;
      openRequest.current++;
      window.removeEventListener("focus", refreshPosters);
    };
  }, [openGalleryPoster, refreshPosters]);

  const visible = useMemo(() => {
    const strip = (value: string) => value.toLocaleLowerCase("es-CL").normalize("NFD").replace(/\p{Diacritic}/gu, "");
    const needle = strip(query.trim());
    return ordered.filter((poster) => (category === "Todas" || poster.category === category ||
      (category === pinterestTab && poster.collection === "pinterest")) &&
      (!needle || strip(poster.title + " " + (savedPosters[poster.id]?.title ?? "") + " " + poster.category).includes(needle)));
  }, [category, query, savedPosters]);

  const receiveDraft = useCallback((draft: Draft, gallery: boolean) => {
    if (gallery) {
      const { id, title, thumbnail, updated } = draft;
      setSavedPosters((previous) => ({ ...previous, [id]: { id, title, thumbnail, updated } }));
      return;
    }
    setDrafts((previous) => [draft, ...previous.filter((item) => item.id !== draft.id)]);
    window.history.replaceState(null, "", "#borrador=" + draft.id);
  }, []);

  function browse(next: Page) {
    setPage(next);
    setNotice("");
  }

  function closeEditor() {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setSource(undefined);
    void refreshPosters();
  }

  if (source) return <Editor key={source.kind === "draft" ? source.draft.id : source.kind === "blank" ? "blank" : source.poster.id}
    source={source} resources={resources} onClose={closeEditor} onSaved={receiveDraft} />;

  const limited = page === "gallery" && !showAll && category === "Todas" && !query.trim();
  const displayed = limited ? visible.slice(0, 6) : visible;

  return (
    <div className="studio-shell">
      <aside className="navigation" aria-label="Navegación del estudio">
        <button className="brand" onClick={() => browse("gallery")} aria-label="Estudio Estrella, inicio">
          <span className="brand-shield"><img src="/estrella/recursos/estrella.png" alt="" /></span>
          <span>Estudio <strong>Estrella</strong><small>CLUB DEPORTIVO</small></span>
        </button>
        <button className="button primary create" disabled={opening} onClick={() => setSource({ kind: "blank" })}>
          <Plus size={20} /><span>Nuevo póster</span>
        </button>
        <nav>{pages.map(({ id, text, icon: Icon }) => (
          <button className={id === page ? "nav-item current" : "nav-item"} key={id} aria-current={id === page ? "page" : undefined} onClick={() => browse(id)}>
            <Icon size={20} /><span>{text}</span>
          </button>
        ))}</nav>
        <DriveConnection />
        <div className="nav-bottom">
          <div className="local-icon"><Shield size={18} /></div>
          <div><strong>Estudio local</strong><small>Guardado en la galería</small></div>
        </div>
      </aside>

      <main className="studio-main">
        <header className="studio-header">
          <div><span className="section-prefix">Estudio</span><span className="breadcrumb-slash">/</span><strong>{pages.find(({ id }) => id === page)?.text}</strong></div>
          <span className="header-status"><Check size={15} /> Archivos del club</span>
        </header>
        {notice && <p className="studio-notice" role="alert">{notice}</p>}

        {page === "gallery" && <>
          <section className="hero">
            <img className="hero-image" src="/estrella/equipo.webp" alt="Jugadoras de Estrella en la cancha" />
            <div className="hero-shade" />
            <div className="hero-copy">
              <span className="hero-label"><Star size={14} fill="currentColor" /> RAMA FEMENINA</span>
              <h1>El taller de<br /> <em>Estrella.</em></h1>
              <p>Elige un diseño del club y edita las fotos, los textos y el marcador.</p>
              <button className="button hero-button" disabled={opening} onClick={() => void openGalleryPoster(ordered[0])}>
                <Layers3 size={18} /> Abrir una plantilla
              </button>
            </div>
          </section>

          <section className="library" aria-labelledby="library-title">
            <div className="library-header">
              <div><h2 id="library-title">Plantillas del club</h2><p>{visible.length} {visible.length === 1 ? "diseño" : "diseños"}</p></div>
              <label className="search"><Search size={19} /><input placeholder="Buscar plantillas" aria-label="Buscar plantillas"
                value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            </div>
            <div className="filter-bar" aria-label="Filtrar plantillas">
              <SlidersHorizontal size={17} />
              {tabs.map((tab) => <button key={tab} className={category === tab ? "filter selected" : "filter"}
                aria-pressed={category === tab} onClick={() => setCategory(tab)}>{tab}</button>)}
            </div>
            {displayed.length ? <div className="poster-grid">{displayed.map((poster) => {
              const saved = savedPosters[poster.id];
              return <button className="poster-card" key={poster.id} disabled={opening} onClick={() => void openGalleryPoster(poster)}>
                <div className="poster-image"><img src={saved?.thumbnail ?? poster.image} alt="" loading={featured.includes(poster.id) ? "eager" : "lazy"} /></div>
                <div className="poster-details">
                  <div><h3>{saved?.title ?? poster.title}</h3><p>{poster.category}</p></div>
                  <span className={saved || poster.layers || poster.scene ? "tag editable" : "tag"}>{saved ? "Versión guardada" : poster.layers || poster.scene ? "Capas editables" : "Imagen base"}</span>
                </div>
              </button>;
            })}</div> : <div className="empty"><Search size={28} /><h3>Sin resultados</h3><p>Prueba otra búsqueda o cambia la categoría.</p></div>}
            {limited && visible.length > displayed.length && <div className="show-all">
              <button className="button secondary" onClick={() => setShowAll(true)}><ChevronDown size={17} /> Ver los {posters.length} diseños</button>
            </div>}
          </section>
        </>}

        {page === "drafts" && <section className="collection">
          <div className="collection-title"><h1>Mis borradores</h1><p>Continúa con los pósteres guardados en este navegador.</p></div>
          {drafts.length ? <div className="poster-grid">{drafts.map((draft) => (
            <button key={draft.id} className="poster-card" disabled={opening} onClick={() => setSource({ kind: "draft", draft })}>
              <div className="poster-image"><img src={draft.thumbnail} alt="" loading="lazy" /></div>
              <div className="poster-details"><div><h3>{draft.title}</h3><p>{new Date(draft.updated).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}</p></div>
              <span className="tag">Borrador</span></div>
            </button>
          ))}</div> : <div className="empty"><FolderOpen size={34} /><h3>Todavía no hay borradores</h3><p>Abre una plantilla y guarda tus cambios para seguir editándola después.</p>
            <button className="button primary" onClick={() => browse("gallery")}>Ver plantillas</button></div>}
        </section>}

        {page === "assets" && <section className="collection">
          <div className="collection-title"><h1>Recursos del club</h1><p>Escudos, fotos y recortes para usar en tus pósteres.</p></div>
          <div className="resource-grid">
            {resources.map((asset) => <article className="resource-card" key={asset.src}>
              <div><img src={asset.src} alt="" loading="lazy" /></div>
              <h2>{asset.title}</h2>
              <a className="button secondary" href={asset.src} download>Descargar</a>
            </article>)}
          </div>
        </section>}
      </main>
    </div>
  );
}

