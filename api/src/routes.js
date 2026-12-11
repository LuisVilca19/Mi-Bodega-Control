import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

import { db, tx, ALMACEN, guardarBitacora } from './db.js';
import { hashPassword, verificarPassword, firmarToken, auth, soloAdmin } from './auth.js';
import {
  h, httpError, texto, numero, fechaISO, hoyISO, diasHasta,
  estadoVencimiento, redondear,
} from './helpers.js';

export const authRouter = express.Router();
export const api = express.Router();

// ---------------------------------------------------------------------------
// Utilidades internas
// ---------------------------------------------------------------------------

function esUnico(error) {
  return error?.code === '23505'
    || /duplicate key|unique constraint/i.test(String(error?.message || ''));
}

async function proximoVencimiento(productoId) {
  const fila = await db.prepare(`
    SELECT MIN(fecha_vencimiento) AS fecha FROM lote
    WHERE producto_id = ? AND cantidad_disponible > 0 AND fecha_vencimiento IS NOT NULL
  `).get(productoId);
  return fila?.fecha || null;
}

async function decorarProducto(producto) {
  const vencimiento = await proximoVencimiento(producto.id);
  const { estado, dias } = estadoVencimiento(vencimiento);
  return {
    ...producto,
    stock: redondear(producto.stock || 0),
    proximo_vencimiento: vencimiento,
    estado_vencimiento: estado,
    dias_vencimiento: dias,
    stock_bajo: Number(producto.stock_minimo) > 0 && Number(producto.stock || 0) <= Number(producto.stock_minimo),
  };
}

async function productoDelNegocio(id, negocioId, { activo = false } = {}) {
  const fila = await db.prepare('SELECT * FROM producto WHERE id = ? AND negocio_id = ?').get(id, negocioId);
  if (!fila) throw httpError(404, 'Producto no encontrado');
  if (activo && !fila.activo) throw httpError(409, 'El producto está desactivado');
  return fila;
}

async function generarAlertas(negocioId) {
  const ahora = new Date().toISOString();
  const negocio = await db.prepare('SELECT dias_alerta FROM negocio WHERE id = ?').get(negocioId);
  const diasAlerta = Number(negocio?.dias_alerta) || 20;
  const limite = new Date(Date.now() + diasAlerta * 864e5).toISOString().slice(0, 10);

  const bajos = await db.prepare(`
    SELECT p.id, p.nombre, p.stock_minimo, COALESCE(SUM(l.cantidad_disponible), 0) AS stock
    FROM producto p
    LEFT JOIN lote l ON l.producto_id = p.id
    WHERE p.negocio_id = ? AND p.activo = 1 AND p.stock_minimo > 0
    GROUP BY p.id
    HAVING COALESCE(SUM(l.cantidad_disponible), 0) <= p.stock_minimo
  `).all(negocioId);

  for (const producto of bajos) {
    const vigente = await db.prepare('SELECT id FROM alerta WHERE producto_id = ? AND tipo = ? AND vigente = 1')
      .get(producto.id, 'stock');
    if (!vigente) {
      await db.prepare(`
        INSERT INTO alerta (id, negocio_id, producto_id, lote_id, tipo, estado, generada_en, vigente)
        VALUES (?, ?, ?, NULL, 'stock', 'pendiente', ?, 1)
      `).run(crypto.randomUUID(), negocioId, producto.id, ahora);
    }
  }

  const porVencer = await db.prepare(`
    SELECT l.id AS lote_id, l.producto_id, l.fecha_vencimiento, p.nombre
    FROM lote l
    JOIN producto p ON p.id = l.producto_id
    WHERE p.negocio_id = ? AND p.activo = 1 AND l.cantidad_disponible > 0
      AND l.fecha_vencimiento IS NOT NULL AND l.fecha_vencimiento <= ?
  `).all(negocioId, limite);

  for (const lote of porVencer) {
    const vigente = await db.prepare('SELECT id FROM alerta WHERE producto_id = ? AND tipo = ? AND vigente = 1')
      .get(lote.producto_id, 'vencimiento');
    if (!vigente) {
      await db.prepare(`
        INSERT INTO alerta (id, negocio_id, producto_id, lote_id, tipo, estado, generada_en, vigente)
        VALUES (?, ?, ?, ?, 'vencimiento', 'pendiente', ?, 1)
      `).run(crypto.randomUUID(), negocioId, lote.producto_id, lote.lote_id, ahora);
    }
  }
}

async function listarAlertas(negocioId) {
  const filas = await db.prepare(`
    SELECT a.*, p.nombre AS producto, l.codigo AS lote, l.fecha_vencimiento
    FROM alerta a
    JOIN producto p ON p.id = a.producto_id
    LEFT JOIN lote l ON l.id = a.lote_id
    WHERE a.negocio_id = ? AND a.vigente = 1
    ORDER BY a.generada_en DESC
  `).all(negocioId);

  return filas.map((fila) => {
    const dias = diasHasta(fila.fecha_vencimiento);
    return {
      ...fila,
      dias,
      mensaje: fila.tipo === 'stock'
        ? `Stock bajo de ${fila.producto}`
        : `${fila.producto} ${dias < 0 ? 'está vencido' : 'vence pronto'}`,
    };
  });
}

function rangoReporte(req) {
  const hasta = fechaISO(req.query.hasta, 'hasta') || hoyISO();
  const desde = fechaISO(req.query.desde, 'desde')
    || new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
  if (desde > hasta) throw httpError(400, 'El rango de fechas no es válido');
  return { desde, hasta };
}

// ---------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------

