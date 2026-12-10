# Catálogo de pijamas · Temporada Navidad

Catálogo web con pedido por WhatsApp y panel de administración. HTML, CSS y JavaScript sin compilación, con Firebase (proyecto `catalogo-mama-3a79d`).

## Estructura
- `public/index.html`: catálogo
- `public/admin.html`: panel para productos, precios, fotos y textos de la página
- `public/js/productos.js`: productos y textos originales (lo editado en el panel se guarda en Firestore)
- `public/img/`: fotos
- `firestore.rules`: lectura pública, escritura solo para administradores

## Ver en local
    python -m http.server 8000 --directory public

## Publicar
    npm install -g firebase-tools
    firebase login
    firebase deploy

`firebase deploy` publica la página y las reglas de Firestore. Las dos son necesarias para que el panel pueda guardar fotos y textos.

## Administradores
- El dueño está fijado por correo en `firestore.rules` (función `esDueno`).
- El dueño agrega o quita administradores en `/admin.html`, pestaña "Administradores".
- Las reglas deben estar publicadas: `firebase deploy`.

## Políticas y datos legales

- `politicas.html` reúne términos, tratamiento de datos, cambios, garantía, retracto y PQR.
- Completa tus datos en el panel: Página → Datos legales. Los campos vacíos no se muestran.
- Si cambias el contenido de las políticas, actualiza `VERSION_POLITICAS` en `public/js/productos.js` y la fecha en `politicas.html`.
- El texto es una base y conviene que lo revise un abogado.
