import { pesos, unirCatalogo, unirConfig, VERSION_POLITICAS } from "./productos.js";
import { firebaseConfig, SDK } from "./firebase-config.js";
import { ponerFoto, conectarFotos } from "./fotos.js";

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos.filter(Boolean));
  return n;
};
const foto = (ref, props) => {
  const img = el("img", props);
  ponerFoto(img, ref);
  return img;
};

// Lo último que se leyó de Firestore, para no mostrar datos viejos mientras carga.
let guardado = {};
try { guardado = JSON.parse(localStorage.getItem("catalogo")) || {}; } catch {}
let config = unirConfig(guardado.config);
let productos = unirCatalogo(new Map(guardado.productos));
let filtro = "todas";
let carrito = [];
try { carrito = JSON.parse(localStorage.getItem("pedido")) || []; } catch {}
const guardar = () => { try { localStorage.setItem("pedido", JSON.stringify(carrito)); } catch {} };

const wa = (texto) => `https://wa.me/${config.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
// null: no se muestra precio.
const precioDe = (p) => (!config.mostrarPrecios || p.sinPrecio ? null : p.precio || config.precioDesde);

function pintarSitio() {
  document.querySelectorAll("[data-t]").forEach((n) => {
    n.textContent = config[n.dataset.t];
    n.hidden = !config[n.dataset.t];
  });
  const raiz = document.documentElement.style;
  raiz.setProperty("--fucsia", config.colorPrincipal);
  raiz.setProperty("--vino", config.colorOscuro);
  raiz.setProperty("--crema", config.colorFondo);
  $('meta[name="theme-color"]').content = config.colorOscuro;
  document.title = `${config.marca} · ${config.submarca}`;
  $("#inicio").hidden = !config.mostrarPortada;
  $("#banner").hidden = !config.mostrarBanner;
  ponerFoto($("#banner img"), config.banner);
  $("#precio-gigante").hidden = !config.mostrarPrecioPortada || !config.precioDesde;
  $("#precio-desde").textContent = config.precioDesde ? pesos(config.precioDesde) : "";
  $("#beneficios").hidden = !config.mostrarBeneficios;
  $("#beneficios").replaceChildren(...config.beneficios.map((b) => el("li", {}, el("b", { textContent: b.titulo || "" }), b.texto || "")));
  const numero = config.whatsapp.replace(/\D/g, "").replace(/^57(?=\d{10}$)/, "");
  $("#telefono").textContent = `Pedidos por WhatsApp: ${numero.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4")}`;
  $("#wa-portada").href = wa(config.mensajeWa);
}

function pagina(p, i) {
  const refs = p.imagenes.length ? p.imagenes : [""];
  const galeria = el("div", { className: "galeria" }, ...refs.map((ref, n) => {
    const b = el("button", { type: "button" }, foto(ref, { alt: `${p.nombre}, foto ${n + 1}`, loading: "lazy", width: 900, height: 1200 }));
    b.onclick = () => abrirVisor(p.imagenes, n, p.nombre);
    return b;
  }));
  const puntos = el("div", { className: "puntos" }, ...refs.map((_, n) => el("i", { className: n ? "" : "on" })));
  galeria.addEventListener("scroll", () => {
    const n = Math.round(galeria.scrollLeft / galeria.clientWidth);
    [...puntos.children].forEach((d, k) => d.classList.toggle("on", k === n));
  }, { passive: true });

  const flecha = (d) => el("button", {
    type: "button", className: "flecha " + (d < 0 ? "izq" : "der"), textContent: d < 0 ? "‹" : "›",
    ariaLabel: d < 0 ? "Foto anterior" : "Foto siguiente",
    onclick: () => {
      const n = (Math.round(galeria.scrollLeft / galeria.clientWidth) + d + refs.length) % refs.length;
      galeria.scrollTo({ left: n * galeria.clientWidth, behavior: "smooth" });
    }
  });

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

  const precio = precioDe(p);
  const hoja = el("article", { className: "hoja" + (p.disponible ? "" : " agotado") },
    el("div", { className: "foto" }, galeria,
      p.codigo ? el("span", { className: "codigo", textContent: "Cód. " + p.codigo }) : null,
      precio ? el("div", { className: "estrella" }, el("small", { textContent: p.precio ? "Solo" : "Desde" }), el("b", { textContent: pesos(precio) })) : null,
      p.imagenes.length > 1 ? puntos : null,
      p.imagenes.length > 1 ? flecha(-1) : null,
      p.imagenes.length > 1 ? flecha(1) : null),
    el("div", { className: "info" },
      el("h3", { textContent: p.nombre }),
      el("p", { textContent: p.descripcion }),
      tallas, agregar),
    el("span", { className: "folio", textContent: String(i + 1) }));
  hoja.dataset.id = p.id;
  return hoja;
}