authRouter.post('/login', h(async (req, res) => {
  const correo = String(req.body?.correo || '').trim().toLowerCase();
  const contrasena = String(req.body?.contrasena || '');
  if (!correo || !contrasena) throw httpError(400, 'Ingrese correo y contraseña');

  const usuario = await db.prepare(`
    SELECT u.*, n.nombre AS negocio_nombre
    FROM usuario u JOIN negocio n ON n.id = u.negocio_id
    WHERE u.correo = ? AND u.activo = 1
  `).get(correo);

  if (!usuario || !verificarPassword(contrasena, usuario.hash_contrasena)) {
    throw httpError(401, 'Correo o contraseña incorrectos');
  }

  await guardarBitacora({ negocioId: usuario.negocio_id, usuarioId: usuario.id, accion: 'login', entidad: 'usuario' });

  res.json({
    token: firmarToken(usuario),
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      perfil: usuario.perfil,
      negocio: usuario.negocio_nombre,
    },
  });
}));

authRouter.get('/me', auth, h(async (req, res) => {
  const usuario = await db.prepare(`
    SELECT u.id, u.nombre, u.correo, u.perfil, n.nombre AS negocio
    FROM usuario u JOIN negocio n ON n.id = u.negocio_id
    WHERE u.id = ? AND u.activo = 1
  `).get(req.usuario.sub);
  if (!usuario) throw httpError(401, 'Sesión no válida');
  res.json({ usuario });
}));

// ---------------------------------------------------------------------------
// A partir de aquí todo exige token
// ---------------------------------------------------------------------------

api.use(auth);

api.get('/health', (req, res) => res.json({ ok: true, version: '2.0.0' }));

// Catálogo -----------------------------------------------------------------

api.get('/productos', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const buscar = String(req.query.buscar || '').trim().toLowerCase();
  const incluirInactivos = req.query.inactivos === '1';

  const filas = await db.prepare(`
    SELECT p.*, COALESCE(SUM(l.cantidad_disponible), 0) AS stock
    FROM producto p LEFT JOIN lote l ON l.producto_id = p.id
    WHERE p.negocio_id = ?
    GROUP BY p.id
    ORDER BY p.nombre
  `).all(negocioId);

  res.json(await Promise.all(filas
    .filter((p) => (incluirInactivos || p.activo) && (!buscar
      || p.nombre.toLowerCase().includes(buscar)
      || String(p.categoria || '').toLowerCase().includes(buscar)))
    .map((producto) => decorarProducto(producto))));
}));

api.get('/productos/:id', h(async (req, res) => {
  const producto = await productoDelNegocio(req.params.id, req.usuario.negocioId);
  const stock = (await db.prepare('SELECT COALESCE(SUM(cantidad_disponible), 0) AS total FROM lote WHERE producto_id = ?')
    .get(producto.id)).total;
  res.json(await decorarProducto({ ...producto, stock }));
}));

api.post('/productos', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const nombre = texto(req.body.nombre, 'nombre', { obligatorio: true, max: 120 });
  const categoria = texto(req.body.categoria, 'categoría', { max: 60 });
  const unidad = texto(req.body.unidad, 'unidad', { max: 20 }) || 'und';
  const precio = numero(req.body.precio_venta, 'precio de venta');
  const minimo = numero(req.body.stock_minimo, 'stock mínimo');

  const id = crypto.randomUUID();
  try {
    await db.prepare(`
      INSERT INTO producto (id, negocio_id, nombre, categoria, unidad, precio_venta, stock_minimo, activo)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `).run(id, negocioId, nombre, categoria, unidad, precio, minimo);
  } catch (error) {
    if (esUnico(error)) throw httpError(409, 'Ya existe un producto con ese nombre');
    throw error;
  }

  await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'crear', entidad: 'producto' });
  res.status(201).json({ id });
}));

api.put('/productos/:id', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const producto = await productoDelNegocio(req.params.id, negocioId);
  const nombre = texto(req.body.nombre ?? producto.nombre, 'nombre', { obligatorio: true, max: 120 });
  const categoria = texto(req.body.categoria ?? producto.categoria, 'categoría', { max: 60 });
  const unidad = texto(req.body.unidad ?? producto.unidad, 'unidad', { max: 20 }) || 'und';
  const precio = numero(req.body.precio_venta ?? producto.precio_venta, 'precio de venta');
  const minimo = numero(req.body.stock_minimo ?? producto.stock_minimo, 'stock mínimo');

  try {
    await db.prepare(`
      UPDATE producto SET nombre = ?, categoria = ?, unidad = ?, precio_venta = ?, stock_minimo = ?
      WHERE id = ? AND negocio_id = ?
    `).run(nombre, categoria, unidad, precio, minimo, producto.id, negocioId);
  } catch (error) {
    if (esUnico(error)) throw httpError(409, 'Ya existe un producto con ese nombre');
    throw error;
  }

  await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'editar', entidad: 'producto' });
  res.json({ ok: true });
}));

api.patch('/productos/:id/stock-minimo', soloAdmin, h(async (req, res) => {
  const producto = await productoDelNegocio(req.params.id, req.usuario.negocioId);
  const minimo = numero(req.body.stock_minimo, 'stock mínimo');
  await db.prepare('UPDATE producto SET stock_minimo = ? WHERE id = ?').run(minimo, producto.id);
  res.json({ ok: true, stock_minimo: minimo });
}));

api.delete('/productos/:id', soloAdmin, h(async (req, res) => {
  const producto = await productoDelNegocio(req.params.id, req.usuario.negocioId);
  await db.prepare('UPDATE producto SET activo = 0 WHERE id = ?').run(producto.id);
  await guardarBitacora({ negocioId: req.usuario.negocioId, usuarioId: req.usuario.sub, accion: 'desactivar', entidad: 'producto' });
  res.json({ ok: true });
}));

