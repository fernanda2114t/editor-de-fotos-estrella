from argparse import ArgumentParser
from pathlib import Path
import json
import re
from PIL import Image, ImageChops, ImageOps

APP = Path(__file__).resolve().parents[1]
WORKSPACE = APP.parent
PUBLIC = APP / "public" / "estrella"
SIZE = (1080, 1350)
BRAND = WORKSPACE / "poster-estrella" / "img"
MATCH = WORKSPACE / "vs terraza" / "nuevos modelos"
RESULT = WORKSPACE / "poster-estrella" / "resultados 11 de diciembre"
CATALOG = APP / "src" / "data" / "catalogo.json"
EXISTING_PNG_LAYERS = {"match-01", "campeonas-01", "resultado-06"}


def save_photo(source, target, size=None, crop=None):
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original)
        if crop:
            image = image.crop(crop)
        if size:
            image.thumbnail(size, Image.Resampling.LANCZOS)
        target.parent.mkdir(parents=True, exist_ok=True)
        image.save(target, quality=89, method=5)


def write_json(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def convert_layers(manifest, identifier):
    target = PUBLIC / "plantillas" / identifier
    descriptor = []
    for index, layer in enumerate(json.loads(manifest.read_text(encoding="utf-8-sig"))):
        with Image.open(manifest.parent / layer["file"]) as image:
            rgba = image.convert("RGBA")
        if "mask" in layer:
            mask = layer["mask"]
            with Image.open(manifest.parent / mask["file"]) as image:
                plane = Image.new("L", SIZE)
                plane.paste(image.getchannel("A"), (mask["left"], mask["top"]))
            area = plane.crop((layer["left"], layer["top"], layer["right"], layer["bottom"]))
            rgba.putalpha(ImageChops.multiply(rgba.getchannel("A"), area))
        bounds = rgba.getchannel("A").getbbox()
        if not bounds:
            continue
        suffix = ".png" if identifier in EXISTING_PNG_LAYERS else ".webp"
        filename = f"{index + 1:02}{suffix}"
        target.mkdir(parents=True, exist_ok=True)
        options = {"optimize": True} if suffix == ".png" else {"lossless": True, "method": 4}
        rgba.crop(bounds).save(target / filename, **options)
        descriptor.append({
            "title": layer["name"],
            "src": f"/estrella/plantillas/{identifier}/{filename}",
            "left": layer["left"] + bounds[0],
            "top": layer["top"] + bounds[1],
            "blend": layer["blend"],
            **({"text": layer["metrics"]} if layer.get("metrics") else {}),
        })
    file = target / "capas.json"
    write_json(file, descriptor)
    return f"/estrella/plantillas/{identifier}/capas.json"


def layer_manifest(layer_root, identifier):
    family, _, suffix = identifier.rpartition("-")
    if not suffix.isdecimal():
        return None
    number = int(suffix)
    if family == "match":
        directory = "matchday-fotos-grandes"
    elif family == "campeonas":
        directory = "campeonas-invictas"
    elif family == "resultado":
        if number == 6:
            directory, number = "resultado-06-ganamos", 1
        elif number > 6:
            directory, number = "resultado-colores-goleadora", number - 6
        else:
            directory = "resultado-11-dic"
    else:
        return None
    return layer_root / directory / "psd-capas" / f"modelo-{number}.json"


def attach_layers(posters, layer_root, missing_only=False):
    for poster in posters:
        if missing_only and (poster.get("layers") or poster.get("scene")):
            continue
        manifest = layer_manifest(layer_root, poster["id"])
        if manifest:
            poster["layers"] = convert_layers(manifest, poster["id"])


def prepare(layer_root):
    packs = [
        ("resultado", "Resultados", RESULT / "Pósteres", "Resultado 11 de diciembre"),
        ("match", "Match Day", MATCH / "Match Day 11 de diciembre" / "Fotos grandes", "Match Day"),
        ("campeonas", "Campeonas", MATCH / "Campeonas Invictas 2026", "Campeonas Invictas"),
    ]
    titles = {
        "resultado-06": "La foto del equipo",
        "match-01": "Collage de partido",
        "campeonas-01": "Celebración dorada",
    }
    posters = []
    for slug, category, directory, label in packs:
        for source in sorted(directory.glob("*.png")):
            model = re.search(r"Modelo (\d+)", source.name)
            if not model:
                continue
            number = model[1]
            identifier = f"{slug}-{number}"
            preview = f"/estrella/galeria/{identifier}.webp"
            save_photo(source, PUBLIC / "galeria" / f"{identifier}.webp")
            entry = {
                "id": identifier,
                "title": titles.get(identifier, f"{label} · {number}"),
                "category": category,
                "image": preview,
            }
            posters.append(entry)
    attach_layers(posters, layer_root)
    posters.sort(key=lambda item: (item["id"] not in titles, item["id"]))
    resources = [
        ("estrella", "Escudo de Estrella", BRAND / "logo_estrella_blanco.png"),
        ("estrella-azul", "Escudo de Estrella · azul", BRAND / "logo_estrella_azul.png"),
        ("bandera", "Escudo Bandera de Chile", MATCH / "Match Day 11 de diciembre" / "Bandera de Chile - escudo transparente.png"),
        ("copa", "Copa del campeonato", MATCH / "Campeonas Invictas 2026" / "Copa del campeonato - sin fondo.png"),
        ("equipo", "Equipo del 11 de diciembre", RESULT / "WhatsApp Image 2026-12-11 at 11.16.31 PM.jpeg"),
    ]
    listing = []
    for identifier, title, file in resources:
        suffix = ".png" if file.suffix.lower() == ".png" else ".webp"
        basename = identifier + suffix
        save_photo(file, PUBLIC / "recursos" / basename, (980, 1250))
        listing.append({"title": title, "src": f"/estrella/recursos/{basename}"})
    save_photo(resources[-1][2], PUBLIC / "equipo.webp", crop=(79, 317, 637, 660))
    if CATALOG.exists():
        current = json.loads(CATALOG.read_text(encoding="utf-8"))
        ids = {poster["id"] for poster in posters}
        posters.extend(poster for poster in current["posters"] if poster.get("scene") and poster["id"] not in ids)
    write_json(CATALOG, {"posters": posters, "resources": listing})
    print(f"{len(posters)} pósteres, {sum(bool(poster.get('layers') or poster.get('scene')) for poster in posters)} plantillas en capas")


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("layer_root", type=Path, help="Carpeta con los manifiestos de capas exportados")
    parser.add_argument("--solo-capas", action="store_true", help="Importa las capas pendientes sin regenerar la galería")
    args = parser.parse_args()
    if args.solo_capas:
        catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
        attach_layers(catalog["posters"], args.layer_root, missing_only=True)
        write_json(CATALOG, catalog)
    else:
        prepare(args.layer_root)

