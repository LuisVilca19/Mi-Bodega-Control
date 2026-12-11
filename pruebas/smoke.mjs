import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import '../api/src/env.js';

const RAIZ = path.resolve(import.meta.dirname, '..');
const PUERTO = 4123;
const BASE = `http://localhost:${PUERTO}`;
const ALMACEN_PATH = path.join(os.tmpdir(), `mibodega-smoke-almacen-${Date.now()}`);

const lineas = [];
let servidor = null;

async function prepararBase() {
  if (process.env.NEON_BRANCH !== 'test' && process.env.ALLOW_DB_RESET !== '1') {
    throw new Error('Las pruebas requieren NEON_BRANCH=test o ALLOW_DB_RESET=1 para no borrar producción');
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL para las pruebas');
  }

  const cliente = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    ssl: /sslmode=require/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined,
  });
  await cliente.connect();
  await cliente.query('DROP SCHEMA IF EXISTS public CASCADE');
  await cliente.query('CREATE SCHEMA public');
  await cliente.end();
}

function registrar(texto) {
  lineas.push(texto);
  console.log(texto);
}

function ok(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
  registrar(`  OK  ${mensaje}`);
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function esperarServidor() {
  for (let intento = 0; intento < 300; intento += 1) {
    try {
      const respuesta = await fetch(`${BASE}/api/health`);
      if (respuesta.ok) return;
    } catch { /* aún no levanta */ }
    await esperar(200);
  }
  throw new Error('La API no respondió a tiempo');
}

function iniciar() {
  servidor = spawn(process.execPath, [path.join(RAIZ, 'api', 'src', 'server.js')], {
    cwd: RAIZ,
    env: { ...process.env, PORT: String(PUERTO), ALMACEN_PATH, SEED_ON_START: '1' },
    stdio: 'ignore',
  });
}

async function detener() {
  if (!servidor || servidor.exitCode !== null) return;
  const terminado = new Promise((resolve) => servidor.once('exit', resolve));
  servidor.kill();
  await Promise.race([terminado, esperar(3000)]);
}

async function pedir(ruta, { method = 'GET', token, json } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const respuesta = await fetch(`${BASE}${ruta}`, {
    method,
    headers,
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const tipo = respuesta.headers.get('content-type') || '';
  const datos = tipo.includes('json') ? await respuesta.json() : await respuesta.arrayBuffer();
  return { status: respuesta.status, datos, headers: respuesta.headers };
}

async function login(correo, contrasena) {
  return pedir('/api/auth/login', { method: 'POST', json: { correo, contrasena } });
}

const hoy = () => new Date().toISOString().slice(0, 10);
const sumar = (dias) => new Date(Date.now() + dias * 864e5).toISOString().slice(0, 10);

async function ejecutar() {
  registrar('PFS 2 MiBodegaControl - pruebas de humo');
  registrar(`Base de pruebas: ${process.env.NEON_BRANCH || 'manual'}`);
  registrar('');

  await prepararBase();
  iniciar();
  await esperarServidor();

  // P0 ---------------------------------------------------------------------
  registrar('P0  Sesión');
  const salud = await pedir('/api/health');
  ok(salud.status === 200, 'la API responde en /api/health');

  const malo = await login('admin@mibodega.pe', 'incorrecta');
  ok(malo.status === 401, 'rechaza credenciales incorrectas con 401');

  const admin = await login('admin@mibodega.pe', 'Admin123!');
  ok(admin.status === 200 && admin.datos.token, 'inicia sesión como administrador');
  const tokenAdmin = admin.datos.token;

  const yo = await pedir('/api/auth/me', { token: tokenAdmin });
  ok(yo.status === 200 && yo.datos.usuario.perfil === 'admin', 'recupera el perfil desde el token');

  // P1 ---------------------------------------------------------------------
  registrar('P1  Catálogo y stock mínimo');
  const creado = await pedir('/api/productos', {
    method: 'POST',
    token: tokenAdmin,
    json: {
      nombre: 'Producto Prueba P1', categoria: 'Pruebas', unidad: 'und',
      precio_venta: 10, stock_minimo: 5,
    },
  });
  ok(creado.status === 201 && creado.datos.id, 'crea un producto');
  const productoId = creado.datos.id;

  const lista = await pedir(`/api/productos?buscar=${encodeURIComponent('Producto Prueba')}`, { token: tokenAdmin });
  ok(lista.status === 200 && lista.datos.length === 1, 'lo encuentra en la búsqueda');
  ok(lista.datos[0].stock === 0 && lista.datos[0].stock_bajo === true, 'detecta stock bajo al inicio');

  // P2 ---------------------------------------------------------------------
  registrar('P2  Recepción con dos lotes');
  const recepcion = await pedir('/api/recepciones', {
    method: 'POST',
    token: tokenAdmin,
    json: {
      proveedor: 'Proveedor Prueba',
      fecha: hoy(),
      lineas: [
        { productoId, codigo: 'T-001', cantidad: 10, costoUnitario: 5, fechaVencimiento: sumar(10) },
        { productoId, codigo: 'T-002', cantidad: 8, costoUnitario: 5.5, fechaVencimiento: sumar(60) },
      ],
    },
  });
  ok(recepcion.status === 201 && recepcion.datos.total === 94, 'registra la recepción y calcula el total');
  const recepcionId = recepcion.datos.id;

  const trasRecepcion = await pedir(`/api/productos/${productoId}`, { token: tokenAdmin });
  ok(trasRecepcion.datos.stock === 18, 'suma 18 unidades al stock');

  const detalle = await pedir(`/api/recepciones/${recepcionId}`, { token: tokenAdmin });
  ok(detalle.status === 200 && detalle.datos.lineas.length === 2, 'guarda las dos líneas con sus lotes');

  // P3 ---------------------------------------------------------------------
  registrar('P3  Comprobante');
  const contenido = Buffer.from('%PDF-1.4 comprobante de prueba').toString('base64');
  const comprobante = await pedir(`/api/recepciones/${recepcionId}/comprobante`, {
    method: 'POST',
    token: tokenAdmin,
    json: { nombreArchivo: 'prueba.pdf', tipoMime: 'application/pdf', contenidoBase64: contenido },
  });
  ok(comprobante.status === 201 && comprobante.datos.id, 'adjunta el comprobante');

  const descarga = await pedir(`/api/comprobantes/${comprobante.datos.id}/descargar`, { token: tokenAdmin });
  ok(descarga.status === 200 && descarga.datos.byteLength > 0, 'descarga el archivo adjunto');

  const detalle2 = await pedir(`/api/recepciones/${recepcionId}`, { token: tokenAdmin });
  ok(detalle2.datos.comprobante?.nombre_archivo === 'prueba.pdf', 'muestra los metadatos del comprobante');

  // P4 ---------------------------------------------------------------------
  registrar('P4  Venta y verificación de stock');
  const venta = await pedir('/api/ventas', {
    method: 'POST', token: tokenAdmin, json: { lineas: [{ productoId, cantidad: 5 }] },
  });
  ok(venta.status === 201 && venta.datos.total === 50, 'registra la venta y calcula el total');
  ok(venta.datos.lineas.length === 1 && venta.datos.lineas[0].lote === 'T-001', 'descuenta primero el lote que vence antes (FEFO)');

  const trasVenta = await pedir(`/api/productos/${productoId}`, { token: tokenAdmin });
  ok(trasVenta.datos.stock === 13, 'el stock baja a 13');

  const exceso = await pedir('/api/ventas', {
    method: 'POST', token: tokenAdmin, json: { lineas: [{ productoId, cantidad: 999 }] },
  });
  ok(exceso.status === 409, 'rechaza la venta por stock insuficiente con 409');

  const trasExceso = await pedir(`/api/productos/${productoId}`, { token: tokenAdmin });
  ok(trasExceso.datos.stock === 13, 'el rechazo no descuenta stock');

  // P5 ---------------------------------------------------------------------
  registrar('P5  Ajuste e historial');
  const inventario = await pedir('/api/inventario', { token: tokenAdmin });
  const productoInv = inventario.datos.find((item) => item.id === productoId);
  const loteSegundo = productoInv.lotes.find((lote) => lote.codigo === 'T-002');

  const ajuste = await pedir('/api/ajustes', {
    method: 'POST', token: tokenAdmin,
    json: { loteId: loteSegundo.id, cantidad: -2, motivo: 'Merma de prueba' },
  });
  ok(ajuste.status === 201 && ajuste.datos.saldo === 6, 'registra un ajuste negativo sobre el lote');

  const movimientos = await pedir(`/api/movimientos?productoId=${productoId}`, { token: tokenAdmin });
  ok(movimientos.datos.total >= 4, 'el historial reúne entradas, salida y ajuste');
  ok(movimientos.datos.movimientos.some((m) => m.tipo === 'salida' && m.cantidad === -5), 'la salida conserva su signo');

  // P6 ---------------------------------------------------------------------
  registrar('P6  Vencimientos y alertas');
  const vencimientos = await pedir('/api/vencimientos?dias=20', { token: tokenAdmin });
  ok(vencimientos.datos.lotes.some((lote) => lote.codigo === 'T-001' && lote.estado === 'por_vencer'), 'clasifica el lote próximo como por vencer');

  const alertas = await pedir('/api/alertas', { token: tokenAdmin });
  const alertaVencimiento = alertas.datos.find((alerta) => alerta.tipo === 'vencimiento' && alerta.producto.includes('Producto Prueba'));
  ok(Boolean(alertaVencimiento), 'genera la alerta de vencimiento');

  const atender = await pedir(`/api/alertas/${alertaVencimiento.id}/atender`, { method: 'PATCH', token: tokenAdmin });
  ok(atender.status === 200, 'marca la alerta como atendida');

  // P7 ---------------------------------------------------------------------
  registrar('P7  Usuarios y perfiles');
  const nuevo = await pedir('/api/usuarios', {
    method: 'POST', token: tokenAdmin,
    json: { nombre: 'Cajero Prueba', correo: 'cajero.prueba@mibodega.pe', contrasena: 'Cajero123!', perfil: 'cajero' },
  });
  ok(nuevo.status === 201, 'crea un usuario cajero');

  const cajero = await login('cajero.prueba@mibodega.pe', 'Cajero123!');
  ok(cajero.status === 200, 'el cajero inicia sesión');

  const prohibido = await pedir('/api/usuarios', { token: cajero.datos.token });
  ok(prohibido.status === 403, 'el cajero no puede listar usuarios');

  const ventaCajero = await pedir('/api/ventas', {
    method: 'POST', token: cajero.datos.token, json: { lineas: [{ productoId, cantidad: 1 }] },
  });
  ok(ventaCajero.status === 201, 'el cajero sí puede registrar ventas');

  const desactivar = await pedir(`/api/usuarios/${nuevo.datos.id}/desactivar`, { method: 'PATCH', token: tokenAdmin });
  ok(desactivar.status === 200, 'desactiva al cajero');

  const loginBloqueado = await login('cajero.prueba@mibodega.pe', 'Cajero123!');
  ok(loginBloqueado.status === 401, 'el usuario desactivado ya no ingresa');

  // P9 ---------------------------------------------------------------------
  registrar('P9  Ventas, detalle y anulación');
  const ventaNueva = await pedir('/api/ventas', {
    method: 'POST', token: tokenAdmin, json: { lineas: [{ productoId, cantidad: 2 }] },
  });
  ok(ventaNueva.status === 201 && ventaNueva.datos.id, 'registra una venta para el historial');

  const detalleVenta = await pedir(`/api/ventas/${ventaNueva.datos.id}`, { token: tokenAdmin });
  ok(detalleVenta.status === 200 && detalleVenta.datos.lineas.length === 1, 'consulta el detalle de la venta con sus lotes');

  const anular = await pedir(`/api/ventas/${ventaNueva.datos.id}/anular`, { method: 'POST', token: tokenAdmin });
  ok(anular.status === 200, 'anula la venta');

  const detalleAnulada = await pedir(`/api/ventas/${ventaNueva.datos.id}`, { token: tokenAdmin });
  ok(detalleAnulada.datos.estado === 'anulada', 'la venta queda en estado anulada');

  const stockTrasAnular = await pedir(`/api/productos/${productoId}`, { token: tokenAdmin });
  ok(stockTrasAnular.datos.stock === 10, 'la anulación repone el stock');

  const anularOtra = await pedir(`/api/ventas/${ventaNueva.datos.id}/anular`, { method: 'POST', token: tokenAdmin });
  ok(anularOtra.status === 409, 'rechaza anular dos veces la misma venta');

  // P10 --------------------------------------------------------------------
  registrar('P10  Reportes y exportación');
  const reporte = await pedir(`/api/reportes?desde=${sumar(-30)}&hasta=${hoy()}`, { token: tokenAdmin });
  ok(reporte.status === 200 && reporte.datos.resumen.ventas >= 1, 'calcula el resumen de ventas del periodo');
  ok(reporte.datos.top.length >= 1, 'lista los productos más vendidos');

  const csv = await pedir(`/api/reportes/ventas.csv?desde=${sumar(-30)}&hasta=${hoy()}`, { token: tokenAdmin });
  const textoCsv = Buffer.from(csv.datos).toString('utf8');
  ok(csv.status === 200 && /text\/csv/.test(csv.headers.get('content-type') || ''), 'exporta el reporte en CSV');
  ok(textoCsv.includes('Producto') && textoCsv.includes('Producto Prueba P1'), 'el CSV contiene las ventas del periodo');

  // P11 --------------------------------------------------------------------
  registrar('P11  Usuarios: edición, reactivación y claves');
  const editar = await pedir(`/api/usuarios/${nuevo.datos.id}`, {
    method: 'PATCH', token: tokenAdmin,
    json: { nombre: 'Cajero Prueba Editado', perfil: 'cajero', activo: true },
  });
  ok(editar.status === 200, 'reactiva y edita el usuario');

  const loginReactivado = await login('cajero.prueba@mibodega.pe', 'Cajero123!');
  ok(loginReactivado.status === 200, 'el usuario reactivado vuelve a ingresar');

  const reset = await pedir(`/api/usuarios/${nuevo.datos.id}/restablecer`, {
    method: 'POST', token: tokenAdmin, json: { contrasena: 'Nueva123!' },
  });
  ok(reset.status === 200, 'restablece la contraseña del usuario');

  const loginNueva = await login('cajero.prueba@mibodega.pe', 'Nueva123!');
  ok(loginNueva.status === 200, 'ingresa con la contraseña restablecida');

  const cambiar = await pedir('/api/perfil/contrasena', {
    method: 'PATCH', token: loginNueva.datos.token,
    json: { actual: 'Nueva123!', nueva: 'Propia123!' },
  });
  ok(cambiar.status === 200, 'el usuario cambia su propia contraseña');

  const loginPropia = await login('cajero.prueba@mibodega.pe', 'Propia123!');
  ok(loginPropia.status === 200, 'ingresa con su nueva contraseña');
  const tokenCajero = loginPropia.datos.token;

  // P12 --------------------------------------------------------------------
  registrar('P12  Configuración del negocio');
  const negocio = await pedir('/api/negocio', { token: tokenAdmin });
  ok(negocio.status === 200 && negocio.datos.dias_alerta === 20, 'consulta el umbral de alertas');

  const config = await pedir('/api/negocio', {
    method: 'PUT', token: tokenAdmin,
    json: { nombre: 'Bodega Doña Rosa', ruc: '10456789123', direccion: 'Av. Balta 512, Moquegua', dias_alerta: 30 },
  });
  ok(config.status === 200 && config.datos.dias_alerta === 30, 'actualiza el umbral de alertas');

  const venc = await pedir('/api/vencimientos', { token: tokenAdmin });
  ok(venc.status === 200 && venc.datos.dias === 30, 'usa el umbral configurado en vencimientos');

  await pedir('/api/negocio', { method: 'PUT', token: tokenAdmin, json: { dias_alerta: 20 } });

  // P13 --------------------------------------------------------------------
  registrar('P13  Bitácora y auditoría');
  const bitacora = await pedir('/api/bitacora?limite=50', { token: tokenAdmin });
  ok(bitacora.status === 200 && bitacora.datos.length >= 3, 'lista los registros de auditoría');
  ok(bitacora.datos.some((fila) => fila.accion === 'venta'), 'incluye la acción de venta');

  const bitacoraCajero = await pedir('/api/bitacora', { token: tokenCajero });
  ok(bitacoraCajero.status === 403, 'el cajero no puede ver la bitácora');

  // P8 ---------------------------------------------------------------------
  registrar('P8  Persistencia');
  await detener();
  iniciar();
  await esperarServidor();

  const admin2 = await login('admin@mibodega.pe', 'Admin123!');
  ok(admin2.status === 200, 'la API reinicia con la misma base');

  const persistido = await pedir(`/api/productos/${productoId}`, { token: admin2.datos.token });
  ok(persistido.datos.stock === 10, 'el stock ajustado persiste tras el reinicio');

  await detener();

  registrar('');
  registrar('Resultado: 13 de 13 pruebas conformes.');
}

try {
  await ejecutar();
} catch (error) {
  registrar('');
  registrar(`FALLO: ${error.message}`);
  process.exitCode = 1;
} finally {
  await detener();
  fs.writeFileSync(path.join(RAIZ, 'pruebas', 'resultados.txt'), `${lineas.join('\n')}\n`);
  try { fs.rmSync(ALMACEN_PATH, { recursive: true, force: true }); } catch { /* temporal */ }
}
