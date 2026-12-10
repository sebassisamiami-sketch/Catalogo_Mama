import { PRODUCTOS, CATEGORIAS, WHATSAPP, PRECIO_DESDE, pesos, aplicarCambios } from "./productos.js";
import { firebaseConfig, SDK } from "./firebase-config.js";

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos.filter(Boolean));
  return n;
};
const wa = (texto) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;

let productos = PRODUCTOS;
let filtro = "todas";
let carrito = [];
try { carrito = JSON.parse(localStorage.getItem("pedido")) || []; } catch {}
const guardar = () => { try { localStorage.setItem("pedido", JSON.stringify(carrito)); } catch {} };

function pagina(p, i) {
  const galeria = el("div", { className: "galeria" }, ...p.imagenes.map((src, n) => {
    const b = el("button", { type: "button" }, el("img", { src, alt: `${p.nombre}, foto ${n + 1}`, loading: "lazy", width: 900, height: 1200 }));
    b.dataset.zoom = src;
    return b;
  }));
  const puntos = el("div", { className: "puntos" }, ...p.imagenes.map((_, n) => el("i", { className: n ? "" : "on" })));
  galeria.addEventListener("scroll", () => {
    const n = Math.round(galeria.scrollLeft / galeria.clientWidth);
    [...puntos.children].forEach((d, k) => d.classList.toggle("on", k === n));
  }, { passive: true });

  let talla = "";
  const tallas = el("div", { className: "tallas", role: "group", ariaLabel: "Talla" }, ...p.tallas.map((t) => {
    const b = el("button", { type: "button", textContent: t, ariaPressed: "false" });
    b.onclick = () => {
      talla = t;
      [...tallas.children].forEach((x) => (x.ariaPressed = String(x === b)));
    };
    return b;
  }));

  const agregar = el("button", { type: "button", className: "btn", textContent: p.disponible ? "Agregar" : "Agotado", disabled: !p.disponible });
  agregar.onclick = () => {
    if (p.tallas.length && !talla) return avisar("Elige una talla primero");
    const linea = carrito.find((l) => l.id === p.id && l.talla === talla);
    if (linea) linea.cantidad++;
    else carrito.push({ id: p.id, talla, cantidad: 1 });
    guardar(); pintarPedido(); avisar(`${p.nombre} agregada`);
  };

  return el("article", { className: "hoja" + (p.disponible ? "" : " agotado") },
    el("div", { className: "foto" }, galeria,
      el("span", { className: "codigo", textContent: "Cód. " + p.codigo }),
      el("div", { className: "estrella" }, el("small", { textContent: p.precio ? "Solo" : "Desde" }), el("b", { textContent: pesos(p.precio || PRECIO_DESDE) })),
      p.imagenes.length > 1 ? puntos : null),
    el("div", { className: "info" },
      el("h3", { textContent: p.nombre }),
      el("p", { textContent: p.descripcion }),
      tallas, agregar),
    el("span", { className: "folio", textContent: String(i + 1) }));
}

function pintarCatalogo() {
  const lista = productos.filter((p) => p.visible && (filtro === "todas" || p.categoria === filtro));
  $("#paginas").replaceChildren(...lista.map(pagina));
}

function pintarFiltros() {
  $("#filtros").replaceChildren(...Object.entries(CATEGORIAS).map(([id, nombre]) => {
    const b = el("button", { type: "button", textContent: nombre, ariaPressed: String(id === filtro) });
    b.onclick = () => {
      filtro = id; pintarFiltros(); pintarCatalogo();
      if ($("#paginas").getBoundingClientRect().top < 0) $("#paginas").scrollIntoView();
    };
    return b;
  }));
}

// Líneas del pedido que siguen existiendo y disponibles.
const lineasValidas = () => carrito
  .map((l) => ({ ...l, p: productos.find((p) => p.id === l.id && p.visible && p.disponible) }))
  .filter((l) => l.p);

