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
  producto("satin-negro", "P201", "satinadas", "Satín Negro", "Top satinado con lazo al frente y short a juego.", 2),
  producto("mariposas-azules", "P202", "satinadas", "Mariposas Azules", "Satín blanco con mariposas azules y vivos negros.", 2),
  producto("satin-marino", "P203", "satinadas", "Azul Marino Clásica", "Camisa de botones con vivos blancos y short con lazo.", 2),
  producto("rayas-vinotinto", "P204", "satinadas", "Rayas Vinotinto", "Camisa de botones y short en satín a rayas.", 1),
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
