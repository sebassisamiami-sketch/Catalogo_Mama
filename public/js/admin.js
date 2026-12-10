import { CONFIG, PRODUCTOS, TALLAS, pesos, unirCatalogo, unirConfig } from "./productos.js";
import { firebaseConfig, SDK } from "./firebase-config.js";
import { ponerFoto, conectarFotos } from "./fotos.js";

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos.filter(Boolean));
  return n;
};
const estado = (t) => ($("#estado").textContent = t);
const boton = (texto, onclick, className = "chico") => el("button", { type: "button", className, textContent: texto, onclick });
const campo = (texto, control) => el("label", {}, texto, control);
const casilla = (texto, checked) => {
  const input = el("input", { type: "checkbox", checked });
  return { input, label: el("label", { className: "check" }, input, texto) };
};
const slug = (t) => t.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "categoria";

// Comprueba el contenido real del archivo (primeros bytes), no su nombre ni el tipo que declara.
async function esImagen(archivo) {
  const b = new Uint8Array(await archivo.slice(0, 12).arrayBuffer());
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return /^(ffd8ff|89504e470d0a1a0a|47494638|52494646.{8}57454250)/.test(hex);
}

// Reduce la foto en el teléfono antes de subirla.
async function comprimir(archivo) {
  if (archivo.size > 15 * 1024 * 1024) throw new Error("La foto pesa más de 15 MB");
  if (!(await esImagen(archivo))) throw new Error("Solo se aceptan fotos JPG, PNG, WebP o GIF");
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let escala = Math.min(1, 900 / img.width, 1350 / img.height);
    const lienzo = document.createElement("canvas");
    for (let calidad = 0.82; ; calidad -= 0.1) {
      lienzo.width = Math.round(img.width * escala);
      lienzo.height = Math.round(img.height * escala);
      lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height);
      let data = lienzo.toDataURL("image/webp", calidad);
      if (!data.startsWith("data:image/webp")) data = lienzo.toDataURL("image/jpeg", calidad);
      if (data.length < 300000) return data;
      if (calidad < 0.5) { escala *= 0.8; calidad = 0.82; }
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

try {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore-lite.js`)
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  // La sesión se cierra al cerrar la pestaña y tras 30 minutos sin actividad.
  await A.setPersistence(auth, A.browserSessionPersistence);
  let inactividad;
  const actividad = () => {
    clearTimeout(inactividad);
    inactividad = setTimeout(() => auth.currentUser && A.signOut(auth), 30 * 60 * 1000);
  };
  for (const tipo of ["pointerdown", "keydown", "input", "message"]) addEventListener(tipo, actividad, true);
  actividad();
  // Registro de actividad. Si falla, no interrumpe lo que se estaba haciendo.
  const anotar = async (accion) => {
    try {
      await F.setDoc(F.doc(F.collection(db, "registro")), {
        quien: auth.currentUser.email, accion: accion.slice(0, 200), cuando: F.serverTimestamp()
      });
    } catch (e) {
      console.warn("No se registró la actividad:", e.code || e.message);
    }
  };
  async function pintarRegistro() {
    const caja = $("#registro");
    try {
      const snap = await F.getDocs(F.query(F.collection(db, "registro"), F.orderBy("cuando", "desc"), F.limit(30)));
      caja.replaceChildren(...snap.docs.map((d) => {
        const { quien, accion, cuando } = d.data();
        return el("li", { textContent: `${cuando?.toDate().toLocaleString("es-CO") ?? ""} · ${quien} · ${accion}` });
      }));
    } catch (e) {
      caja.replaceChildren(el("li", { textContent: "No se pudo leer la actividad: " + (e.code || e.message) }));
    }
  }
  $("#pestana-admins").addEventListener("click", pintarRegistro);
  conectarFotos(async (id) => (await F.getDoc(F.doc(db, "fotos", id))).data()?.data);

  let productos = [];
  let config = CONFIG;
  let cambios = new Map();

  const google = new A.GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });
  $("#entrar").onclick = () => A.signInWithPopup(auth, google)
    .catch((e) => estado("No se pudo iniciar sesión: " + e.code));
  $("#salir").onclick = () => A.signOut(auth);

  A.onAuthStateChanged(auth, async (user) => {
    $("#entrar").hidden = !!user;
    $("#salir").hidden = !user;
    $("#panel").hidden = true;
    $("#lista-admins").replaceChildren();
    $("#registro").replaceChildren();
    $("#pestana-admins").hidden = true;
    document.querySelector('[data-tab="productos"]').click();
    if (!user) return estado("Inicia sesión para editar la página.");
    try {
      // Las reglas solo dejan ver la lista de administradores al dueño.
      const admins = await F.getDocs(F.collection(db, "admins")).catch((e) => {
        if (e.code !== "permission-denied") throw e;
        return null;
      });
      if (!admins && !(await F.getDoc(F.doc(db, "admins", user.email.toLowerCase()))).exists())
        return estado(`La cuenta ${user.email} no tiene permiso para entrar. Toca Salir para usar otra.`);
      if (admins) {
        $("#pestana-admins").hidden = false;
        pintarAdmins(admins.docs.map((d) => d.id));
      }
      await cargar();
      $("#panel").hidden = false;
      estado("Los cambios se ven en el catálogo al guardar.");
    } catch (e) {
      estado("Error al leer Firestore: " + (e.code || e.message));
    }
  });

  function pintarAdmins(correos) {
    const filas = correos.sort().map((correo) => {
      const quitar = boton("Quitar", async () => {
        if (!confirm(`¿Quitar el acceso a ${correo}?`)) return;
        if (await intentar($("#nota-admin"), () => F.deleteDoc(F.doc(db, "admins", correo)), `Se quitó a ${correo} ✓`) && (await anotar(`Quitó al administrador ${correo}`), true))
          pintarAdmins(correos.filter((c) => c !== correo));
      }, "chico peligro");
      return el("div", { className: "bloque fila-admin" }, el("span", { textContent: correo }), quitar);
    });
    $("#lista-admins").replaceChildren(...(filas.length ? filas : [el("p", { textContent: "Todavía no hay otros administradores." })]));
    $("#form-admin").onsubmit = async (e) => {
      e.preventDefault();
      const correo = $("#correo-admin").value.trim().toLowerCase();
      if (!/^[^\s/@]+@[^\s/@]+\.[a-z]{2,}$/.test(correo)) return void ($("#nota-admin").textContent = " Escribe un correo válido.");
      if (!(await intentar($("#nota-admin"), () => F.setDoc(F.doc(db, "admins", correo), { agregado: Date.now() }), `Se agregó a ${correo} ✓`))) return;
      await anotar(`Agregó al administrador ${correo}`);
      $("#correo-admin").value = "";
      pintarAdmins([...new Set([...correos, correo])]);
    };
  }

  async function cargar() {
    const [snap, sitio] = await Promise.all([
      F.getDocs(F.collection(db, "productos")), F.getDoc(F.doc(db, "config", "sitio"))
    ]);
    cambios = new Map(snap.docs.map((d) => [d.id, d.data()]));
    productos = unirCatalogo(cambios);
    config = unirConfig(sitio.data());
    pintarLista();
    pintarSitio();
  }

  // Ejecuta una escritura y dice si funcionó.
  async function intentar(nota, tarea, listo = "Guardado ✓") {
    nota.textContent = " Guardando…";
    try {
      await tarea();
      nota.textContent = " " + listo;
      return true;
    } catch (e) {
      nota.textContent = " No se guardó: " + (e.code || e.message);
      return false;
    }
  }

  const datos = ({ id, ...resto }) => resto;
  async function escribir(p) {
    await F.setDoc(F.doc(db, "productos", p.id), datos(p));
    cambios.set(p.id, datos(p));
  }

  async function subirFoto(archivo) {
    const data = await comprimir(archivo);
    const ref = F.doc(F.collection(db, "fotos"));
    await F.setDoc(ref, { data });
    return "foto:" + ref.id;
  }

  // Borra la foto subida solo si ya nadie la usa.
  async function limpiarFoto(ref) {
    if (!ref.startsWith("foto:")) return;
    if (config.banner === ref || productos.some((p) => p.imagenes.includes(ref))) return;
    await F.deleteDoc(F.doc(db, "fotos", ref.slice(5))).catch(() => {});
  }

  let categoriaVista = "todas";
  function opcionesCategoria(select, valor) {
    select.replaceChildren(
      el("option", { value: "", textContent: "General (solo en Todas)" }),
      ...config.categorias.map((c) => el("option", { value: c.id, textContent: c.nombre })),
      el("option", { value: "*", textContent: "En todas las categorías" }));
    select.value = valor === "*" || config.categorias.some((c) => c.id === valor) ? valor : "";
  }

  const resumenPrecio = (p) => p.sinPrecio ? "sin precio" : p.precio ? pesos(p.precio) : "precio general";

  function ficha(p) {
    const nota = el("span", { role: "status" });
    const mini = el("img", { alt: "" });
    const titulo = el("span");
    const resumen = () => {
      ponerFoto(mini, p.imagenes[0]);
      titulo.textContent = [p.nombre, p.codigo, resumenPrecio(p), !p.visible && "oculto", !p.disponible && "agotado"].filter(Boolean).join(" · ");
    };

    const nombre = el("input", { value: p.nombre, maxLength: 60, required: true });
    const codigo = el("input", { value: p.codigo, maxLength: 12 });
    const categoria = el("select", { name: "categoria" });
    opcionesCategoria(categoria, p.categoria);
    const modo = el("select", {},
      el("option", { value: "desde", textContent: "Precio general (Desde…)" }),
      el("option", { value: "fijo", textContent: "Precio propio" }),
      el("option", { value: "sin", textContent: "Sin precio" }));
    modo.value = p.sinPrecio ? "sin" : p.precio ? "fijo" : "desde";
    const precio = el("input", { type: "number", value: p.precio ?? "", min: 1000, step: 500 });
    const campoPrecio = campo("Precio en pesos", precio);
    const verPrecio = () => { campoPrecio.hidden = modo.value !== "fijo"; precio.required = modo.value === "fijo"; };
    modo.onchange = verPrecio;
    verPrecio();
    const tallas = el("input", { value: p.tallas.join(", "), placeholder: TALLAS.join(", ") });
    const descripcion = el("textarea", { value: p.descripcion, rows: 3, maxLength: 200 });
    const disponible = casilla("Disponible (si no, sale como agotado)", p.disponible);
    const visible = casilla("Visible en el catálogo", p.visible);

    const miniaturas = el("div", { className: "miniaturas" });
    async function fotos(lista, quitada) {
      const antes = p.imagenes;
      p.imagenes = lista;
      const ok = await intentar(nota, () => escribir(p));
      if (ok) anotar(`Cambió las fotos de "${p.nombre}"`);
      if (!ok) p.imagenes = antes;
      else if (quitada) await limpiarFoto(quitada);
      pintarFotos(); resumen();
    }
    function pintarFotos() {
      miniaturas.replaceChildren(...p.imagenes.map((ref, i) => {
        const img = el("img", { alt: `Foto ${i + 1}` });
        ponerFoto(img, ref);
        const mover = (d) => {
          const l = [...p.imagenes];
          [l[i], l[i + d]] = [l[i + d], l[i]];
          fotos(l);
        };
        const izq = boton("‹", () => mover(-1), ""), der = boton("›", () => mover(1), "");
        izq.disabled = i === 0; der.disabled = i === p.imagenes.length - 1;
        izq.ariaLabel = "Mover antes"; der.ariaLabel = "Mover después";
        const quitar = boton("×", () => confirm("¿Quitar esta foto?") && fotos(p.imagenes.filter((_, k) => k !== i), ref), "");
        quitar.ariaLabel = "Quitar foto";
        return el("figure", {}, img, el("figcaption", {}, izq, quitar, der));
      }));
    }
    const archivos = el("input", { type: "file", accept: "image/*", multiple: true });
    archivos.onchange = async () => {
      const lista = [...archivos.files].slice(0, 12 - p.imagenes.length);
      archivos.disabled = true;
      const nuevas = [];
      await intentar(nota, async () => { for (const a of lista) nuevas.push(await subirFoto(a)); });
      if (nuevas.length) await fotos([...p.imagenes, ...nuevas]);
      archivos.disabled = false; archivos.value = "";
    };

    const nodo = el("details", { className: "ficha" });
    async function subir(d) {
      // Salta los productos ocultos por el filtro actual.
      let vecino = nodo;
      do vecino = d < 0 ? vecino.previousElementSibling : vecino.nextElementSibling;
      while (vecino?.hidden);
      if (!vecino) return;
      const otro = vecino.producto, i = productos.indexOf(p), k = productos.indexOf(otro);
      [p.orden, otro.orden] = [otro.orden, p.orden === otro.orden ? otro.orden + d : p.orden];
      if (!(await intentar(nota, async () => { await escribir(p); await escribir(otro); }))) return;
      [productos[i], productos[k]] = [otro, p];
      const marca = document.createComment("");
      nodo.replaceWith(marca); vecino.replaceWith(nodo); marca.replaceWith(vecino);
    }
    async function duplicar() {
      const id = F.doc(F.collection(db, "productos")).id;
      const copia = { ...p, id, nombre: `${p.nombre} (copia)`.slice(0, 60), visible: false, imagenes: [...p.imagenes], orden: p.orden + 1 };
      if (!(await intentar(nota, () => escribir(copia), "Copia creada (oculta) ✓"))) return;
      productos.splice(productos.indexOf(p) + 1, 0, copia);
      nodo.after(ficha(copia));
      pintarCategorias(); filtrar();
    }
    async function eliminar() {
      if (!confirm(`¿Eliminar "${p.nombre}" del catálogo?`)) return;
      const esBase = PRODUCTOS.some((b) => b.id === p.id);
      const ok = await intentar(nota, async () => {
        if (esBase) { await F.setDoc(F.doc(db, "productos", p.id), { eliminado: true }); cambios.set(p.id, { eliminado: true }); }
        else { await F.deleteDoc(F.doc(db, "productos", p.id)); cambios.delete(p.id); }
      });
      if (!ok) return;
      anotar(`Eliminó el producto "${p.nombre}"`);
      productos.splice(productos.indexOf(p), 1);
      nodo.remove();
      pintarCategorias(); verEliminados();
      if (!esBase) for (const ref of p.imagenes) await limpiarFoto(ref);
    }

    const form = el("form", {},
      campo("Nombre", nombre), campo("Código", codigo), campo("Categoría", categoria),
      campo("Cómo mostrar el precio", modo), campoPrecio,
      campo("Tallas separadas por coma", tallas), campo("Descripción", descripcion),
      disponible.label, visible.label,
      el("b", { textContent: "Fotos (la primera es la portada)" }), miniaturas, campo("Añadir fotos", archivos),
      el("div", { className: "acciones-fila" },
        el("button", { className: "btn", textContent: "Guardar" }),
        boton("Subir ↑", () => subir(-1)), boton("Bajar ↓", () => subir(1)),
        boton("Duplicar", duplicar), boton("Eliminar", eliminar, "chico peligro")),
      nota);
    form.onsubmit = async (e) => {
      e.preventDefault();
      Object.assign(p, {
        nombre: nombre.value.trim(), codigo: codigo.value.trim(), categoria: categoria.value,
        sinPrecio: modo.value === "sin", precio: modo.value === "fijo" ? Number(precio.value) : null,
        tallas: tallas.value.split(",").map((t) => t.trim().toUpperCase()).filter(Boolean),
        descripcion: descripcion.value.trim(), disponible: disponible.input.checked, visible: visible.input.checked
      });
      if (await intentar(nota, () => escribir(p))) anotar(`Guardó el producto "${p.nombre}"`);
      resumen(); pintarCategorias();
    };
    resumen(); pintarFotos();
    nodo.append(el("summary", {}, mini, titulo), form);
    nodo.producto = p;
    return nodo;
  }

  const enVista = (p) => categoriaVista === "todas" || p.categoria === categoriaVista || p.categoria === "*";
  function filtrar() {
    const q = $("#buscar").value.trim().toLowerCase();
    [...$("#lista").children].forEach((n) => {
      const p = n.producto;
      n.hidden = !enVista(p) || !`${p.nombre} ${p.codigo}`.toLowerCase().includes(q);
    });
  }

  const categoriaActual = () => config.categorias.find((c) => c.id === categoriaVista);
  function pintarCategorias() {
    if (!categoriaActual()) categoriaVista = "todas";
    $("#cats").replaceChildren(...[{ id: "todas", nombre: "Todas" }, ...config.categorias].map((c) => {
      const total = c.id === "todas" ? productos.length : productos.filter((p) => p.categoria === c.id || p.categoria === "*").length;
      const b = boton(`${c.nombre} (${total})`, () => { categoriaVista = c.id; $("#form-cat").hidden = true; pintarCategorias(); filtrar(); });
      b.ariaPressed = String(c.id === categoriaVista);
      return b;
    }));
    const actual = categoriaActual();
    $("#cat-renombrar").hidden = $("#cat-eliminar").hidden = !actual;
    $("#nuevo").textContent = actual ? `+ Nuevo producto en ${actual.nombre}` : "+ Nuevo producto";
  }

  // Solo se escribe la lista de categorías; el resto de la configuración no se toca.
  async function guardarCategorias(categorias, listo) {
    if (!(await intentar($("#nota-cat"), () => F.setDoc(F.doc(db, "config", "sitio"), { categorias }, { merge: true }), listo))) return false;
    anotar("Cambió las categorías");
    config = { ...config, categorias };
    enviarBorrador();
    document.querySelectorAll('#lista select[name="categoria"]').forEach((s) => opcionesCategoria(s, s.value));
    return true;
  }

  let renombrando = "";
  function abrirFormCategoria(actual) {
    renombrando = actual?.id || "";
    $("#cat-nombre").value = actual?.nombre || "";
    $("#form-cat").hidden = false;
    $("#cat-nombre").focus();
  }
  $("#cat-nueva").onclick = () => abrirFormCategoria();
  $("#cat-renombrar").onclick = () => abrirFormCategoria(categoriaActual());
  $("#cat-cancelar").onclick = () => ($("#form-cat").hidden = true);
  $("#form-cat").onsubmit = async (e) => {
    e.preventDefault();
    const nombre = $("#cat-nombre").value.trim();
    if (!nombre) return;
    if (config.categorias.some((c) => c.id !== renombrando && c.nombre.toLowerCase() === nombre.toLowerCase()))
      return void ($("#nota-cat").textContent = " Ya existe una categoría con ese nombre.");
    const id = renombrando || `${slug(nombre)}-${Date.now().toString(36)}`;
    const categorias = renombrando
      ? config.categorias.map((c) => (c.id === id ? { id, nombre } : c))
      : [...config.categorias, { id, nombre }];
    if (!(await guardarCategorias(categorias, "Categoría guardada ✓"))) return;
    categoriaVista = id;
    $("#form-cat").hidden = true;
    pintarCategorias(); filtrar();
  };
  $("#cat-eliminar").onclick = async () => {
    const actual = categoriaActual();
    if (!confirm(`¿Eliminar la categoría "${actual.nombre}"? Sus productos no se borran: pasan a General.`)) return;
    const afectados = productos.filter((p) => p.categoria === actual.id);
    const ok = await intentar($("#nota-cat"), async () => {
      for (const p of afectados) { await escribir({ ...p, categoria: "" }); p.categoria = ""; }
    });
    if (!ok || !(await guardarCategorias(config.categorias.filter((c) => c.id !== actual.id), "Categoría eliminada ✓"))) return;
    pintarCategorias(); filtrar();
  };

  function pintarLista() {
    $("#lista").replaceChildren(...productos.map(ficha));
    pintarCategorias();
    filtrar();
    verEliminados();
  }
  function verEliminados() {
    const borrados = PRODUCTOS.filter((p) => cambios.get(p.id)?.eliminado);
    $("#restaurar").hidden = !borrados.length;
    $("#restaurar").textContent = `Recuperar eliminados (${borrados.length})`;
    $("#restaurar").onclick = async () => {
      const ok = await intentar($("#estado"), async () => {
        for (const p of borrados) await F.deleteDoc(F.doc(db, "productos", p.id));
      }, "Productos recuperados con sus datos originales ✓");
      if (ok) { borrados.forEach((p) => cambios.delete(p.id)); productos = unirCatalogo(cambios); pintarLista(); }
    };
  }

  $("#buscar").oninput = filtrar;
  $("#nuevo").onclick = async () => {
    const p = {
      id: F.doc(F.collection(db, "productos")).id, codigo: "", categoria: categoriaActual()?.id || "", nombre: "Producto nuevo",
      descripcion: "", imagenes: [], precio: null, sinPrecio: false, tallas: [...TALLAS], disponible: true,
      visible: false, orden: Math.min(0, ...productos.map((x) => x.orden)) - 10
    };
    if (!(await intentar($("#estado"), () => escribir(p), "Producto creado. Complétalo y márcalo como visible."))) return;
    productos.unshift(p);
    const nodo = ficha(p);
    nodo.open = true;
    $("#lista").prepend(nodo);
    $("#buscar").value = ""; pintarCategorias(); filtrar();
    nodo.scrollIntoView();
  };

  document.querySelectorAll("[data-masivo]").forEach((b) => (b.onclick = async () => {
    const modo = b.dataset.masivo;
    const valor = Number($("#precio-todos").value);
    if (modo === "fijo" && !(valor >= 1000)) return estado("Escribe primero un precio de al menos $1.000.");
    if (!confirm(`${b.textContent}: se cambiará el precio de ${productos.length} productos. ¿Continuar?`)) return;
    const hecho = await intentar($("#estado"), async () => {
      for (const p of productos) await escribir({ ...p, sinPrecio: modo === "sin", precio: modo === "fijo" ? valor : null });
    }, "Precios actualizados ✓");
    if (hecho) anotar(`Cambió el precio de todos (${b.textContent})`);
    productos = unirCatalogo(cambios);
    pintarLista();
  }));

  document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => {
    document.querySelectorAll("[data-tab]").forEach((x) => {
      x.ariaPressed = String(x === b);
      $("#tab-" + x.dataset.tab).hidden = x !== b;
    });
    const enEditor = b.dataset.tab === "sitio";
    $(".admin").classList.toggle("ancha", enEditor);
    if (enEditor) {
      if (!previa.getAttribute("src")) previa.src = "./?editar";
      ajustarVista();
    }
  }));

  // Vista previa en vivo.
  let leerBorrador = null;
  let equipo = innerWidth < 900 ? 390 : 1280;
  const previa = $("#previa");
  // Las categorías se guardan aparte (pestaña Productos), así que se toman de lo guardado.
  const enviarBorrador = () => leerBorrador && previa.contentWindow?.postMessage(
    { tipo: "borrador", config: { ...leerBorrador(), categorias: config.categorias } }, location.origin);
  const cambio = () => { $("#pendiente").hidden = false; enviarBorrador(); };

  function ajustarVista() {
    const marco = $("#marco");
    if (!marco.clientWidth) return;
    const escala = Math.min(1, marco.clientWidth / equipo);
    previa.style.width = equipo + "px";
    previa.style.height = marco.clientHeight / escala + "px";
    previa.style.transform = `scale(${escala})`;
    previa.style.marginLeft = Math.max(0, (marco.clientWidth - equipo * escala) / 2) + "px";
    document.querySelectorAll("[data-equipo]").forEach((b) => (b.ariaPressed = String(Number(b.dataset.equipo) === equipo)));
  }
  document.querySelectorAll("[data-equipo]").forEach((b) => (b.onclick = () => { equipo = Number(b.dataset.equipo); ajustarVista(); }));
  $("#recargar").onclick = () => (previa.src = "./?editar");
  addEventListener("resize", ajustarVista);

  addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== previa.contentWindow) return;
    const { tipo, campo: k, id } = e.data || {};
    if (tipo === "listo") return void enviarBorrador();
    if (tipo === "producto" || k === "categorias") {
      document.querySelector('[data-tab="productos"]').click();
      categoriaVista = "todas";
      $("#buscar").value = "";
      pintarCategorias(); filtrar();
      const nodo = [...$("#lista").children].find((n) => n.producto.id === id);
      if (nodo) { nodo.open = true; nodo.scrollIntoView(); }
      else $("#cats").scrollIntoView({ block: "center" });
      return;
    }
    const destino = $("#form-sitio").querySelector(`[data-campo="${CSS.escape(k || "")}"]`);
    if (!destino) return;
    destino.scrollIntoView({ block: "center", behavior: "smooth" });
    destino.querySelector("input:not([type=file]), textarea")?.focus({ preventScroll: true });
    destino.classList.add("resaltado");
    setTimeout(() => destino.classList.remove("resaltado"), 1600);
  });

  function pintarSitio() {
    const leer = {};
    const marcar = (k, nodo) => ((nodo.dataset.campo = k), nodo);
    const texto = (k, nombre, props = {}) => {
      const c = el(props.rows ? "textarea" : "input", { maxLength: 600, value: config[k] ?? "", ...props });
      leer[k] = () => c.value.trim();
      return marcar(k, campo(nombre, c));
    };
    const marca = (k, nombre) => {
      const c = casilla(nombre, config[k]);
      leer[k] = () => c.input.checked;
      return marcar(k, c.label);
    };
    const color = (k, nombre) => {
      const c = el("input", { type: "color", value: config[k] });
      leer[k] = () => c.value;
      return marcar(k, campo(nombre, c));
    };
    // Lista editable de filas con dos o una columna.
    const lista = (k, columnas, nuevo) => {
      const caja = el("div");
      const fila = (item) => {
        const entradas = columnas.map(([prop, nombre]) => {
          const input = el("input", { value: item[prop] || "", maxLength: 40 });
          return { prop, input, label: campo(nombre, input) };
        });
        const nodo = el("div", { className: "fila-doble" }, ...entradas.map((x) => x.label));
        nodo.append(boton("×", () => { nodo.remove(); cambio(); }, "chico peligro"));
        nodo.valor = () => ({ ...item, ...Object.fromEntries(entradas.map((x) => [x.prop, x.input.value.trim()])) });
        return nodo;
      };
      caja.append(...config[k].map(fila));
      leer[k] = () => [...caja.children].map((n) => n.valor()).filter((x) => x[columnas[0][0]]);
      return marcar(k, el("div", {}, caja, boton(nuevo, () => caja.append(fila({})))));
    };

    let banner = config.banner;
    const vista = el("img", { alt: "Banner actual" });
    ponerFoto(vista, banner);
    const archivo = el("input", { type: "file", accept: "image/*" });
    const nota = el("span", { role: "status" }), notaGuardar = el("span", { role: "status" });
    archivo.onchange = async () => {
      if (!archivo.files[0]) return;
      await intentar(nota, async () => { banner = await subirFoto(archivo.files[0]); ponerFoto(vista, banner); },
        "Imagen cargada. Toca Guardar para publicarla.");
      archivo.value = "";
      cambio();
    };
    const original = boton("Usar el volante original", () => { banner = CONFIG.banner; ponerFoto(vista, banner); cambio(); });

    const bloque = (titulo, ...hijos) => el("div", { className: "bloque" }, el("h2", { textContent: titulo }), ...hijos);
    $("#form-sitio").replaceChildren(
      bloque("WhatsApp de pedidos",
        texto("whatsapp", "Número que recibe las compras", { type: "tel", required: true, pattern: "[0-9 +]{10,18}", placeholder: "313 275 82 71" }),
        texto("mensajeWa", "Mensaje del botón Escríbeme", { rows: 2 })),
      bloque("Encabezado", texto("marca", "Nombre del negocio", { required: true }), texto("submarca", "Subtítulo"),
        texto("aviso", "Anuncio destacado (vacío para no mostrar)")),
      bloque("Portada", marca("mostrarPortada", "Mostrar la portada"), texto("sobre", "Texto pequeño"), texto("titulo", "Título"),
        texto("texto", "Descripción", { rows: 3 }), marca("mostrarBanner", "Mostrar la imagen"),
        el("div", { className: "miniaturas" }, el("figure", {}, vista)),
        marcar("banner", campo("Cambiar imagen (elige una de tu galería)", archivo)), original, nota),
      bloque("Precios", marca("mostrarPrecios", "Mostrar precios en las prendas"),
        marca("mostrarPrecioPortada", "Mostrar el precio de la portada"),
        texto("precioDesde", "Precio general (vacío para quitarlo)", { type: "number", min: 1000, step: 500 }),
        texto("textoPrecio", "Texto sobre el precio de la portada")),
      bloque("Beneficios", marca("mostrarBeneficios", "Mostrar los beneficios"),
        lista("beneficios", [["titulo", "Título"], ["texto", "Detalle"]], "+ Beneficio")),
      bloque("Catálogo", texto("tituloCatalogo", "Título"), texto("nota", "Nota")),
      bloque("Pie de página", texto("frase", "Frase final")),
      bloque("Datos legales (salen en las políticas)",
        el("p", { textContent: "La ley pide identificar a quien vende. Completa estos datos antes de publicar." }),
        texto("legalNombre", "Nombre completo o razón social"), texto("legalDocumento", "NIT o cédula"),
        texto("legalDireccion", "Dirección para notificaciones"), texto("legalCiudad", "Ciudad"),
        texto("legalCorreo", "Correo de contacto", { type: "email" }), texto("textoCambios", "Tu política de cambios", { rows: 4 }),
        el("a", { href: "politicas.html", target: "_blank", rel: "noopener", textContent: "Ver las políticas" })),
      bloque("Colores", color("colorPrincipal", "Botones"), color("colorOscuro", "Encabezado y títulos"), color("colorFondo", "Fondo")),
      el("div", { className: "acciones-fila" }, el("button", { className: "btn", textContent: "Guardar página" }),
        boton("Volver a los originales", async () => {
          if (!confirm("¿Restaurar los textos, colores y categorías originales?")) return;
          const anterior = config.banner;
          if (!(await intentar($("#estado"), () => F.deleteDoc(F.doc(db, "config", "sitio")), "Valores originales restaurados ✓"))) return;
          config = unirConfig(); pintarSitio(); pintarLista();
          await limpiarFoto(anterior);
        }, "chico peligro")),
      notaGuardar);

    const borrador = () => {
      const nuevo = Object.fromEntries(Object.entries(leer).map(([k, f]) => [k, f()]));
      nuevo.precioDesde = nuevo.precioDesde ? Number(nuevo.precioDesde) : null;
      // Un celular colombiano sin indicativo recibe el 57.
      nuevo.whatsapp = nuevo.whatsapp.replace(/\D/g, "").replace(/^(3\d{9})$/, "57$1");
      nuevo.categorias = config.categorias;
      nuevo.banner = banner;
      return nuevo;
    };
    leerBorrador = borrador;
    $("#form-sitio").oninput = $("#form-sitio").onchange = (e) => { if (e.target.type !== "file") cambio(); };
    $("#pendiente").hidden = true;
    enviarBorrador();

    $("#form-sitio").onsubmit = async (e) => {
      e.preventDefault();
      const nuevo = borrador();
      const anterior = config.banner;
      if (!(await intentar(notaGuardar, () => F.setDoc(F.doc(db, "config", "sitio"), nuevo)))) return;
      anotar("Guardó los cambios de la página");
      config = unirConfig(nuevo);
      $("#pendiente").hidden = true;
      enviarBorrador();
      pintarLista();
      if (anterior !== banner) await limpiarFoto(anterior);
    };
  }
} catch (err) {
  console.error(err);
  estado("No se pudo cargar el panel. Revisa tu conexión.");
}