api.patch('/productos/:id/reactivar', soloAdmin, h(async (req, res) => {
  const producto = await productoDelNegocio(req.params.id, req.usuario.negocioId);
  await db.prepare('UPDATE producto SET activo = 1 WHERE id = ?').run(producto.id);
  await guardarBitacora({ negocioId: req.usuario.negocioId, usuarioId: req.usuario.sub, accion: 'reactivar', entidad: 'producto' });
  res.json({ ok: true });
}));

// Inventario ---------------------------------------------------------------

api.get('/inventario', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const incluirInactivos = req.query.inactivos === '1';
  const filtroActivo = incluirInactivos ? '' : 'AND p.activo = 1';
  const productos = await db.prepare(`
    SELECT p.*, COALESCE(SUM(l.cantidad_disponible), 0) AS stock
    FROM producto p LEFT JOIN lote l ON l.producto_id = p.id
    WHERE p.negocio_id = ? ${filtroActivo}
    GROUP BY p.id ORDER BY p.nombre
  `).all(negocioId);

  const lotes = await db.prepare(`
    SELECT l.* FROM lote l JOIN producto p ON p.id = l.producto_id
    WHERE p.negocio_id = ? ${filtroActivo}
    ORDER BY l.fecha_vencimiento
  `).all(negocioId);

  res.json(await Promise.all(productos.map(async (producto) => ({
    ...(await decorarProducto(producto)),
    lotes: lotes.filter((lote) => lote.producto_id === producto.id).map((lote) => ({
      ...lote,
      ...estadoVencimiento(lote.fecha_vencimiento),
    })),
  }))));
}));

api.post('/ajustes', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const loteId = texto(req.body.loteId, 'lote', { obligatorio: true });
  const cantidad = numero(req.body.cantidad, 'cantidad', { min: -100000, max: 100000 });
  const motivo = texto(req.body.motivo, 'motivo', { obligatorio: true, max: 200 });
  if (cantidad === 0) throw httpError(400, 'La cantidad del ajuste no puede ser cero');

  const lote = await db.prepare(`
    SELECT l.* FROM lote l JOIN producto p ON p.id = l.producto_id
    WHERE l.id = ? AND p.negocio_id = ?
  `).get(loteId, negocioId);
  if (!lote) throw httpError(404, 'Lote no encontrado');

  const nuevoSaldo = redondear(lote.cantidad_disponible + cantidad);
  if (nuevoSaldo < 0) throw httpError(409, `El ajuste deja el lote en ${nuevoSaldo}; revise la cantidad`);

  await tx(async () => {
    await db.prepare('UPDATE lote SET cantidad_disponible = ? WHERE id = ?').run(nuevoSaldo, lote.id);
    await db.prepare(`
      INSERT INTO movimiento (id, negocio_id, producto_id, lote_id, usuario_id, tipo, cantidad, motivo, fecha, referencia_id)
      VALUES (?, ?, ?, ?, ?, 'ajuste', ?, ?, ?, NULL)
    `).run(crypto.randomUUID(), negocioId, lote.producto_id, lote.id, req.usuario.sub, cantidad, motivo, new Date().toISOString());
    await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'ajuste', entidad: 'lote' });
  });

  res.status(201).json({ ok: true, saldo: nuevoSaldo });
}));

// Recepciones --------------------------------------------------------------

api.get('/recepciones', h(async (req, res) => {
  const filas = await db.prepare(`
    SELECT r.*, u.nombre AS usuario,
      (SELECT COUNT(*) FROM detalle_recepcion d WHERE d.recepcion_id = r.id) AS items,
      (SELECT COUNT(*) FROM comprobante c WHERE c.recepcion_id = r.id AND c.activo = 1) AS comprobantes
    FROM recepcion r JOIN usuario u ON u.id = r.usuario_id
    WHERE r.negocio_id = ?
    ORDER BY r.fecha DESC
  `).all(req.usuario.negocioId);
  res.json(filas);
}));

api.post('/recepciones', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const proveedor = texto(req.body.proveedor, 'proveedor', { obligatorio: true, max: 120 });
  const fecha = fechaISO(req.body.fecha, 'fecha', { obligatorio: true });
  const lineas = Array.isArray(req.body.lineas) ? req.body.lineas : [];
  if (!lineas.length) throw httpError(400, 'Agregue al menos una línea a la recepción');

  const recepcionId = crypto.randomUUID();
  let total = 0;

  await tx(async () => {
    await db.prepare('INSERT INTO recepcion (id, negocio_id, usuario_id, proveedor, fecha, total) VALUES (?, ?, ?, ?, ?, 0)')
      .run(recepcionId, negocioId, req.usuario.sub, proveedor, fecha);

    for (const linea of lineas) {
      const producto = await productoDelNegocio(linea.productoId, negocioId, { activo: true });
      const cantidad = numero(linea.cantidad, 'cantidad', { min: 0.01 });
      const costo = numero(linea.costoUnitario, 'costo unitario');
      const codigo = texto(linea.codigo, 'código de lote', { obligatorio: true, max: 40 });
      const vence = fechaISO(linea.fechaVencimiento, 'fecha de vencimiento');

      const loteId = crypto.randomUUID();
      try {
        await db.prepare('INSERT INTO lote (id, producto_id, codigo, cantidad_inicial, cantidad_disponible, fecha_vencimiento) VALUES (?, ?, ?, ?, ?, ?)')
          .run(loteId, producto.id, codigo, cantidad, cantidad, vence);
      } catch (error) {
        if (esUnico(error)) throw httpError(409, `El lote ${codigo} ya existe para ${producto.nombre}`);
        throw error;
      }

      const subtotal = redondear(cantidad * costo);
      await db.prepare('INSERT INTO detalle_recepcion (id, recepcion_id, producto_id, lote_id, cantidad, costo_unitario, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(crypto.randomUUID(), recepcionId, producto.id, loteId, cantidad, costo, subtotal);

      await db.prepare(`
        INSERT INTO movimiento (id, negocio_id, producto_id, lote_id, usuario_id, tipo, cantidad, motivo, fecha, referencia_id)
        VALUES (?, ?, ?, ?, ?, 'entrada', ?, ?, ?, ?)
      `).run(crypto.randomUUID(), negocioId, producto.id, loteId, req.usuario.sub, cantidad, `Recepción de ${proveedor}`, new Date().toISOString(), recepcionId);

      total += subtotal;
    }

    await db.prepare('UPDATE recepcion SET total = ? WHERE id = ?').run(redondear(total), recepcionId);
    await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'recepcion', entidad: 'recepcion' });
  });

  res.status(201).json({ id: recepcionId, total: redondear(total) });
}));

