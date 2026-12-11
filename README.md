# MiBodegaControl — Prototipo PFS 2

Prototipo funcional de inventario, ventas y control de vencimientos para
bodegas de barrio. Evoluciona el PFS 1 con historial de ventas, anulación con
reposición de stock, reportes exportables, auditoría visible, configuración del
negocio y gestión completa de usuarios.

La persistencia usa **PostgreSQL administrado en Neon**. La API está escrita con
`pg` y recibe la conexión por `DATABASE_URL`.

## Requisitos

- Node.js 24 o superior.
- Una base PostgreSQL en Neon.
- npm 11.

## Configuración

Crea `.env.local` en esta carpeta:

```env
DATABASE_URL=postgresql://usuario:password@ep-...-pooler.../bd_MiBodegaControl?sslmode=require
JWT_SECRET=una-cadena-larga-y-aleatoria
```

`.env.local`, `.env`, `.env.production` y `.neon` están excluidos de Git.

La API ejecuta `db/schema.pg.sql` al arrancar y siembra la base si está vacía.

## Primera ejecución

```powershell
cd "SEMANA-14\prototipo"
npm install
npm run build
npm start
```

Abrir `http://localhost:4000`.

## Usuarios demo

| Correo | Contraseña | Perfil |
|---|---|---|
| `admin@mibodega.pe` | `Admin123!` | Administrador |
| `cajero@mibodega.pe` | `Cajero123!` | Cajero |

## Módulos del PFS 2

- Catálogo e inventario con stock mínimo, baja y reactivación.
- Recepciones con lotes, vencimientos y comprobante en `BYTEA`.
- Ventas con FEFO, historial, detalle, comprobante interno y anulación.
- Reportes por periodo, productos más vendidos y exportación CSV.
- Vencimientos, alertas y umbral configurable de días.
- Usuarios con edición, reactivación y restablecimiento de contraseña.
- Bitácora de auditoría y configuración del negocio.

## Comandos

| Comando | Uso |
|---|---|
| `npm run build` | Compila la SPA en `web/dist` |
| `npm start` | API en el puerto 4000 y SPA servida |
| `npm run dev:api` | API con recarga automática |
| `npm run dev:web` | Vite en 5173 con proxy a la API |
| `npm test` | Pruebas P0–P13 contra el branch `test` de Neon |
| `npm run evidencias` | Genera `db/evidencias.html` y el reporte de pruebas |
| `npm run db:reset` | Reinicia una base descartable; requiere `NEON_BRANCH=test` |
| `npm run demo:comprobante` | Genera `ejemplos/comprobante-demo.pdf` |

## Pruebas contra Neon

Las pruebas son destructivas: eliminan el esquema `public` antes de empezar.
Por eso requieren el branch `test`:

```powershell
neon checkout test
npm test
neon checkout production
```

Si no usas la CLI, define `NEON_BRANCH=test` y `DATABASE_URL` apuntando a una
base descartable. Nunca ejecutes `npm test` contra producción.

## Estructura

```
api/        Express 5, pg y seguridad JWT
web/        React 19 + TypeScript + Vite
db/         schema.pg.sql, sembrado y evidencias
pruebas/    smoke.mjs y reporte HTML
almacen/    reservado para compatibilidad local
ejemplos/   archivo de ejemplo para adjuntar
```

## Para la demostración

1. Ejecutar `npm start`.
2. Entrar como administrador.
3. Seguir el guion de `SEMANA-14\guion-video.md`.
4. Adjuntar `ejemplos/comprobante-demo.pdf` en una recepción.
5. Registrar una venta, abrir su comprobante y anularla.
6. Exportar el CSV de reportes y revisar la bitácora.
