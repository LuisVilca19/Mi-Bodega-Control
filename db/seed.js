import crypto from 'node:crypto';
import { hashPassword } from '../api/src/auth.js';

const rnd = () => crypto.randomUUID();
const ahora = new Date();
const iso = (dias = 0, horas = 0) => new Date(ahora.getTime() + dias * 864e5 + horas * 36e5).toISOString();
const fecha = (dias = 0) => iso(dias).slice(0, 10);

export async function sembrar(db) {
  const negocioId = rnd();
  const adminId = rnd();
  const cajeroId = rnd();

  await db.prepare('INSERT INTO negocio (id, nombre, ruc, direccion, dias_alerta, activo) VALUES (?, ?, ?, ?, 20, 1)')
    .run(negocioId, 'Bodega Doña Rosa', '10456789123', 'Av. Balta 512, Moquegua');

  await db.prepare('INSERT INTO usuario (id, negocio_id, nombre, correo, hash_contrasena, perfil, activo) VALUES (?, ?, ?, ?, ?, ?, 1)')
    .run(adminId, negocioId, 'Luis Vilca', 'admin@mibodega.pe', hashPassword('Admin123!'), 'admin');
  await db.prepare('INSERT INTO usuario (id, negocio_id, nombre, correo, hash_contrasena, perfil, activo) VALUES (?, ?, ?, ?, ?, ?, 1)')
    .run(cajeroId, negocioId, 'Rosa Quispe', 'cajero@mibodega.pe', hashPassword('Cajero123!'), 'cajero');

  const productos = [
    ['leche', 'Leche Gloria 400 g', 'Lácteos', 'und', 4.5, 10],
    ['arroz', 'Arroz Costeño 1 kg', 'Abarrotes', 'bolsa', 5.2, 6],
    ['azucar', 'Azúcar rubia 1 kg', 'Abarrotes', 'bolsa', 4.8, 5],
    ['aceite', 'Aceite Primor 1 L', 'Abarrotes', 'botella', 9.9, 4],
    ['fideos', 'Fideos Don Vittorio 500 g', 'Abarrotes', 'paquete', 3.2, 8],
    ['atun', 'Atún Florida 170 g', 'Abarrotes', 'lata', 4.9, 6],
    ['gaseosa', 'Gaseosa Inca Kola 1.5 L', 'Bebidas', 'botella', 7.5, 6],
    ['agua', 'Agua San Mateo 625 ml', 'Bebidas', 'botella', 2.0, 12],
    ['detergente', 'Detergente Bolívar 780 g', 'Limpieza', 'bolsa', 8.9, 3],
    ['papel', 'Papel higiénico Suave 4 rollos', 'Limpieza', 'paquete', 6.5, 4],
    ['yogurt', 'Yogurt Gloria 1 L', 'Lácteos', 'botella', 6.9, 5],
    ['pan', 'Pan de molde Bimbo 500 g', 'Panadería', 'paquete', 6.2, 3],
    ['chocolate', 'Chocolate Sublime', 'Golosinas', 'und', 2.5, 10],
    ['galletas', 'Galletas Casino', 'Golosinas', 'paquete', 1.5, 12],
  ];

  const porNombre = {};
  for (const [clave, nombre, categoria, unidad, precio, minimo] of productos) {
    const id = rnd();
    await db.prepare('INSERT INTO producto (id, negocio_id, nombre, categoria, unidad, precio_venta, stock_minimo, activo) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
      .run(id, negocioId, nombre, categoria, unidad, precio, minimo);
    porNombre[clave] = { id, nombre, precio };
  }

  async function recepcion(proveedor, diasAtras, lineas) {
    const recepcionId = rnd();
    await db.prepare('INSERT INTO recepcion (id, negocio_id, usuario_id, proveedor, fecha, total) VALUES (?, ?, ?, ?, ?, 0)')
      .run(recepcionId, negocioId, adminId, proveedor, iso(diasAtras));

    let total = 0;
    for (const linea of lineas) {
      const producto = porNombre[linea.producto];
      const loteId = rnd();
      await db.prepare('INSERT INTO lote (id, producto_id, codigo, cantidad_inicial, cantidad_disponible, fecha_vencimiento) VALUES (?, ?, ?, ?, ?, ?)')
        .run(loteId, producto.id, linea.codigo, linea.cantidad, linea.cantidad, fecha(linea.vence));

      const subtotal = Math.round(linea.cantidad * linea.costo * 100) / 100;
      await db.prepare('INSERT INTO detalle_recepcion (id, recepcion_id, producto_id, lote_id, cantidad, costo_unitario, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(rnd(), recepcionId, producto.id, loteId, linea.cantidad, linea.costo, subtotal);

      await db.prepare('INSERT INTO movimiento (id, negocio_id, producto_id, lote_id, usuario_id, tipo, cantidad, motivo, fecha, referencia_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(rnd(), negocioId, producto.id, loteId, adminId, 'entrada', linea.cantidad, `Recepción de ${proveedor}`, iso(diasAtras), recepcionId);

      total += subtotal;
    }

    await db.prepare('UPDATE recepcion SET total = ? WHERE id = ?').run(Math.round(total * 100) / 100, recepcionId);
    return recepcionId;
  }

  await recepcion('Distribuidora Andina', -6, [
    { producto: 'leche', codigo: 'L-2026-01', cantidad: 8, costo: 3.2, vence: 3 },
    { producto: 'leche', codigo: 'L-2026-02', cantidad: 14, costo: 3.25, vence: 40 },
    { producto: 'yogurt', codigo: 'Y-2026-01', cantidad: 4, costo: 3.9, vence: 7 },
    { producto: 'pan', codigo: 'P-2026-01', cantidad: 4, costo: 4.1, vence: 2 },
  ]);

  await recepcion('Comercial Sur', -3, [
    { producto: 'arroz', codigo: 'A-2026-01', cantidad: 10, costo: 4.2, vence: 90 },
    { producto: 'aceite', codigo: 'AC-2026-01', cantidad: 8, costo: 8.1, vence: 120 },
    { producto: 'azucar', codigo: 'Z-2026-01', cantidad: 10, costo: 3.9, vence: 60 },
    { producto: 'fideos', codigo: 'F-2026-01', cantidad: 12, costo: 2.4, vence: 45 },
  ]);

  await recepcion('Mayorista Moquegua', -1, [
    { producto: 'gaseosa', codigo: 'G-2026-01', cantidad: 12, costo: 5.6, vence: 30 },
    { producto: 'agua', codigo: 'AG-2026-01', cantidad: 24, costo: 1.2, vence: 180 },
    { producto: 'detergente', codigo: 'D-2026-01', cantidad: 6, costo: 6.9, vence: 200 },
    { producto: 'papel', codigo: 'PH-2026-01', cantidad: 8, costo: 5.1, vence: 300 },
    { producto: 'chocolate', codigo: 'CH-2026-01', cantidad: 10, costo: 1.8, vence: -2 },
    { producto: 'galletas', codigo: 'GA-2026-01', cantidad: 20, costo: 1.0, vence: 25 },
    { producto: 'atun', codigo: 'AT-2026-01', cantidad: 8, costo: 3.7, vence: 150 },
  ]);

  async function venta(diasAtras, horas, items) {
    const ventaId = rnd();
    const planes = [];

    for (const item of items) {
      const producto = porNombre[item.producto];
      const lotes = await db.prepare(`
        SELECT * FROM lote
        WHERE producto_id = ? AND cantidad_disponible > 0
        ORDER BY CASE WHEN fecha_vencimiento IS NULL THEN 1 ELSE 0 END, fecha_vencimiento, codigo
      `).all(producto.id);

      const disponible = lotes.reduce((suma, lote) => suma + lote.cantidad_disponible, 0);
      if (disponible < item.cantidad) {
        throw new Error(`Stock insuficiente de ${producto.nombre}`);
      }

      let resta = item.cantidad;
      for (const lote of lotes) {
        if (resta <= 0) break;
        const toma = Math.min(lote.cantidad_disponible, resta);
        planes.push({ producto, lote, cantidad: toma });
        resta -= toma;
      }
    }

    await db.prepare('INSERT INTO venta (id, negocio_id, usuario_id, fecha, total, estado) VALUES (?, ?, ?, ?, 0, ?)')
      .run(ventaId, negocioId, cajeroId, iso(diasAtras, horas), 'confirmada');

    let total = 0;
    for (const plan of planes) {
      const subtotal = Math.round(plan.cantidad * plan.producto.precio * 100) / 100;
      await db.prepare('INSERT INTO detalle_venta (id, venta_id, producto_id, lote_id, cantidad, precio_unitario, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(rnd(), ventaId, plan.producto.id, plan.lote.id, plan.cantidad, plan.producto.precio, subtotal);

      await db.prepare('UPDATE lote SET cantidad_disponible = cantidad_disponible - ? WHERE id = ?')
        .run(plan.cantidad, plan.lote.id);

      await db.prepare('INSERT INTO movimiento (id, negocio_id, producto_id, lote_id, usuario_id, tipo, cantidad, motivo, fecha, referencia_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(rnd(), negocioId, plan.producto.id, plan.lote.id, cajeroId, 'salida', -plan.cantidad, 'Venta', iso(diasAtras, horas), ventaId);

      total += subtotal;
    }

    await db.prepare('UPDATE venta SET total = ? WHERE id = ?').run(Math.round(total * 100) / 100, ventaId);
  }

  await venta(-1, 0, [
    { producto: 'leche', cantidad: 2 },
    { producto: 'arroz', cantidad: 1 },
    { producto: 'gaseosa', cantidad: 2 },
  ]);

  await venta(0, -6, [
    { producto: 'leche', cantidad: 3 },
    { producto: 'pan', cantidad: 1 },
  ]);

  await venta(0, -2, [
    { producto: 'agua', cantidad: 4 },
    { producto: 'galletas', cantidad: 2 },
  ]);

  await venta(-2, 0, [
    { producto: 'detergente', cantidad: 1 },
    { producto: 'papel', cantidad: 1 },
    { producto: 'atun', cantidad: 2 },
  ]);

  const bitacoras = [
    ['login', 'usuario', 'ok', 0, -20],
    ['recepcion', 'recepcion', 'ok', -1, -18],
    ['venta', 'venta', 'ok', 0, -12],
    ['ajuste', 'lote', 'ok', -2, -10],
    ['crear', 'producto', 'ok', -6, -8],
    ['venta', 'venta', 'ok', -1, -6],
  ];
  for (const [accion, entidad, resultado, dias, horas] of bitacoras) {
    await db.prepare('INSERT INTO bitacora (id, negocio_id, usuario_id, accion, entidad, resultado, fecha) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(rnd(), negocioId, accion === 'venta' ? cajeroId : adminId, accion, entidad, resultado, iso(dias, horas));
  }

  await db.prepare('INSERT INTO bitacora (id, negocio_id, usuario_id, accion, entidad, resultado, fecha) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(rnd(), negocioId, adminId, 'sembrado', 'base', 'datos demo cargados', new Date().toISOString());
}