api.get('/recepciones/:id', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const recepcion = await db.prepare(`
    SELECT r.*, u.nombre AS usuario FROM recepcion r JOIN usuario u ON u.id = r.usuario_id
    WHERE r.id = ? AND r.negocio_id = ?
  `).get(req.params.id, negocioId);
  if (!recepcion) throw httpError(404, 'Recepción no encontrada');

  const lineas = await db.prepare(`
    SELECT d.*, p.nombre AS producto, p.unidad, l.codigo, l.fecha_vencimiento
    FROM detalle_recepcion d
    JOIN producto p ON p.id = d.producto_id
    JOIN lote l ON l.id = d.lote_id
    WHERE d.recepcion_id = ?
    ORDER BY p.nombre
  `).all(recepcion.id);

  const comprobante = await db.prepare(`
    SELECT id, nombre_archivo, tipo_mime, tamano_bytes, cargado_en
    FROM comprobante WHERE recepcion_id = ? AND activo = 1 ORDER BY cargado_en DESC LIMIT 1
  `).get(recepcion.id) || null;

  res.json({ ...recepcion, lineas, comprobante });
}));

api.post('/recepciones/:id/comprobante', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const recepcion = await db.prepare('SELECT * FROM recepcion WHERE id = ? AND negocio_id = ?')
    .get(req.params.id, negocioId);
  if (!recepcion) throw httpError(404, 'Recepción no encontrada');

  const permitidos = ['application/pdf', 'image/jpeg', 'image/png'];
  const tipoMime = String(req.body.tipoMime || '');
  if (!permitidos.includes(tipoMime)) throw httpError(400, 'Solo se aceptan PDF, JPG o PNG');

  const buffer = Buffer.from(String(req.body.contenidoBase64 || ''), 'base64');
  if (!buffer.length) throw httpError(400, 'El archivo está vacío');
  if (buffer.length > 10 * 1024 * 1024) throw httpError(413, 'El archivo supera los 10 MB');

  const nombreOriginal = path.basename(String(req.body.nombreArchivo || 'comprobante'));
  const seguro = nombreOriginal.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'comprobante';
  const id = crypto.randomUUID();
  const clave = `${negocioId}/${recepcion.id}/${id}-${seguro}`;

  await tx(async () => {
    await db.prepare('UPDATE comprobante SET activo = 0 WHERE recepcion_id = ? AND activo = 1').run(recepcion.id);
    await db.prepare(`
      INSERT INTO comprobante (id, recepcion_id, nombre_archivo, tipo_mime, tamano_bytes, clave_almacen, contenido, cargado_en, activo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(id, recepcion.id, seguro, tipoMime, buffer.length, clave, buffer, new Date().toISOString());
    await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'adjuntar-comprobante', entidad: 'comprobante' });
  });

  res.status(201).json({
    id, nombre_archivo: seguro, tipo_mime: tipoMime, tamano_bytes: buffer.length,
  });
}));

api.get('/comprobantes/:id/descargar', h(async (req, res) => {
  const fila = await db.prepare(`
    SELECT c.*, r.negocio_id FROM comprobante c JOIN recepcion r ON r.id = c.recepcion_id
    WHERE c.id = ? AND c.activo = 1
  `).get(req.params.id);
  if (!fila || fila.negocio_id !== req.usuario.negocioId) throw httpError(404, 'Comprobante no encontrado');

  res.setHeader('Content-Type', fila.tipo_mime);
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fila.nombre_archivo)}`);

  if (fila.contenido) {
    res.send(fila.contenido);
    return;
  }

  const ruta = path.join(ALMACEN, fila.clave_almacen);
  if (!fs.existsSync(ruta)) throw httpError(404, 'El archivo ya no está disponible');
  fs.createReadStream(ruta).pipe(res);
}));

// Ventas -------------------------------------------------------------------

api.get('/ventas', h(async (req, res) => {
  const condiciones = ['v.negocio_id = ?'];
  const valores = [req.usuario.negocioId];
  if (req.query.estado) { condiciones.push('v.estado = ?'); valores.push(String(req.query.estado)); }
  if (req.query.desde) { condiciones.push('v.fecha::date >= ?::date'); valores.push(String(req.query.desde)); }
  if (req.query.hasta) { condiciones.push('v.fecha::date <= ?::date'); valores.push(String(req.query.hasta)); }

  const filas = await db.prepare(`
    SELECT v.*, u.nombre AS usuario,
      (SELECT COUNT(*) FROM detalle_venta d WHERE d.venta_id = v.id) AS items
    FROM venta v JOIN usuario u ON u.id = v.usuario_id
    WHERE ${condiciones.join(' AND ')}
    ORDER BY v.fecha DESC
  `).all(...valores);
  res.json(filas);
}));

