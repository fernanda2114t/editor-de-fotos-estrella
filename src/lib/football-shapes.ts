export const SHAPE_CATEGORIES = ["Básicas", "Balones", "Estrellas", "Premios", "Cancha", "Equipamiento"] as const;
export type ShapeCategory = typeof SHAPE_CATEGORIES[number];
export interface FootballShape { id: string; title: string; category: ShapeCategory; glyph: string }

const ink = "currentColor";
const path = (d: string, solid = false) => '<path d="' + d + '"' + (solid ? ' fill="' + ink + '"' : '') + '/>';
const circle = (x: number, y: number, r: number, solid = false) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + (solid ? ' fill="' + ink + '"' : '') + '/>';
const rect = (x: number, y: number, w: number, h: number, rx = 0) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '"/>';
const polygon = (points: string, solid = false) => '<polygon points="' + points + '"' + (solid ? ' fill="' + ink + '"' : '') + '/>';
function star(x: number, y: number, radius: number, inner: number, tips = 5, solid = false) {
  const points = Array.from({length: tips * 2}, (_, i) => {
    const angle = i * Math.PI / tips - Math.PI / 2;
    const r = i % 2 ? inner : radius;
    return (x + r * Math.cos(angle)).toFixed(1) + "," + (y + r * Math.sin(angle)).toFixed(1);
  });
  return polygon(points.join(" "), solid);
}
const ball = (x = 32, y = 32, r = 23) => circle(x,y,r) +
  polygon(`${x},${y-r*.37} ${x+r*.36},${y-r*.12} ${x+r*.24},${y+r*.34} ${x-r*.24},${y+r*.34} ${x-r*.36},${y-r*.12}`,true) +
  path(`M${x} ${y-r*.37}V${y-r} M${x+r*.36} ${y-r*.12}l${r*.58} ${-r*.18} M${x+r*.24} ${y+r*.34}l${r*.32} ${r*.47} M${x-r*.24} ${y+r*.34}l${-r*.32} ${r*.47} M${x-r*.36} ${y-r*.12}l${-r*.58} ${-r*.18}`);
const cupBase = path("M32 40v11m-5-1h10l4 6H23z");
const field = rect(5,13,54,38,2) + path("M32 13v38m-27-30h9v22H5m54-22h-9v22h9") + circle(32,32,7);