function pintarCatalogo() {
  const lista = productos.filter((p) => p.visible && (filtro === "todas" || p.categoria === filtro || p.categoria === "*"));
  $("#paginas").replaceChildren(...lista.map(pagina));
}

function pintarFiltros() {
  const opciones = [{ id: "todas", nombre: "Todas" }, ...config.categorias];
  if (!opciones.some((c) => c.id === filtro)) filtro = "todas";
  $("#filtros").replaceChildren(...opciones.map(({ id, nombre }) => {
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
  const conPrecio = lineas.filter((l) => precioDe(l.p));
  if (!conPrecio.length) return "Precio por confirmar";
  const suma = conPrecio.reduce((s, l) => s + precioDe(l.p) * l.cantidad, 0);
  const base = conPrecio.some((l) => !l.p.precio) ? `Total estimado desde ${pesos(suma)}` : `Total ${pesos(suma)}`;
  return conPrecio.length < lineas.length ? `${base} (más productos con precio por confirmar)` : base;
}

function cambiar(id, talla, d) {
  const l = carrito.find((x) => x.id === id && x.talla === talla);
  l.cantidad += d;
  carrito = carrito.filter((x) => x.cantidad > 0);
  guardar(); pintarPedido();
}

function pintarPedido() {
  const lineas = lineasValidas();
  const cantidad = lineas.reduce((s, l) => s + l.cantidad, 0);
  $("#contador").textContent = cantidad;
  $("#lineas").replaceChildren(...(lineas.length ? lineas.map((l) => {
    const menos = el("button", { type: "button", textContent: "−", ariaLabel: "Quitar una" });
    const mas = el("button", { type: "button", textContent: "+", ariaLabel: "Agregar una" });
    menos.onclick = () => cambiar(l.id, l.talla, -1);
    mas.onclick = () => cambiar(l.id, l.talla, 1);
    return el("li", {},
      foto(l.p.imagenes[0], { alt: "" }),
      el("div", {}, el("b", { textContent: l.p.nombre }), el("small", { textContent: `${l.p.codigo} · Talla ${l.talla || "por confirmar"}` })),
      el("div", { className: "cantidad" }, menos, el("span", { textContent: l.cantidad }), mas));
  }) : [el("li", { className: "vacio", textContent: "Aún no has agregado pijamas." })]));
  $("#total").textContent = lineas.length ? totalTexto(lineas) : "";
  $("#enviar").disabled = !lineas.length;
  $("#ver-pedido").hidden = !lineas.length;
  $("#ver-pedido").textContent = `Ver mi pedido (${cantidad})`;
  document.body.classList.toggle("con-pedido", lineas.length > 0);
}

$("#form-pedido").onsubmit = (e) => {
  e.preventDefault();
  const lineas = lineasValidas();
  if (!lineas.length || !$("#acepto").checked) return;
  const barrio = $("#barrio").value.trim();
  const texto = [
    `Hola, soy ${$("#nombre-cliente").value.trim()}${barrio ? ` (${barrio})` : ""}. Quiero pedir:`,
    ...lineas.map((l) => `• ${l.cantidad} x ${l.p.nombre} (${l.p.codigo}), talla ${l.talla || "por confirmar"}`),
    totalTexto(lineas),
    `Soy mayor de edad y acepté los términos y la política de datos (versión ${VERSION_POLITICAS}).`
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

// Visor de fotos a pantalla completa, con flechas, teclado y deslizamiento.
let visor = { refs: [], n: 0, nombre: "" };
function verFoto(n) {
  const total = visor.refs.length;
  visor.n = (n + total) % total;
  const img = $("#visor-img");
  img.removeAttribute("src");
  img.alt = `${visor.nombre}, foto ${visor.n + 1}`;
  ponerFoto(img, visor.refs[visor.n]);
  $("#visor-cuenta").textContent = total > 1 ? `${visor.n + 1} de ${total}` : "";
  document.querySelectorAll("#visor .flecha").forEach((f) => (f.hidden = total < 2));
}
function abrirVisor(refs, n, nombre) {
  if (!refs.length) return;
  visor = { refs, n, nombre };
  verFoto(n);
  $("#visor").showModal();
}
$("#banner").onclick = () => abrirVisor([config.banner], 0, "Volante de la campaña");
$("#visor .izq").onclick = () => verFoto(visor.n - 1);
$("#visor .der").onclick = () => verFoto(visor.n + 1);
$("#visor").addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") verFoto(visor.n - 1);
  if (e.key === "ArrowRight") verFoto(visor.n + 1);
});
let toque = null;
$("#visor").addEventListener("touchstart", (e) => {
  toque = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
$("#visor").addEventListener("touchend", (e) => {
  if (!toque) return;
  const dx = e.changedTouches[0].clientX - toque.x, dy = e.changedTouches[0].clientY - toque.y;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) verFoto(visor.n + (dx < 0 ? 1 : -1));
  toque = null;
}, { passive: true });

document.addEventListener("click", (e) => {
  if (e.target.closest("[data-cerrar]") || e.target.matches("dialog")) e.target.closest("dialog").close();
});
$("#abrir-pedido").onclick = $("#ver-pedido").onclick = () => $("#pedido").showModal();

const pintarTodo = () => { pintarSitio(); pintarFiltros(); pintarCatalogo(); pintarPedido(); };

// Vista previa del panel: la página se muestra dentro de admin.html y refleja el borrador sin guardarlo.
const editando = window.parent !== window && new URLSearchParams(location.search).has("editar");
let borrador = null;
const delCatalogo = (c) => JSON.stringify([c.mostrarPrecios, c.precioDesde, c.categorias]);
if (editando) {
  document.documentElement.classList.add("editando");
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.data?.tipo !== "borrador") return;
    const antes = delCatalogo(config);
    config = borrador = unirConfig(e.data.config);
    pintarSitio();
    if (delCatalogo(config) !== antes) { pintarFiltros(); pintarCatalogo(); pintarPedido(); }
  });
  // Tocar un elemento abre su campo en el panel, en vez de ejecutar su acción.
  const zonas = [["#banner", "banner"], ["#precio-gigante", "precioDesde"], ["#beneficios", "beneficios"], ["#telefono", "whatsapp"],
    ["#wa-portada", "mensajeWa"], [".marca span", "submarca"], [".marca", "marca"], ["#filtros", "categorias"]];
  addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const producto = e.target.closest(".hoja")?.dataset.id;
    const campo = e.target.closest("[data-t]")?.dataset.t || zonas.find(([s]) => e.target.closest(s))?.[1];
    if (producto) parent.postMessage({ tipo: "producto", id: producto }, location.origin);
    else if (campo) parent.postMessage({ tipo: "editar", campo }, location.origin);
  }, true);
}
pintarTodo();
if (editando) parent.postMessage({ tipo: "listo" }, location.origin);