api.get('/ventas/:id', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const venta = await db.prepare(`
    SELECT v.*, u.nombre AS usuario
    FROM venta v JOIN usuario u ON u.id = v.usuario_id
    WHERE v.id = ? AND v.negocio_id = ?
  `).get(req.params.id, negocioId);
  if (!venta) throw httpError(404, 'Venta no encontrada');

  const lineas = await db.prepare(`
    SELECT d.*, p.nombre AS producto, p.unidad, l.codigo AS lote
    FROM detalle_venta d
    JOIN producto p ON p.id = d.producto_id
    JOIN lote l ON l.id = d.lote_id
    WHERE d.venta_id = ?
    ORDER BY p.nombre
  `).all(venta.id);

  res.json({ ...venta, lineas });
}));

api.post('/ventas', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const lineas = Array.isArray(req.body.lineas) ? req.body.lineas : [];
  if (!lineas.length) throw httpError(400, 'Agregue al menos un producto a la venta');

  const consolidado = new Map();
  for (const linea of lineas) {
    const producto = await productoDelNegocio(linea.productoId, negocioId, { activo: true });
    const cantidad = numero(linea.cantidad, 'cantidad', { min: 0.01 });
    consolidado.set(producto.id, {
      producto,
      cantidad: (consolidado.get(producto.id)?.cantidad || 0) + cantidad,
    });
  }

  const plan = [];
  for (const { producto, cantidad } of consolidado.values()) {
    const lotes = await db.prepare(`
      SELECT * FROM lote WHERE producto_id = ? AND cantidad_disponible > 0
      ORDER BY CASE WHEN fecha_vencimiento IS NULL THEN 1 ELSE 0 END, fecha_vencimiento, codigo
    `).all(producto.id);

    const disponible = lotes.reduce((suma, lote) => suma + lote.cantidad_disponible, 0);
    if (disponible < cantidad) {
      throw httpError(409, `Stock insuficiente de ${producto.nombre}: disponible ${redondear(disponible)}, solicitado ${redondear(cantidad)}`);
    }

    let resta = cantidad;
    for (const lote of lotes) {
      if (resta <= 0) break;
      const toma = Math.min(lote.cantidad_disponible, resta);
      plan.push({ producto, lote, cantidad: toma });
      resta -= toma;
    }
  }

  const ventaId = crypto.randomUUID();
  let total = 0;

  await tx(async () => {
    await db.prepare('INSERT INTO venta (id, negocio_id, usuario_id, fecha, total, estado) VALUES (?, ?, ?, ?, 0, ?)')
      .run(ventaId, negocioId, req.usuario.sub, new Date().toISOString(), 'confirmada');

    for (const item of plan) {
      const subtotal = redondear(item.cantidad * item.producto.precio_venta);
      await db.prepare(`
        INSERT INTO detalle_venta (id, venta_id, producto_id, lote_id, cantidad, precio_unitario, subtotal)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(crypto.randomUUID(), ventaId, item.producto.id, item.lote.id, item.cantidad, item.producto.precio_venta, subtotal);

      await db.prepare('UPDATE lote SET cantidad_disponible = cantidad_disponible - ? WHERE id = ?')
        .run(item.cantidad, item.lote.id);

      await db.prepare(`
        INSERT INTO movimiento (id, negocio_id, producto_id, lote_id, usuario_id, tipo, cantidad, motivo, fecha, referencia_id)
        VALUES (?, ?, ?, ?, ?, 'salida', ?, 'Venta', ?, ?)
      `).run(crypto.randomUUID(), negocioId, item.producto.id, item.lote.id, req.usuario.sub, -item.cantidad, new Date().toISOString(), ventaId);

      total += subtotal;
    }

    await db.prepare('UPDATE venta SET total = ? WHERE id = ?').run(redondear(total), ventaId);
    await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'venta', entidad: 'venta' });
  });

  res.status(201).json({
    id: ventaId,
    total: redondear(total),
    lineas: plan.map((item) => ({
      producto: item.producto.nombre,
      lote: item.lote.codigo,
      cantidad: item.cantidad,
      precio_unitario: item.producto.precio_venta,
      subtotal: redondear(item.cantidad * item.producto.precio_venta),
    })),
  });
}));

api.post('/ventas/:id/anular', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const venta = await db.prepare('SELECT * FROM venta WHERE id = ? AND negocio_id = ?').get(req.params.id, negocioId);
  if (!venta) throw httpError(404, 'Venta no encontrada');
  if (venta.estado === 'anulada') throw httpError(409, 'La venta ya está anulada');

  const detalles = await db.prepare('SELECT * FROM detalle_venta WHERE venta_id = ?').all(venta.id);

  await tx(async () => {
    for (const detalle of detalles) {
      await db.prepare('UPDATE lote SET cantidad_disponible = cantidad_disponible + ? WHERE id = ?')
        .run(detalle.cantidad, detalle.lote_id);
      await db.prepare(`
        INSERT INTO movimiento (id, negocio_id, producto_id, lote_id, usuario_id, tipo, cantidad, motivo, fecha, referencia_id)
        VALUES (?, ?, ?, ?, ?, 'ajuste', ?, 'Anulación de venta', ?, ?)
      `).run(crypto.randomUUID(), negocioId, detalle.producto_id, detalle.lote_id, req.usuario.sub, detalle.cantidad, new Date().toISOString(), venta.id);
    }
    await db.prepare("UPDATE venta SET estado = 'anulada' WHERE id = ?").run(venta.id);
    await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'anular-venta', entidad: 'venta' });
  });

  res.json({ ok: true });
}));

// Reportes -----------------------------------------------------------------

api.get('/reportes', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const { desde, hasta } = rangoReporte(req);

  const resumen = await db.prepare(`
    SELECT COUNT(*) AS ventas, COALESCE(SUM(total), 0) AS total
    FROM venta
    WHERE negocio_id = ? AND estado = 'confirmada' AND fecha::date BETWEEN ?::date AND ?::date
  `).get(negocioId, desde, hasta);

  const unidades = (await db.prepare(`
    SELECT COALESCE(SUM(d.cantidad), 0) AS unidades
    FROM detalle_venta d JOIN venta v ON v.id = d.venta_id
    WHERE v.negocio_id = ? AND v.estado = 'confirmada' AND v.fecha::date BETWEEN ?::date AND ?::date
  `).get(negocioId, desde, hasta)).unidades;

  const top = await db.prepare(`
    SELECT p.id, p.nombre, p.categoria,
           SUM(d.cantidad) AS unidades, SUM(d.subtotal) AS total
    FROM detalle_venta d
    JOIN venta v ON v.id = d.venta_id
    JOIN producto p ON p.id = d.producto_id
    WHERE v.negocio_id = ? AND v.estado = 'confirmada' AND v.fecha::date BETWEEN ?::date AND ?::date
    GROUP BY p.id, p.nombre, p.categoria
    ORDER BY total DESC LIMIT 8
  `).all(negocioId, desde, hasta);

  const diario = await db.prepare(`
    SELECT fecha::date::text AS fecha, COUNT(*) AS ventas, SUM(total) AS total
    FROM venta
    WHERE negocio_id = ? AND estado = 'confirmada' AND fecha::date BETWEEN ?::date AND ?::date
    GROUP BY fecha::date ORDER BY fecha
  `).all(negocioId, desde, hasta);

  const stock = await db.prepare(`
    SELECT COALESCE(SUM(l.cantidad_disponible * p.precio_venta), 0) AS valor,
           COUNT(DISTINCT p.id) AS productos
    FROM lote l JOIN producto p ON p.id = l.producto_id
    WHERE p.negocio_id = ? AND p.activo = 1
  `).get(negocioId);

  res.json({
    desde,
    hasta,
    resumen: {
      ventas: resumen.ventas,
      total: redondear(resumen.total),
      ticket_promedio: resumen.ventas ? redondear(resumen.total / resumen.ventas) : 0,
      unidades: redondear(unidades),
    },
    top: top.map((fila) => ({ ...fila, total: redondear(fila.total), unidades: redondear(fila.unidades) })),
    diario: diario.map((fila) => ({ ...fila, total: redondear(fila.total) })),
    stock: { valor: redondear(stock.valor), productos: stock.productos },
  });
}));

api.get('/reportes/ventas.csv', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const { desde, hasta } = rangoReporte(req);

  const filas = await db.prepare(`
    SELECT v.fecha, v.id AS venta_id, p.nombre AS producto, l.codigo AS lote,
           d.cantidad, d.precio_unitario, d.subtotal, u.nombre AS usuario, v.estado
    FROM detalle_venta d
    JOIN venta v ON v.id = d.venta_id
    JOIN producto p ON p.id = d.producto_id
    JOIN lote l ON l.id = d.lote_id
    JOIN usuario u ON u.id = v.usuario_id
    WHERE v.negocio_id = ? AND v.fecha::date BETWEEN ?::date AND ?::date
    ORDER BY v.fecha, p.nombre
  `).all(negocioId, desde, hasta);

  const escapar = (valor) => `"${String(valor ?? '').replace(/"/g, '""')}"`;
  const lineas = ['Fecha,Venta,Producto,Lote,Cantidad,Precio,Subtotal,Usuario,Estado'];
  for (const fila of filas) {
    lineas.push([
      String(fila.fecha).slice(0, 10), fila.venta_id, fila.producto, fila.lote,
      fila.cantidad, fila.precio_unitario, fila.subtotal, fila.usuario, fila.estado,
    ].map(escapar).join(','));
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="ventas_${desde}_${hasta}.csv"`);
  res.send(`\uFEFF${lineas.join('\r\n')}`);
}));

api.get('/bitacora', soloAdmin, h(async (req, res) => {
  const condiciones = ['b.negocio_id = ?'];
  const valores = [req.usuario.negocioId];
  if (req.query.accion) { condiciones.push('b.accion = ?'); valores.push(String(req.query.accion)); }
  if (req.query.desde) { condiciones.push('b.fecha::date >= ?::date'); valores.push(String(req.query.desde)); }
  if (req.query.hasta) { condiciones.push('b.fecha::date <= ?::date'); valores.push(String(req.query.hasta)); }

  const limite = Math.min(200, Math.max(1, Number(req.query.limite) || 100));
  const filas = await db.prepare(`
    SELECT b.*, u.nombre AS usuario
    FROM bitacora b LEFT JOIN usuario u ON u.id = b.usuario_id
    WHERE ${condiciones.join(' AND ')}
    ORDER BY b.fecha DESC LIMIT ?
  `).all(...valores, limite);

  res.json(filas);
}));

// Movimientos, vencimientos y alertas -------------------------------------

api.get('/movimientos', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const condiciones = ['m.negocio_id = ?'];
  const valores = [negocioId];

  if (req.query.tipo) { condiciones.push('m.tipo = ?'); valores.push(String(req.query.tipo)); }
  if (req.query.productoId) { condiciones.push('m.producto_id = ?'); valores.push(String(req.query.productoId)); }
  if (req.query.desde) { condiciones.push('m.fecha::date >= ?::date'); valores.push(String(req.query.desde)); }
  if (req.query.hasta) { condiciones.push('m.fecha::date <= ?::date'); valores.push(String(req.query.hasta)); }

  const pagina = Math.max(1, Number(req.query.pagina) || 1);
  const limite = 25;
  const filtro = condiciones.join(' AND ');

  const total = (await db.prepare(`SELECT COUNT(*) AS total FROM movimiento m WHERE ${filtro}`).get(...valores)).total;
  const filas = await db.prepare(`
    SELECT m.*, p.nombre AS producto, u.nombre AS usuario
    FROM movimiento m
    JOIN producto p ON p.id = m.producto_id
    JOIN usuario u ON u.id = m.usuario_id
    WHERE ${filtro}
    ORDER BY m.fecha DESC
    LIMIT ? OFFSET ?
  `).all(...valores, limite, (pagina - 1) * limite);

  res.json({
    total,
    pagina,
    paginas: Math.max(1, Math.ceil(total / limite)),
    movimientos: filas.map((fila) => ({
      ...fila,
      cantidad: redondear(fila.cantidad),
      impacto: fila.cantidad > 0 ? 'entrada' : 'salida',
    })),
  });
}));

api.get('/vencimientos', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const negocio = await db.prepare('SELECT dias_alerta FROM negocio WHERE id = ?').get(negocioId);
  const porDefecto = Number(negocio?.dias_alerta) || 20;
  const horizonte = Math.min(365, Math.max(1, Number(req.query.dias) || porDefecto));

  const lotes = (await db.prepare(`
    SELECT l.id, l.codigo, l.cantidad_disponible, l.fecha_vencimiento,
           p.id AS producto_id, p.nombre AS producto, p.categoria, p.unidad
    FROM lote l JOIN producto p ON p.id = l.producto_id
    WHERE p.negocio_id = ? AND p.activo = 1 AND l.cantidad_disponible > 0
      AND l.fecha_vencimiento IS NOT NULL
    ORDER BY l.fecha_vencimiento
  `).all(negocioId)).map((lote) => ({
    ...lote,
    dias: diasHasta(lote.fecha_vencimiento),
    ...estadoVencimiento(lote.fecha_vencimiento),
  }));

  const resumen = {
    vencido: lotes.filter((lote) => lote.dias < 0).length,
    por_vencer: lotes.filter((lote) => lote.dias >= 0 && lote.dias <= horizonte).length,
    vigente: lotes.filter((lote) => lote.dias > horizonte).length,
  };

  res.json({ dias: horizonte, resumen, lotes });
}));

api.get('/alertas', h(async (req, res) => {
  await generarAlertas(req.usuario.negocioId);
  res.json(await listarAlertas(req.usuario.negocioId));
}));

api.patch('/alertas/:id/atender', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const alerta = await db.prepare('SELECT * FROM alerta WHERE id = ? AND negocio_id = ? AND vigente = 1')
    .get(req.params.id, negocioId);
  if (!alerta) throw httpError(404, 'Alerta no encontrada o ya atendida');

  await db.prepare("UPDATE alerta SET estado = 'atendida', vigente = 0, atendida_en = ? WHERE id = ?")
    .run(new Date().toISOString(), alerta.id);
  await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'atender-alerta', entidad: 'alerta' });

  res.json({ ok: true });
}));

// Panel --------------------------------------------------------------------

api.get('/panel', h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  await generarAlertas(negocioId);

  const productos = (await db.prepare('SELECT COUNT(*) AS total FROM producto WHERE negocio_id = ? AND activo = 1').get(negocioId)).total;
  const stock = (await db.prepare(`
    SELECT COALESCE(SUM(l.cantidad_disponible * p.precio_venta), 0) AS valor
    FROM lote l JOIN producto p ON p.id = l.producto_id
    WHERE p.negocio_id = ? AND p.activo = 1
  `).get(negocioId)).valor;

  const hoy = hoyISO();
  const ventasHoy = await db.prepare(`
    SELECT COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS total
    FROM venta WHERE negocio_id = ? AND estado = 'confirmada' AND fecha::date = ?::date
  `).get(negocioId, hoy);

  const alertas = await listarAlertas(negocioId);

  const proximos = (await db.prepare(`
    SELECT l.fecha_vencimiento, l.cantidad_disponible, p.nombre AS producto, l.codigo
    FROM lote l JOIN producto p ON p.id = l.producto_id
    WHERE p.negocio_id = ? AND p.activo = 1 AND l.cantidad_disponible > 0
      AND l.fecha_vencimiento IS NOT NULL
    ORDER BY l.fecha_vencimiento LIMIT 6
  `).all(negocioId)).map((lote) => ({ ...lote, dias: diasHasta(lote.fecha_vencimiento) }));

  const movimientos = await db.prepare(`
    SELECT m.fecha, m.tipo, m.cantidad, m.motivo, p.nombre AS producto, u.nombre AS usuario
    FROM movimiento m JOIN producto p ON p.id = m.producto_id JOIN usuario u ON u.id = m.usuario_id
    WHERE m.negocio_id = ? ORDER BY m.fecha DESC LIMIT 6
  `).all(negocioId);

  res.json({
    productos,
    stock_valorizado: redondear(stock),
    ventas_hoy: { cantidad: ventasHoy.cantidad, total: redondear(ventasHoy.total) },
    alertas: { total: alertas.length, detalle: alertas.slice(0, 6) },
    proximos_vencimientos: proximos,
    ultimos_movimientos: movimientos,
  });
}));

// Perfil y configuración ---------------------------------------------------

api.patch('/perfil/contrasena', h(async (req, res) => {
  const actual = String(req.body.actual || '');
  const nueva = String(req.body.nueva || '');
  if (nueva.length < 8) throw httpError(400, 'La nueva contraseña debe tener al menos 8 caracteres');

  const usuario = await db.prepare('SELECT * FROM usuario WHERE id = ? AND activo = 1').get(req.usuario.sub);
  if (!usuario || !verificarPassword(actual, usuario.hash_contrasena)) {
    throw httpError(401, 'La contraseña actual no es correcta');
  }

  await db.prepare('UPDATE usuario SET hash_contrasena = ? WHERE id = ?').run(hashPassword(nueva), usuario.id);
  await guardarBitacora({ negocioId: usuario.negocio_id, usuarioId: usuario.id, accion: 'cambiar-contrasena', entidad: 'usuario' });
  res.json({ ok: true });
}));

api.get('/negocio', h(async (req, res) => {
  const fila = await db.prepare('SELECT id, nombre, ruc, direccion, dias_alerta FROM negocio WHERE id = ?')
    .get(req.usuario.negocioId);
  if (!fila) throw httpError(404, 'Negocio no encontrado');
  res.json(fila);
}));

api.put('/negocio', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const actual = await db.prepare('SELECT * FROM negocio WHERE id = ?').get(negocioId);
  if (!actual) throw httpError(404, 'Negocio no encontrado');

  const nombre = texto(req.body.nombre ?? actual.nombre, 'nombre', { obligatorio: true, max: 120 });
  const ruc = texto(req.body.ruc ?? actual.ruc, 'RUC', { max: 20 });
  const direccion = texto(req.body.direccion ?? actual.direccion, 'dirección', { max: 160 });
  const dias = numero(req.body.dias_alerta ?? actual.dias_alerta, 'días de alerta', { min: 1, max: 365 });

  await db.prepare('UPDATE negocio SET nombre = ?, ruc = ?, direccion = ?, dias_alerta = ? WHERE id = ?')
    .run(nombre, ruc, direccion, dias, negocioId);
  await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'configurar', entidad: 'negocio' });
  res.json({ ok: true, dias_alerta: dias });
}));

// Usuarios -----------------------------------------------------------------

api.get('/usuarios', soloAdmin, h(async (req, res) => {
  const filas = await db.prepare(`
    SELECT id, nombre, correo, perfil, activo FROM usuario
    WHERE negocio_id = ? ORDER BY nombre
  `).all(req.usuario.negocioId);
  res.json(filas);
}));

api.post('/usuarios', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const nombre = texto(req.body.nombre, 'nombre', { obligatorio: true, max: 120 });
  const correo = String(req.body.correo || '').trim().toLowerCase();
  const contrasena = String(req.body.contrasena || '');
  const perfil = req.body.perfil === 'admin' ? 'admin' : 'cajero';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw httpError(400, 'Ingrese un correo válido');
  if (contrasena.length < 8) throw httpError(400, 'La contraseña debe tener al menos 8 caracteres');

  const id = crypto.randomUUID();
  try {
    await db.prepare('INSERT INTO usuario (id, negocio_id, nombre, correo, hash_contrasena, perfil, activo) VALUES (?, ?, ?, ?, ?, ?, 1)')
      .run(id, negocioId, nombre, correo, hashPassword(contrasena), perfil);
  } catch (error) {
    if (esUnico(error)) throw httpError(409, 'Ya existe un usuario con ese correo');
    throw error;
  }

  await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'crear', entidad: 'usuario' });
  res.status(201).json({ id });
}));

api.patch('/usuarios/:id', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const usuario = await db.prepare('SELECT * FROM usuario WHERE id = ? AND negocio_id = ?').get(req.params.id, negocioId);
  if (!usuario) throw httpError(404, 'Usuario no encontrado');

  const nombre = texto(req.body.nombre ?? usuario.nombre, 'nombre', { obligatorio: true, max: 120 });
  const perfil = req.body.perfil === 'admin' ? 'admin' : req.body.perfil === 'cajero' ? 'cajero' : usuario.perfil;
  const activo = req.body.activo === undefined ? usuario.activo : (req.body.activo ? 1 : 0);

  if (usuario.id === req.usuario.sub && (perfil !== 'admin' || !activo)) {
    throw httpError(409, 'No puede quitarse el perfil de administrador ni desactivar su propio usuario');
  }
  if (usuario.perfil === 'admin' && (perfil !== 'admin' || !activo)) {
    const admins = (await db.prepare("SELECT COUNT(*) AS total FROM usuario WHERE negocio_id = ? AND perfil = 'admin' AND activo = 1")
      .get(negocioId)).total;
    if (admins <= 1) throw httpError(409, 'Debe quedar al menos un administrador activo');
  }

  await db.prepare('UPDATE usuario SET nombre = ?, perfil = ?, activo = ? WHERE id = ?')
    .run(nombre, perfil, activo, usuario.id);
  await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'editar', entidad: 'usuario' });
  res.json({ ok: true });
}));

api.post('/usuarios/:id/restablecer', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  const usuario = await db.prepare('SELECT * FROM usuario WHERE id = ? AND negocio_id = ?').get(req.params.id, negocioId);
  if (!usuario) throw httpError(404, 'Usuario no encontrado');

  const contrasena = String(req.body.contrasena || '');
  if (contrasena.length < 8) throw httpError(400, 'La contraseña debe tener al menos 8 caracteres');

  await db.prepare('UPDATE usuario SET hash_contrasena = ? WHERE id = ?').run(hashPassword(contrasena), usuario.id);
  await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'restablecer-contrasena', entidad: 'usuario' });
  res.json({ ok: true });
}));

api.patch('/usuarios/:id/desactivar', soloAdmin, h(async (req, res) => {
  const negocioId = req.usuario.negocioId;
  if (req.params.id === req.usuario.sub) throw httpError(409, 'No puede desactivar su propio usuario');
  const usuario = await db.prepare('SELECT * FROM usuario WHERE id = ? AND negocio_id = ?').get(req.params.id, negocioId);
  if (!usuario) throw httpError(404, 'Usuario no encontrado');

  await db.prepare('UPDATE usuario SET activo = 0 WHERE id = ?').run(usuario.id);
  await guardarBitacora({ negocioId, usuarioId: req.usuario.sub, accion: 'desactivar', entidad: 'usuario' });
  res.json({ ok: true });
}));
