# MiBodegaControl — Prototipo PFS 2

Prototipo funcional de inventario, ventas y control de vencimientos para
bodegas de barrio. Evoluciona el PFS 1 con historial de ventas, anulación con
reposición de stock, reportes exportables, auditoría visible, configuración del
negocio y gestión completa de usuarios.

## Requisitos

- Node.js 24 o superior (incluye `node:sqlite`).
- npm 11.

No requiere PostgreSQL, Docker ni cuentas externas.

## Primera ejecución

```powershell
cd "SEMANA-14\prototipo"
npm install
npm run build
npm start
```

Abrir `http://localhost:4000`.

La base `db/mibodega.db` se crea y se siembra sola en el primer arranque.

## Usuarios demo

| Correo | Contraseña | Perfil |
|---|---|---|
| `admin@mibodega.pe` | `Admin123!` | Administrador |
| `cajero@mibodega.pe` | `Cajero123!` | Cajero |

## Módulos del PFS 2

- Catálogo e inventario con stock mínimo, baja y reactivación.
- Recepciones con lotes, vencimientos y comprobante adjunto.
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
| `npm test` | Pruebas P0–P13 y archivo `pruebas/resultados.txt` |
| `npm run evidencias` | Genera evidencias de base y reporte HTML |
| `npm run db:reset` | Borra la base para volver a sembrar |
| `npm run demo:comprobante` | Genera `ejemplos/comprobante-demo.pdf` |

## Estructura

```
api/        Express 5, módulos y seguridad JWT
web/        React 19 + TypeScript + Vite
db/         schema.sql, sembrado y base
pruebas/    smoke.mjs y reporte HTML
almacen/    comprobantes cargados (simula S3)
ejemplos/   archivo de ejemplo para adjuntar
```

## Para la demostración

1. Ejecutar `npm start`.
2. Entrar como administrador.
3. Seguir el guion de `SEMANA-14\guion-video.md`.
4. Adjuntar `ejemplos/comprobante-demo.pdf` en una recepción.
5. Registrar una venta, abrir su comprobante y anularla.
6. Exportar el CSV de reportes y revisar la bitácora.