// Aviso de privacidad de la primera visita (se repite si cambia la versión de las políticas).
let aceptada = "";
try { aceptada = localStorage.getItem("politicas") || ""; } catch {}
const verAviso = (ver) => {
  $("#consentimiento").hidden = !ver;
  document.body.classList.toggle("con-aviso", ver);
};
verAviso(!editando && aceptada !== VERSION_POLITICAS);
$("#aceptar-aviso").onclick = () => {
  try { localStorage.setItem("politicas", VERSION_POLITICAS); } catch {}
  verAviso(false);
};

// Aplica lo editado en el panel; si falla, queda lo último conocido.
try {
  const [{ initializeApp }, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-firestore-lite.js`)
  ]);
  const db = F.getFirestore(initializeApp(firebaseConfig));
  conectarFotos(async (id) => (await F.getDoc(F.doc(db, "fotos", id))).data()?.data);
  // Cada lectura es independiente: si una falla, la otra igual se aplica.
  const [snap, sitio] = await Promise.allSettled([
    F.getDocs(F.collection(db, "productos")), F.getDoc(F.doc(db, "config", "sitio"))
  ]);
  if (snap.status === "fulfilled") guardado.productos = snap.value.docs.map((d) => [d.id, d.data()]);
  if (sitio.status === "fulfilled") guardado.config = sitio.value.data() || {};
  try { localStorage.setItem("catalogo", JSON.stringify(guardado)); } catch {}
  config = borrador || unirConfig(guardado.config);
  productos = unirCatalogo(new Map(guardado.productos));
  pintarTodo();
} catch (err) {
  console.warn("Sin conexión con Firebase:", err.code || err.message);
}