const categories: Record<ShapeCategory, Array<[string,string,string]>> = {
  "Básicas": [
    ["rectangulo","Rectángulo",path("M12 15h40q4 0 4 4v26q0 4-4 4H12q-4 0-4-4V19q0-4 4-4z",true)],
    ["circulo","Círculo",circle(32,32,23,true)],
    ["ovalo","Óvalo",'<ellipse cx="32" cy="32" rx="26" ry="17"/>'],
    ["triangulo","Triángulo",polygon("32,8 57,54 7,54")],
    ["rombo","Rombo",polygon("32,7 57,32 32,57 7,32")],
    ["pentagono","Pentágono",polygon("32,6 56,24 47,53 17,53 8,24")],
    ["hexagono","Hexágono",polygon("20,9 44,9 57,32 44,55 20,55 7,32")],
    ["flecha","Flecha",path("M7 32h48M38 15l17 17-17 17")],
  ],
  "Balones": [
    ["balon-clasico","Balón clásico",ball()],
    ["balon-paneles","Balón de paneles",circle(32,32,24)+path("M30 8c-3 12-18 10-21 21m47 3c-14 1-17-7-23-16m-6 39c3-12 16-10 23-19m-35-8c16 0 25 8 26 25m-20-34 10-4 9 14-6 10-13-4z")],
    ["balon-moderno","Balón moderno",circle(32,32,24)+path("M31 8l3 14 12 5 10-4M55 41l-14 3-9 12M8 34l13-5 4-15m-8 37 7-13 12-6 5 12m-7-22 2 10 10-5")],
    ["balon-estelar","Balón de estrellas",circle(32,32,24)+star(32,31,15,7)+path("M32 16V8m14 18 8-4M41 42l6 8M23 42l-6 8m1-24-8-4")],
    ["balon-veloz","Balón en movimiento",ball(41,31,17)+path("M22 21H9m12 10H4m18 10H10m21 9H17")],
    ["balon-efecto","Balón con efecto",ball(42,20,14)+path("M7 51c8-4 12-16 20-18M12 57c12-2 22-10 27-21M20 46l-5 2")],
    ["balon-fuego","Balón en llamas",ball(42,36,15)+path("M24 42C14 41 11 48 4 44c7-6 9-9 7-17l8 3c0-8 5-12 8-14l3 9m-13 26 6-3")],
    ["balon-gol","Balón en la red",path("M7 11h50v42H7zM16 12v41m12-41v41m12-41v41m12-41v41M8 22h48m-48 12h48m-48 11h48")+ball(44,35,11)],
  ],
  "Estrellas": [
    ["estrella-solida","Estrella sólida",star(32,33,25,11,5,true)],
    ["estrella-lineal","Estrella lineal",star(32,33,25,11)],
    ["destello","Destello de cuatro puntas",star(32,32,25,7,4)],
    ["estrella-seis","Estrella de seis puntas",star(32,32,24,12,6)],
    ["tres-estrellas","Tres estrellas",star(32,21,14,6)+star(15,43,11,5)+star(49,43,11,5)],
    ["estrella-fugaz","Estrella fugaz",star(44,20,15,7)+path("M33 33 9 52m23-10L17 57m7-26L6 43")],
    ["estrella-medallon","Estrella en medallón",circle(32,32,25)+circle(32,32,20)+star(32,33,15,7)],
    ["estallido","Estallido de celebración",star(32,32,26,13,10)+star(32,32,11,5)],
  ],
  "Premios": [
    ["copa-clasica","Copa clásica",path("M19 11h26v13c0 11-5 17-13 17s-13-6-13-17zM19 16H9v7c0 8 6 12 13 12m23-19h10v7c0 8-6 12-13 12")+cupBase],
    ["copa-alta","Copa alta",path("M19 10h26l-3 22-9 10h-2l-9-10zM19 14h-6l1 11 7 4m24-15h6l-1 11-7 4m-20-9h18m-11 4v13")+cupBase],
    ["copa-estrella","Copa de estrella",path("M19 16h26v12c0 8-5 14-13 14s-13-6-13-14zM19 19H9v8c0 6 5 9 12 8m24-16h10v8c0 6-5 9-12 8")+cupBase+star(32,27,7,3)],
    ["trofeo-balon","Trofeo de balón",ball(32,20,13)+path("M21 31c4 4 5 9 5 15h12c0-6 1-11 5-15M25 46h14l5 10H20z")],
    ["medalla","Medalla",path("M22 9h8l5 14m8-14h-8l-5 13m-8-13 4 17m17-17-5 17")+circle(32,40,15)+star(32,40,9,4)],
    ["medalla-cintas","Medalla con cintas",circle(32,27,17)+circle(32,27,12)+path("M20 39 12 55l10-3 4 5 6-13m12-5 8 16-10-3-4 5-6-13")+star(32,27,8,4)],
    ["laureles","Corona de laureles",path("M30 54C15 51 9 39 12 25m22 29c15-3 21-15 18-29M12 42c-5-1-7-7-5-10 5 1 8 5 5 10m6 6c-3-5-1-10 3-12 3 5 2 10-3 12m-5-13c-4-5-2-10 2-13 3 5 2 10-2 13m39 7c5-1 7-7 5-10-5 1-8 5-5 10m-6 6c3-5 1-10-3-12-3 5-2 10 3 12m5-13c4-5 2-10-2-13-3 5-2 10 2 13")+star(32,22,11,5)],
    ["podio","Podio",path("M6 55V35h17v20m0 0V27h18v28m0 0V40h17v15M6 55h52m-29-21 3-2v15m-3 0h6")+star(32,13,8,4)],
  ],
  "Cancha": [
    ["cancha-horizontal","Cancha horizontal",field],
    ["cancha-vertical","Cancha vertical",rect(14,5,36,54,2)+path("M14 32h36M23 5v9h18V5M23 59v-9h18v9")+circle(32,32,6)],
    ["zona-penal","Área penal",rect(7,11,50,43,2)+path("M17 11v22h30V11m-23 0v9h16v-9m-16 22a9 9 0 0 0 16 0")+circle(32,26,1.5,true)],
    ["medio-campo","Círculo central",rect(9,10,46,44,2)+path("M32 10v44")+circle(32,32,13)+circle(32,32,1.5,true)],
    ["arco-frontal","Arco frontal",path("M6 51V15h52v36M8 46h48M15 16v30m9-30v30m8-30v30m8-30v30m9-30v30m-41-20h48m-48 10h48")],
    ["arco-perspectiva","Arco en perspectiva",path("M8 50V17h40v33M8 17l10-9h39v33l-9 9M48 17l9-9M8 50h40m-30-3V9m10 12v29m10-29v29m-29-22h39m-39 11h39m0-11 9-9m-9 20 9-9")],
    ["red","Red de portería",rect(8,13,48,38,1)+path("M8 13 46 51m-25-38 35 35M34 13l22 22m-48-8 24 24M46 13 8 51m26-38L8 39m48-24L20 51m36-23L33 51")],
    ["esquina","Tiro de esquina",path("M9 12v42h45M9 38a16 16 0 0 1 16 16M23 38V14l17 6-17 6")+ball(37,44,7)],
    ["tactica","Pizarra táctica",field+path("M18 39l7-8m-5 0h5v5m16 1 8-10m-5 0h5v5")+circle(20,22,1.8,true)+circle(43,42,1.8,true)],
  ],
  "Equipamiento": [
    ["camiseta","Camiseta",path("M22 11c1 5 4 8 10 8s9-3 10-8l14 8-6 13-8-4v26H22V28l-8 4-6-13zM32 24v19m-4-16 4-3")],
    ["botin","Botín de fútbol",path("M7 36c10 0 15-8 19-17l7 4 1 9 9 5 12 2c5 1 6 7 2 10H8c-4-2-5-10-1-13zm4 13v5m10-5v5m13-5v5m14-5v5M22 27l8 3m-11 2 9 3m-13 3 10 2")],
    ["silbato","Silbato",path("M12 36a14 14 0 0 1 14-14h10l5-7h15v11H43l-3 12a14 14 0 1 1-28-2zM56 15h4m-4 12h4")+circle(26,36,6)],
    ["banderin","Banderín de Estrella",path("M16 8h32v33L32 55 16 41zM11 8h42")+star(32,28,11,5)],
    ["bandera-linea","Bandera de línea",path("M15 53 46 10m-22 30-13-10 15-20 14 10M15 24l14 10M27 11 11 30")],
    ["guante","Guante de arquera",path("M19 53V43L9 30c-3-4 2-8 5-5l6 6V12c0-4 5-4 5 0v14-17c0-4 6-4 6 0v16-14c0-4 6-4 6 0v15-10c0-4 6-4 6 0v24c0 4-3 8-5 11v2zM20 43h22m-16-6 9-3")],
    ["conos","Conos de entrenamiento",path("M7 50h22v-5h-2L18 22 9 45H7zM35 50h22v-5h-2L46 14 37 45h-2zM12 39h12m16-5h12")],
    ["tarjetas","Tarjetas arbitrales",path("M9 21l19-6 11 35-19 6z")+rect(34,10,20,38,2)],
    ["capitania","Brazalete de capitana",rect(7,16,50,32,6)+path("M12 24h12m16 0h12m-40 16h12m16 0h12m-14-16c-10-5-15 3-15 8s5 13 15 8")],
  ],
};

export const FOOTBALL_SHAPES: FootballShape[] = SHAPE_CATEGORIES.flatMap((category) =>
  categories[category].map(([id, title, glyph]) => ({ id, title, category, glyph })),
);

export function vectorMarkup(shape: FootballShape, color: string) {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
    '<g fill="none" stroke="' + color + '" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">' +
    shape.glyph.replaceAll(ink,color) + '</g></svg>';
}


