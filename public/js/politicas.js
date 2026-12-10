import { unirConfig } from "./productos.js";
import { firebaseConfig, SDK } from "./firebase-config.js";

const $ = (s) => document.querySelector(s);
let guardado = {};
try { guardado = JSON.parse(localStorage.getItem("catalogo")) || {}; } catch {}
let config = unirConfig(guardado.config);

function pintar() {
  document.querySelectorAll("[data-l]").forEach((n) => (n.textContent = config[n.dataset.l]));
  document.querySelectorAll("[data-fila]").forEach((n) => (n.hidden = !config[n.dataset.fila]));
  $("#tel").textContent = "+" + config.whatsapp.replace(/\D/g, "");
}
pintar();

$("#form-pqr").onsubmit = (e) => {
  e.preventDefault();
  const ahora = new Date();
  const codigo = `PQR-${ahora.getTime().toString(36).toUpperCase()}`;
  const fecha = ahora.toLocaleString("es-CO", { timeZone: "America/Bogota" });
  const texto = `Radicado ${codigo}\nFecha: ${fecha}\nTipo: ${$("#pqr-tipo").value}\nNombre: ${$("#pqr-nombre").value.trim()}\n\n${$("#pqr-texto").value.trim()}`;
  $("#radicado").textContent = `Tu radicado es ${codigo} (${fecha}). Envía el mensaje en WhatsApp para completarlo.`;
  window.open(`https://wa.me/${config.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
};

try {
  const [{ initializeApp }, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-firestore-lite.js`)
  ]);
  const sitio = await F.getDoc(F.doc(F.getFirestore(initializeApp(firebaseConfig)), "config", "sitio"));
  config = unirConfig(sitio.data());
  pintar();
} catch (err) {
  console.warn("Sin conexión con Firebase:", err.code || err.message);
}
// El contenido llega después de cargar: vuelve a la sección pedida.
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
