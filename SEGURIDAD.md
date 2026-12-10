# Seguridad de Catalogo_Mama

## Arquitectura

Sitio estático en Firebase Hosting. No hay servidor propio: el navegador habla directo con Firebase y quien decide qué se puede leer o escribir son las reglas de Firestore.

```
Visitante ──> Hosting (HTML/CSS/JS + cabeceras) ──> Firestore (solo lectura pública)
Admin ──> Google Sign-In ──> Firestore (escritura según reglas)
Visitante ──> WhatsApp (pedido y PQR)
```

```
public/
  index.html, politicas.html, admin.html, 404.html, styles.css, robots.txt, sitemap.xml
  js/productos.js        modelo, valores por defecto y validación en el cliente
  js/app.js              presentación del catálogo
  js/admin.js            panel
  js/fotos.js            lectura de fotos
  js/politicas.js        políticas y PQR
  js/firebase-config.js  configuración pública
firestore.rules          autorización y validación en el servidor
firebase.json            publicación y cabeceras
```

## Base de datos (Firestore)

| Colección | Id | Campos | Leer | Escribir |
|---|---|---|---|---|
| `productos` | id del producto | codigo, categoria, nombre, descripcion, imagenes[], precio, sinPrecio, disponible, visible, tallas[], orden, eliminado | todos | admin |
| `config/sitio` | único | textos, colores, categorias[], WhatsApp, datos legales | todos | admin |
| `fotos` | aleatorio | data (WebP/JPEG en base64, < 400 KB) | todos, de a una | admin |
| `admins` | correo | agregado | dueño o uno mismo | dueño |
| `registro` | aleatorio | quien, accion, cuando | dueño | admin (solo crear) |

Relaciones: `productos.categoria` apunta a `config/sitio.categorias[].id`; `productos.imagenes[]` y `config/sitio.banner` usan `foto:{id}` de `fotos`.
Índices: bastan los automáticos (`registro` se ordena por `cuando`).

## Qué cubre

| Requisito | Estado |
|---|---|
| Contraseñas, fuerza bruta, 2FA | Los maneja Google. El sitio no guarda contraseñas. Activa la verificación en 2 pasos en cada cuenta admin. |
| Sesión | Se cierra al cerrar la pestaña o tras 30 min sin actividad. Firebase no usa cookies HttpOnly y su token dura 1 hora. |
| Roles e IDOR | Reglas de Firestore: dueño, admin y público. |
| Inyección y XSS | Sin SQL; el texto se pinta con `textContent`; reglas con tipos y tamaños; CSP sin scripts en línea. |
| Cabeceras | CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy, COOP. `X-Frame-Options: SAMEORIGIN` porque el editor en vivo muestra la página en un marco propio. |
| CORS y CSRF | No hay API propia ni cookies de sesión. |
| Archivos | Se revisan los primeros bytes, máximo 15 MB, se vuelven a codificar y se guardan con nombre aleatorio. Las reglas solo aceptan WebP o JPEG. |
| Auditoría | Cambios hechos desde el panel. No registra intentos fallidos y un admin malintencionado podría escribir por fuera del panel sin dejar registro. |
| Límite de peticiones | **No cubierto.** Solo existen las cuotas del plan. El siguiente paso es Firebase App Check. |
| Pagos | No hay: el pedido se cierra por WhatsApp. |

## Lista de despliegue

- [ ] `git pull` y `npx.cmd firebase-tools deploy --only "hosting,firestore:rules"`
- [ ] Entrar al panel y comprobar: iniciar sesión, guardar un producto, subir una foto, guardar la página y ver "Actividad reciente"
- [ ] Revisar la consola del navegador (F12): no debe haber errores de "Content Security Policy"
- [ ] Verificación en 2 pasos en las cuentas de Google de dueño y administradores
- [ ] En Firebase > Authentication: solo Google activo y solo tus dominios autorizados
- [ ] En Google Cloud > Credenciales: restringir la API key a `catalogo-mama-3a79d.web.app` y `catalogo-mama-3a79d.firebaseapp.com`
- [ ] Activar App Check (reCAPTCHA) antes de exigirlo en Firestore; requiere un cambio en el código
- [ ] Completar los datos legales en el panel

Si algo falla tras publicar: Firebase > Hosting > historial > revertir, y en Firestore > Reglas, volver a la versión anterior.
