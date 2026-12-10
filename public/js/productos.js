// Catálogo base. Los cambios hechos en el panel (Firestore) se aplican encima.
export const WHATSAPP = "573132758271";
export const PRECIO_DESDE = 20000;
export const TALLAS = ["S", "M", "L", "XL"];

const fotos = (nombre, n) => Array.from({ length: n }, (_, i) => `img/${nombre}-${i + 1}.webp`);
const producto = (id, codigo, categoria, nombre, descripcion, n) =>
  ({ id, codigo, categoria, nombre, descripcion, imagenes: fotos(id, n), precio: null, tallas: TALLAS, disponible: true, visible: true });

export const PRODUCTOS = [
  producto("mariposas-rosa", "P101", "estampadas", "Mariposas Rosa", "Camiseta de tiras y short en tono crema con mariposas rosadas y borde ondulado.", 2),
  producto("monos-crema", "P102", "estampadas", "Moños Coquette", "Conjunto crema con moños negros, tiras delgadas y borde ondulado.", 3),
  producto("koala-negro", "P103", "estampadas", "Koala Good Night", "Top corto negro y short estampado de koalas con lazo blanco.", 3),
  producto("monos-rosa", "P104", "estampadas", "Moños Rosa Pastel", "Camisa de botones y short en tono rosa con moños y vivos fucsia.", 2),
  producto("corazones", "P105", "estampadas", "Corazones Dulces", "Camiseta de tiras y short rosa con corazones y borde ondulado.", 3),
  producto("flamingo", "P106", "estampadas", "Flamingo Love", "Camiseta azul oscuro con flamingo y short estampado a juego.", 2),
  producto("monos-rosados", "P107", "estampadas", "Lacitos Rosados", "Top corto blanco acanalado y short con moños rosados.", 2),
  producto("corazones-rojos", "P108", "estampadas", "Corazones Rojos", "Top y short negros acanalados con corazones rojos, moño y borde ondulado.", 3),
  producto("satin-negro", "P201", "satinadas", "Satín Negro", "Top satinado con lazo al frente y short a juego.", 2),
  producto("mariposas-azules", "P202", "satinadas", "Mariposas Azules", "Satín blanco con mariposas azules y vivos negros.", 2),
  producto("satin-marino", "P203", "satinadas", "Azul Marino Clásica", "Camisa de botones con vivos blancos y short con lazo.", 2),
  producto("rayas-vinotinto", "P204", "satinadas", "Rayas Vinotinto", "Camisa de botones y short en satín a rayas.", 1),
  producto("flores-malva", "P205", "satinadas", "Flores Malva", "Camisa de botones y short en satín crema con flores rosadas.", 1),
  producto("encaje-negro", "P206", "satinadas", "Encaje Negro", "Blusa de tiras en satín negro con encaje al frente y en la espalda, con short.", 3),
  producto("vino-satin", "P207", "satinadas", "Satín Vino", "Blusa de tiras con escote drapeado y short en satín color vino.", 2),
  producto("estrellas-rosa", "P208", "satinadas", "Noche de Estrellas", "Top de tiras y short en satín palo de rosa con estrellas y lunas.", 1),
  producto("mariposas-satin", "P209", "satinadas", "Mariposas de Colores", "Blusa de tiras en V y short en satín rosado con mariposas.", 2),
  producto("bata-flores", "P210", "satinadas", "Batola Flores Azules", "Batola de tiras en satín blanco con flores azules y encaje en el escote.", 1),
  producto("leopardo-negro", "P211", "satinadas", "Leopardo Negro", "Blusa de tiras y short en satín negro con animal print tono sobre tono.", 2),
  producto("mariposas-largo", "P302", "largas", "Mariposas Beauty", "Blusa de tiras y pantalón largo en satín blanco con mariposas azules.", 1),
  producto("rayas-blanco", "P301", "largas", "Rayas Blanco Perla", "Camisa manga corta y pantalón largo en satín a rayas.", 2)
];

export const CATEGORIAS = { todas: "Todas", estampadas: "Estampadas", satinadas: "Satinadas", largas: "Pantalón largo" };

export const pesos = (v) => "$" + Number(v).toLocaleString("es-CO");

// Solo acepta campos editables y con el tipo esperado.
export function aplicarCambios(base, c = {}) {
  const p = { ...base };
  if (typeof c.nombre === "string" && c.nombre.trim()) p.nombre = c.nombre.trim();
  if (typeof c.descripcion === "string") p.descripcion = c.descripcion.trim();
  if (c.precio === null || (Number.isFinite(c.precio) && c.precio > 0)) p.precio = c.precio;
  if (Array.isArray(c.tallas)) p.tallas = c.tallas.filter((t) => typeof t === "string").slice(0, 8);
  if (typeof c.disponible === "boolean") p.disponible = c.disponible;
  if (typeof c.visible === "boolean") p.visible = c.visible;
  return p;
}
