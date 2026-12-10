import { PRODUCTOS, PRECIO_DESDE, aplicarCambios, pesos } from "./productos.js";
import { firebaseConfig, SDK } from "./firebase-config.js";

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};
const estado = (t) => ($("#estado").textContent = t);

try {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore-lite.js`)
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);

  $("#entrar").onclick = () => A.signInWithPopup(auth, new A.GoogleAuthProvider())
    .catch((e) => estado("No se pudo iniciar sesión: " + e.code));
  $("#salir").onclick = () => A.signOut(auth);

  A.onAuthStateChanged(auth, async (user) => {
    $("#entrar").hidden = !!user;
    $("#salir").hidden = !user;
    $("#lista").replaceChildren();
    if (!user) return estado("Inicia sesión para editar el catálogo.");
    try {
      const permiso = await F.getDoc(F.doc(db, "admins", user.uid));
      if (!permiso.exists()) return estado(`Tu cuenta aún no tiene permiso. En Firestore crea el documento admins/${user.uid}`);
      const snap = await F.getDocs(F.collection(db, "productos"));
      const cambios = new Map(snap.docs.map((d) => [d.id, d.data()]));
      $("#lista").replaceChildren(...PRODUCTOS.map((p) => ficha(aplicarCambios(p, cambios.get(p.id)))));
      estado(`Deja el precio vacío para mostrar "Desde ${pesos(PRECIO_DESDE)}".`);
    } catch (e) {
      estado("Error al leer Firestore: " + (e.code || e.message));
    }
  });

  function ficha(p) {
    const nombre = el("input", { value: p.nombre, maxLength: 60, required: true });
    const precio = el("input", { type: "number", value: p.precio ?? "", min: 1000, step: 500 });
    const tallas = el("input", { value: p.tallas.join(", ") });
    const descripcion = el("textarea", { value: p.descripcion, rows: 2, maxLength: 200 });
    const disponible = el("input", { type: "checkbox", checked: p.disponible });
    const visible = el("input", { type: "checkbox", checked: p.visible });
    const nota = el("span", { role: "status" });
    const form = el("form", { className: "ficha" },
      el("img", { src: p.imagenes[0], alt: "" }),
      el("div", {},
        el("label", {}, `Nombre (${p.codigo})`, nombre),
        el("label", {}, "Precio en pesos", precio),
        el("label", {}, "Tallas separadas por coma", tallas),
        el("label", {}, "Descripción", descripcion),
        el("label", { className: "check" }, disponible, "Disponible"),
        el("label", { className: "check" }, visible, "Visible en el catálogo"),
        el("button", { className: "btn", textContent: "Guardar" }), nota));
    form.onsubmit = async (e) => {
      e.preventDefault();
      nota.textContent = " Guardando…";
      try {
        await F.setDoc(F.doc(db, "productos", p.id), {
          nombre: nombre.value.trim(),
          precio: precio.value ? Number(precio.value) : null,
          tallas: tallas.value.split(",").map((t) => t.trim().toUpperCase()).filter(Boolean),
          descripcion: descripcion.value.trim(),
          disponible: disponible.checked,
          visible: visible.checked
        });
        nota.textContent = " Guardado ✓";
      } catch (err) {
        nota.textContent = " No se guardó: " + err.code;
      }
    };
    return form;
  }
} catch (err) {
  estado("No se pudo cargar Firebase. Revisa tu conexión.");
}
