import fs from 'node:fs';
import path from 'node:path';
import '../api/src/env.js';
import { pool } from '../api/src/db.js';

const RAIZ = path.resolve(import.meta.dirname, '..');

const tablas = ['negocio', 'usuario', 'producto', 'lote', 'recepcion', 'detalle_recepcion', 'comprobante', 'venta', 'detalle_venta', 'movimiento', 'alerta', 'bitacora'];
const conteos = [];
for (const tabla of tablas) {
  const { rows } = await pool.query(`SELECT COUNT(*)::int AS total FROM ${tabla}`);
  conteos.push({ tabla, filas: rows[0].total });
}

const { rows: stock } = await pool.query(`
  SELECT p.nombre, p.categoria, p.stock_minimo,
         COALESCE(SUM(l.cantidad_disponible), 0) AS stock
  FROM producto p LEFT JOIN lote l ON l.producto_id = p.id
  WHERE p.activo = 1
  GROUP BY p.id, p.nombre, p.categoria, p.stock_minimo
  ORDER BY p.nombre
`);

const { rows: integridad } = await pool.query(`
  SELECT l.id AS lote, p.nombre AS producto,
         l.cantidad_disponible,
         COALESCE(SUM(m.cantidad), 0) AS saldo_movimientos
  FROM lote l
  JOIN producto p ON p.id = l.producto_id
  LEFT JOIN movimiento m ON m.lote_id = l.id
  GROUP BY l.id, p.nombre, l.cantidad_disponible
  HAVING l.cantidad_disponible <> COALESCE(SUM(m.cantidad), 0)
`);

const { rows: ventas } = await pool.query(`
  SELECT v.fecha, v.total, v.estado, u.nombre AS usuario,
         (SELECT COUNT(*)::int FROM detalle_venta d WHERE d.venta_id = v.id) AS lineas
  FROM venta v JOIN usuario u ON u.id = v.usuario_id
  ORDER BY v.fecha DESC LIMIT 6
`);

const filasConteo = conteos.map((fila) => `<tr><td>${fila.tabla}</td><td class="num">${fila.filas}</td></tr>`).join('');
const filasStock = stock.map((fila) => `<tr><td>${fila.nombre}</td><td>${fila.categoria || '—'}</td><td class="num">${Number(fila.stock).toFixed(0)}</td><td class="num">${Number(fila.stock_minimo).toFixed(0)}</td></tr>`).join('');
const filasVentas = ventas.map((fila) => `<tr><td>${new Date(fila.fecha).toLocaleString('es-PE')}</td><td>${fila.usuario}</td><td class="num">${fila.lineas}</td><td class="num">S/ ${Number(fila.total).toFixed(2)}</td><td>${fila.estado}</td></tr>`).join('');

const integridadHtml = integridad.length
  ? `<table><thead><tr><th>Lote</th><th>Producto</th><th class="num">Disponible</th><th class="num">Movimientos</th></tr></thead><tbody>${integridad.map((fila) => `<tr><td>${fila.lote}</td><td>${fila.producto}</td><td class="num">${fila.cantidad_disponible}</td><td class="num">${fila.saldo_movimientos}</td></tr>`).join('')}</tbody></table>`
  : '<div class="ok">Consulta sin diferencias: el saldo de cada lote coincide con la suma de sus movimientos.</div>';

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Evidencias PostgreSQL — MiBodegaControl</title>
<style>
  :root{--tinta:#201e1a;--suave:#6f695f;--linea:#e4ded1;--fondo:#faf8f2;--papel:#fffdf8;--azul:#145a75;--verde:#2f6b4f}
  *{box-sizing:border-box} body{margin:0;background:var(--fondo);color:var(--tinta);font:14px/1.5 "Segoe UI",system-ui,sans-serif}
  .marco{width:min(1000px,calc(100% - 48px));margin:0 auto;padding:28px 0 40px}
  header{display:flex;align-items:center;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--linea)}
  .logo{width:34px;height:34px;border-radius:8px;background:var(--tinta);color:#fff;display:grid;place-items:center;font-weight:700}
  h1{font-family:Georgia,serif;font-size:28px;margin:18px 0 4px}
  h2{font-family:Georgia,serif;font-size:18px;margin:26px 0 8px}
  .sub{color:var(--suave);font-size:13px;margin-bottom:16px}
  .rejilla{display:grid;grid-template-columns:1fr 1fr;gap:18px}
  .panel{background:var(--papel);border:1px solid var(--linea);border-radius:10px;padding:16px 18px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th{text-align:left;text-transform:uppercase;letter-spacing:.06em;font-size:10.5px;color:var(--suave);padding:7px 8px;border-bottom:1px solid var(--linea)}
  td{padding:7px 8px;border-bottom:1px solid #f0ece3}
  tr:last-child td{border-bottom:0}
  .num{text-align:right;font-family:Consolas,monospace}
  .ok{background:#e9f3ed;color:#2f6b4f;border:1px solid #c3ddcd;border-radius:8px;padding:12px 14px;font-size:13px}
  code{background:#f1eee7;padding:1px 5px;border-radius:4px;font-size:12px}
  .sello{display:inline-block;background:#e9f2f6;color:#0f3f52;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:600}
</style></head><body><div class="marco">
  <header><div class="logo">MB</div><div><strong>MiBodegaControl</strong><div class="sub" style="margin:0">Evidencias sobre PostgreSQL · PFS 2</div></div><div style="margin-left:auto" class="sello">${new Date().toLocaleString('es-PE')}</div></header>
  <h1>Modelo implementado y consultas de control</h1>
  <p class="sub">Base Neon <code>bd_MiBodegaControl</code> · 11 tablas operativas + bitácora · consultas ejecutadas con <code>pg</code>.</p>

  <div class="rejilla">
    <div class="panel"><h2 style="margin-top:0">Conteo por tabla</h2><table><thead><tr><th>Tabla</th><th class="num">Filas</th></tr></thead><tbody>${filasConteo}</tbody></table></div>
    <div class="panel"><h2 style="margin-top:0">Integridad del stock</h2>${integridadHtml}<p class="sub" style="margin:12px 0 0">La consulta compara <code>lote.cantidad_disponible</code> con la suma de <code>movimiento.cantidad</code>.</p></div>
  </div>

  <h2>Stock por producto</h2>
  <div class="panel"><table><thead><tr><th>Producto</th><th>Categoría</th><th class="num">Stock</th><th class="num">Mínimo</th></tr></thead><tbody>${filasStock}</tbody></table></div>

  <h2>Últimas ventas registradas</h2>
  <div class="panel"><table><thead><tr><th>Fecha</th><th>Usuario</th><th class="num">Líneas</th><th class="num">Total</th><th>Estado</th></tr></thead><tbody>${filasVentas}</tbody></table></div>
</div></body></html>`;

fs.writeFileSync(path.join(RAIZ, 'db', 'evidencias.html'), html);
await pool.end();
console.log('Evidencias generadas en db/evidencias.html');
