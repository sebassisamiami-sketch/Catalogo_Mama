// Catálogo base. Los cambios hechos en el panel (Firestore) se aplican encima.
export const TALLAS = ["S", "M", "L", "XL"];

const fotos = (nombre, n) => Array.from({ length: n }, (_, i) => `img/${nombre}-${i + 1}.webp`);
const producto = (id, codigo, categoria, nombre, descripcion, n) =>
  ({ id, codigo, categoria, nombre, descripcion, imagenes: fotos(id, n), precio: null, sinPrecio: false, tallas: TALLAS, disponible: true, visible: true });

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

// Textos y datos de la página. Todo se puede cambiar desde el panel.
export const CONFIG = {
  marca: "Pijamas",
  submarca: "Temporada Navidad",
  aviso: "",
  sobre: "Campaña de Navidad",
  titulo: "Regala comodidad, estilo y mucho amor",
  texto: "Pijamas suaves y frescas, el detalle perfecto para esa persona especial.",
  textoPrecio: "Precios desde",
  precioDesde: 20000,
  mostrarPrecios: false,
  mostrarPrecioPortada: true,
  mostrarPortada: true,
  mostrarBanner: true,
  banner: "img/banner-1.webp",
  mostrarBeneficios: true,
  beneficios: [
    { titulo: "Entrega inmediata", texto: "Pide hoy" },
    { titulo: "Tallas S a XL", texto: "Te asesoramos" },
    { titulo: "Telas suaves", texto: "Cómodas y ligeras" },
    { titulo: "Para regalar", texto: "Ideal en pareja" }
  ],
  tituloCatalogo: "Nuestro catálogo",
  nota: "Toca una foto para verla grande. Desliza para ver más ángulos.",
  categorias: [
    { id: "estampadas", nombre: "Estampadas" },
    { id: "satinadas", nombre: "Satinadas" },
    { id: "largas", nombre: "Pantalón largo" }
  ],
  frase: "Porque las mejores historias también se viven en pijama",
  whatsapp: "573132758271",
  mensajeWa: "Hola, vi el catálogo de pijamas y quiero más información.",
  legalNombre: "",
  legalDocumento: "",
  legalDireccion: "",
  legalCiudad: "",
  legalCorreo: "",
  textoCambios: "Para cambios por talla o inconformidad, escríbenos por WhatsApp. Las condiciones del cambio se informan antes de la compra.",
  colorPrincipal: "#c4125f",
  colorOscuro: "#7d0a3a",
  colorFondo: "#fff8f6"
};

export const VERSION_POLITICAS = "2026-12-10";

export const pesos = (v) => "$" + Number(v).toLocaleString("es-CO");

const esTexto = (v) => typeof v === "string";
const esFoto = (v) => esTexto(v) && /^(img\/[\w.-]+|foto:[\w-]+)$/.test(v);

// Solo acepta campos editables y con el tipo esperado.
export function aplicarCambios(base, c = {}) {
  const p = { ...base };
  if (esTexto(c.nombre) && c.nombre.trim()) p.nombre = c.nombre.trim();
  for (const k of ["codigo", "categoria", "descripcion"]) if (esTexto(c[k])) p[k] = c[k].trim();
  if (c.precio === null || (Number.isFinite(c.precio) && c.precio > 0)) p.precio = c.precio;
  for (const k of ["sinPrecio", "disponible", "visible"]) if (typeof c[k] === "boolean") p[k] = c[k];
  if (Array.isArray(c.tallas)) p.tallas = c.tallas.filter(esTexto).slice(0, 12);
  if (Array.isArray(c.imagenes)) p.imagenes = c.imagenes.filter(esFoto).slice(0, 12);
  if (Number.isFinite(c.orden)) p.orden = c.orden;
  return p;
}

// Une el catálogo base con lo guardado en Firestore: cambios, productos nuevos y eliminados.
export function unirCatalogo(cambios = new Map()) {
  const base = PRODUCTOS.map((p, i) => ({ ...p, orden: (i + 1) * 10 }));
  const ids = new Set(base.map((p) => p.id));
  const nuevos = [...cambios.keys()].filter((id) => !ids.has(id)).map((id) => ({
    id, codigo: "", categoria: "", nombre: "Sin nombre", descripcion: "", imagenes: [], precio: null,
    sinPrecio: false, tallas: [], disponible: true, visible: false, orden: 9999
  }));
  return [...base, ...nuevos]
    .filter((p) => !cambios.get(p.id)?.eliminado)
    .map((p) => aplicarCambios(p, cambios.get(p.id)))
    .sort((a, b) => a.orden - b.orden);
}

export function unirConfig(c = {}) {
  const r = { ...CONFIG };
  for (const [k, v] of Object.entries(CONFIG)) {
    const n = c[k];
    if (k === "precioDesde") { if (n === null || (Number.isFinite(n) && n > 0)) r[k] = n; }
    else if (k === "banner") { if (esFoto(n)) r[k] = n; }
    else if (k.startsWith("color")) { if (/^#[0-9a-f]{6}$/i.test(n)) r[k] = n; }
    else if (Array.isArray(v)) { if (Array.isArray(n)) r[k] = n.filter((x) => x && typeof x === "object"); }
    else if (typeof n === typeof v) r[k] = n;
  }
  return r;
}
