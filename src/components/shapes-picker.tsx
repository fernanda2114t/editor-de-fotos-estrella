import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Plus, Search, Shapes, X } from "lucide-react";
import { FOOTBALL_SHAPES, SHAPE_CATEGORIES, type FootballShape, type ShapeCategory } from "@/lib/football-shapes";

export type ShapeIntent = "insert" | "replace";
const searchable = (text: string) => text.toLocaleLowerCase("es-CL").normalize("NFD").replace(/\p{Diacritic}/gu, "");

export function ShapesPicker({ open, current, onOpen, onChoose }: {
  open: ShapeIntent | null;
  current?: { title: string; id?: string };
  onOpen: (value: ShapeIntent | null) => void;
  onChoose: (shape: FootballShape, intent: ShapeIntent) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ShapeCategory | "Todas">("Todas");
  const host = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useId();

  useEffect(() => {
    if (!open) return;
    search.current?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (!host.current?.contains(event.target as Node)) onOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpen(null);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [onOpen, open]);

  const needle = searchable(query.trim());
  const groups = (category === "Todas" ? SHAPE_CATEGORIES : [category]).map((section) => ({
    section,
    shapes: FOOTBALL_SHAPES.filter((shape) =>
      shape.category === section && (!needle || searchable(shape.title + " " + section).includes(needle))),
  })).filter((group) => group.shapes.length > 0);

  return <div ref={host} className="shape-picker editing-field">
    <span>Forma</span>
    <div className="shape-picker-actions">
      <button ref={trigger} className="button secondary editing-action" type="button"
        aria-label={current ? "Cambiar forma" : "Elegir forma"} aria-haspopup="dialog"
        aria-expanded={Boolean(open)} aria-controls={popover}
        onClick={() => onOpen(open ? null : current ? "replace" : "insert")}>
        <Shapes size={17} /><span>{current?.title ?? "Elegir forma"}</span><ChevronDown size={15} />
      </button>
      {current && <button type="button" className="icon-button shape-add" aria-label="Agregar otra forma" title="Agregar otra forma"
        onClick={() => onOpen(open === "insert" ? null : "insert")}><Plus size={19} /></button>}
    </div>
    {open && <div id={popover} className="shape-popover" role="dialog" aria-label="Catálogo de formas">
      <header className="shape-popover-head">
        <h2>{open === "replace" ? "Cambiar forma" : "Agregar forma"}</h2>
        <button type="button" className="icon-button" aria-label="Cerrar catálogo" onClick={() => onOpen(null)}><X size={18} /></button>
      </header>
      <label className="shape-search"><Search size={17} /><input ref={search} type="search" aria-label="Buscar formas"
        placeholder="Buscar balón, copa, arco…" value={query} onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /></label>
      <div className="shape-categories" aria-label="Categorías de formas">
        {(["Todas", ...SHAPE_CATEGORIES] as const).map((item) => <button type="button" key={item}
          aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      <div className="shape-results">
        {!groups.length && <p className="editing-hint">No hay formas con ese nombre.</p>}
        {groups.map(({ section, shapes }) => <section key={section}>
          <h3>{section}</h3>
          <div className="shape-tiles">{shapes.map((shape) => (
            <button type="button" className="shape-tile" key={shape.id} title={shape.title}
              aria-pressed={open === "replace" && current?.id === shape.id}
              onClick={() => {
                onChoose(shape, open);
                onOpen(null);
                trigger.current?.focus();
              }}>
              <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.8"
                strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: shape.glyph }} />
              <span>{shape.title}</span>
            </button>
          ))}</div>
        </section>)}
      </div>
    </div>}
  </div>;
}