function totalTexto(lineas) {
  const suma = lineas.reduce((s, l) => s + (l.p.precio || PRECIO_DESDE) * l.cantidad, 0);
  return lineas.some((l) => !l.p.precio) ? `Total estimado desde ${pesos(suma)}` : `Total ${pesos(suma)}`;
}

function cambiar(id, talla, d) {
  const l = carrito.find((x) => x.id === id && x.talla === talla);
  l.cantidad += d;
  carrito = carrito.filter((x) => x.cantidad > 0);
  guardar(); pintarPedido();
}

function pintarPedido() {
  const lineas = lineasValidas();
  $("#contador").textContent = lineas.reduce((s, l) => s + l.cantidad, 0);
  $("#lineas").replaceChildren(...(lineas.length ? lineas.map((l) => {
    const menos = el("button", { type: "button", textContent: "−", ariaLabel: "Quitar una" });
    const mas = el("button", { type: "button", textContent: "+", ariaLabel: "Agregar una" });
    menos.onclick = () => cambiar(l.id, l.talla, -1);
    mas.onclick = () => cambiar(l.id, l.talla, 1);
    return el("li", {},
      el("img", { src: l.p.imagenes[0], alt: "" }),
      el("div", {}, el("b", { textContent: l.p.nombre }), el("small", { textContent: `${l.p.codigo} · Talla ${l.talla || "por confirmar"}` })),
      el("div", { className: "cantidad" }, menos, el("span", { textContent: l.cantidad }), mas));
  }) : [el("li", { className: "vacio", textContent: "Aún no has agregado pijamas." })]));
  $("#total").textContent = lineas.length ? totalTexto(lineas) : "";
  $("#enviar").disabled = !lineas.length;
  const cantidad = $("#contador").textContent;
  $("#ver-pedido").hidden = !lineas.length;
  $("#ver-pedido").textContent = `Ver mi pedido (${cantidad})`;
  document.body.classList.toggle("con-pedido", lineas.length > 0);
}

$("#form-pedido").onsubmit = (e) => {
  e.preventDefault();
  const lineas = lineasValidas();
  if (!lineas.length) return;
  const barrio = $("#barrio").value.trim();
  const texto = [
    `Hola, soy ${$("#nombre-cliente").value.trim()}${barrio ? ` (${barrio})` : ""}. Quiero pedir:`,
    ...lineas.map((l) => `• ${l.cantidad} x ${l.p.nombre} (${l.p.codigo}), talla ${l.talla || "por confirmar"}`),
    totalTexto(lineas)
  ].join("\n");
  window.open(wa(texto), "_blank", "noopener");
};

let reloj;
function avisar(texto) {
  const a = $("#aviso");
  a.textContent = texto; a.classList.add("ver");
  clearTimeout(reloj);
  reloj = setTimeout(() => a.classList.remove("ver"), 2200);
}

document.addEventListener("click", (e) => {
  const zoom = e.target.closest("[data-zoom]");
  if (zoom) {
    $("#visor-img").src = zoom.dataset.zoom;
    $("#visor-img").alt = zoom.querySelector("img").alt;
    $("#visor").showModal();
  }
  if (e.target.closest("[data-cerrar]") || e.target.matches("dialog")) e.target.closest("dialog").close();
});
$("#abrir-pedido").onclick = $("#ver-pedido").onclick = () => $("#pedido").showModal();
$("#wa-portada").href = wa("Hola, vi el catálogo de pijamas y quiero más información.");

pintarFiltros(); pintarCatalogo(); pintarPedido();

// Aplica precios y disponibilidad desde Firestore; si falla, queda el catálogo base.
try {
  const [{ initializeApp }, { getFirestore, collection, getDocs }] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-firestore-lite.js`)
  ]);
  const snap = await getDocs(collection(getFirestore(initializeApp(firebaseConfig)), "productos"));
  if (!snap.empty) {
    const cambios = new Map(snap.docs.map((d) => [d.id, d.data()]));
    productos = PRODUCTOS.map((p) => aplicarCambios(p, cambios.get(p.id)));
    pintarCatalogo(); pintarPedido();
  }
} catch (err) {
  console.warn("Sin conexión con Firebase:", err.code || err.message);
}
