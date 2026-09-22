# WhoPaidMost.com — guía de despliegue (30–45 min)

Sitio de una página: ranking de 10 puestos ordenado por dinero pagado. Stripe cobra y actualiza solo; Zelle lo apruebas tú en `/admin`.

## 0. Cuentas que necesitas
- GitHub (gratis) — para subir el código.
- Vercel (gratis) — hosting. Entra con tu GitHub.
- Stripe (ya la estás abriendo).
- Namecheap — el dominio whopaidmost.com.

## 1. Subir el código a GitHub
1. Crea un repositorio nuevo en github.com llamado `whopaid` (privado).
2. Sube esta carpeta completa (botón "uploading an existing file" y arrastra todo, o con git: `git init && git add . && git commit -m "whopaid" && git branch -M main && git remote add origin <url> && git push -u origin main`).

## 2. Crear el proyecto en Vercel
1. vercel.com → Add New → Project → importa `whopaid`. Framework: Next.js (lo detecta solo). Deploy (va a fallar la primera vez por falta de variables; es normal).
2. Pestaña **Storage** → Create Database → **Neon Postgres** (gratis) → Connect to project. Esto crea sola la variable `DATABASE_URL`.
3. **Settings → Environment Variables**, añade:
   - `STRIPE_SECRET_KEY` = sk_live_… (Stripe → Developers → API keys)
   - `ADMIN_PASSWORD` = una contraseña larga
   - `SITE_URL` = `https://whopaidmost.com` (mientras no tengas el dominio: la URL `https://whopaid.vercel.app` que te dio Vercel)
   - `ZELLE_CONTACT` = el correo o teléfono de tu Zelle
   - `STRIPE_WEBHOOK_SECRET` = lo obtienes en el paso 3
4. **Deployments → Redeploy**.

## 3. Conectar el webhook de Stripe (lo que hace que el ranking se actualice solo)
1. Stripe → Developers → **Webhooks** → Add endpoint.
2. URL: `https://whopaidmost.com/api/webhook` (o la de vercel.app mientras tanto).
3. Eventos: selecciona solo `checkout.session.completed`.
4. Guarda → copia el **Signing secret** (whsec_…) → pégalo en Vercel como `STRIPE_WEBHOOK_SECRET` → Redeploy.

## 4. Dominio
1. Vercel → Settings → Domains → añade `whopaidmost.com` y `www.whopaidmost.com`.
2. En Namecheap → Domain → Advanced DNS: registro **A** `@` → `76.76.21.21` y **CNAME** `www` → `cname.vercel-dns.com`. Tarda de 5 min a 2 h.
3. Cambia `SITE_URL` a `https://whopaidmost.com` y la URL del webhook en Stripe. Redeploy.

## 5. Probar (obligatorio antes de publicar nada)
1. Abre el sitio, lista un negocio con $1 y tu propia tarjeta. Debe volver a `/success` y aparecer en el ranking en segundos.
2. Si aparece la página de éxito pero NO el ranking: el webhook está mal (revisa `STRIPE_WEBHOOK_SECRET` y la URL). En Stripe → Webhooks ves cada intento y su error.
3. Haz un pago Zelle de prueba: elige Zelle, anota la referencia, entra a `https://whopaidmost.com/admin` (usuario: cualquiera, contraseña: `ADMIN_PASSWORD`), Approve.
4. Pon un negocio a superar a otro con el botón "+$X to pass".
5. Pega el enlace en un DM de X o WhatsApp: debe salir la imagen con el top 5.

## 6. Operación diaria
- `/admin`: aprobar Zelle, ocultar entradas que rompan las reglas.
- Stripe → Payments: ves cada cobro; ahí se responden disputas (adjunta los Términos y el checkbox de "non-refundable").
- Los correos `pay@` y `report@whopaidmost.com`: créalos como redirección gratis en Namecheap (Email Forwarding) hacia tu correo.

## Estructura
```
app/page.tsx          ranking + estadísticas (servidor)
app/BidForm.tsx       formulario de pago (cliente)
app/api/checkout      crea la sesión de Stripe Checkout
app/api/webhook       recibe el pago confirmado y actualiza el ranking
app/api/zelle         registra un pago Zelle pendiente
app/admin, api/admin  panel: aprobar Zelle, ocultar entradas
app/go/[id]           cuenta el clic y redirige al negocio
app/success           "You're #N" + botones de compartir
app/terms             términos
app/opengraph-image   imagen automática para X/WhatsApp
lib/db.ts             base de datos, reglas (SLOTS=10, mínimo $1)
middleware.ts         contraseña de /admin
```
Para cambiar el giro: `SLOTS` y `MIN_CENTS` en `lib/db.ts`.
