# Despliegue de MiBodegaControl

Arquitectura recomendada: **un solo Web Service en Render** que sirve la API y
la SPA compilada. La base está en **Neon PostgreSQL** y los comprobantes se
guardan en la columna `BYTEA` de la tabla `comprobante`; no hace falta disco.

```
Usuario
  │
  ▼
Render (Express + React build)
  │
  ▼
Neon PostgreSQL
```

## 1. Repositorio

El repositorio debe tener como raíz esta carpeta (`SEMANA-14/prototipo`), no la
carpeta `SEMANA-14` completa.

```powershell
git init
git add .
git commit -m "PFS 2 con PostgreSQL y despliegue"
git remote add origin https://github.com/USUARIO/mibodegacontrol.git
git push -u origin main
```

Comprueba que `.env.local`, `.env.production`, `.neon`, `node_modules` y
`web/dist` no se suban.

## 2. Neon

1. Usa el branch `production` para la app.
2. Copia la connection string **pooled** desde **Connect**.
3. Crea un branch `test` para las pruebas:

```powershell
neon checkout test
npm test
neon checkout production
```

El esquema se crea solo al arrancar la API (`db/schema.pg.sql`).

## 3. Render

### Opción con Blueprint

1. En Render: **New → Blueprint**.
2. Conecta el repositorio.
3. Render leerá `render.yaml`.
4. Cuando pida `DATABASE_URL`, pega la cadena pooled de Neon.
5. Despliega.

### Opción manual

- Tipo: **Web Service**.
- Runtime: **Node**.
- Build: `npm ci && npm run build`.
- Start: `npm start`.
- Health check: `/api/health`.
- Variables:
  - `NODE_VERSION=24.15.0`
  - `DATABASE_URL=<cadena pooled de Neon>`
  - `JWT_SECRET=<cadena larga y aleatoria>`
  - `SEED_ON_START=1`

No agregues disco: la persistencia está en Neon.

## 4. Verificación

1. Abrir `https://TU-SERVICIO.onrender.com/api/health`.
2. Entrar con `admin@mibodega.pe` / `Admin123!`.
3. Crear un producto, una recepción y adjuntar un PDF.
4. Registrar una venta, abrir el comprobante y anularla.
5. Exportar el CSV de reportes y revisar la bitácora.
6. Reiniciar el servicio desde Render y confirmar que los datos siguen.

En el plan free el servicio se duerme tras 15 minutos sin tráfico. Para la
exposición, abre la URL unos minutos antes.

## 5. Dominio y video

- Render entrega `https://TU-SERVICIO.onrender.com`.
- Opcional: **Settings → Custom Domain**.
- Actualiza la sección 5.3 del PDF y el guion del video con la URL pública.

## 6. Rollback

- Código: revierte el commit y vuelve a desplegar en Render.
- Base: Neon conserva historial; no borres el branch `production`.
- Pruebas: nunca ejecutes `npm test` contra `production`; usa el branch `test`.

## Notas

- `SEED_ON_START=1` solo siembra cuando la tabla `negocio` está vacía.
- `JWT_SECRET` debe ser distinto al de desarrollo.
- Si más adelante separas el frontend en Amplify, configura `CORS_ORIGIN` en
  Render con el dominio de Amplify y `VITE_API_URL` en Amplify.
