// Las fotos subidas desde el panel viven en Firestore (colección "fotos") como imágenes comprimidas.
let leer = null;
const cache = new Map();
const espera = [];

export function conectarFotos(fn) {
  leer = fn;
  espera.splice(0).forEach((f) => f());
}

export function ponerFoto(img, ref) {
  img.dataset.ref = ref || "";
  if (!ref) return img.removeAttribute("src");
  if (!ref.startsWith("foto:")) return void (img.src = ref);
  const cargar = async () => {
    const id = ref.slice(5);
    if (!cache.has(id)) cache.set(id, leer(id).catch(() => { cache.delete(id); return ""; }));
    const data = await cache.get(id);
    if (img.dataset.ref === ref && typeof data === "string" && data.startsWith("data:image/")) img.src = data;
  };
  if (leer) cargar();
  else espera.push(cargar);
}
