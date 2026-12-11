import './env.js';
import crypto from 'node:crypto';

const DURACION_SEGUNDOS = 60 * 60 * 8;

function secreto() {
  return process.env.JWT_SECRET || 'mibodega-control-pfs2-dev-secret-2026';
}

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

export function hashPassword(contrasena) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(contrasena), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verificarPassword(contrasena, almacenado) {
  const partes = String(almacenado || '').split('$');
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;
  const [, salt, hash] = partes;
  const esperado = Buffer.from(hash, 'hex');
  const calculado = crypto.scryptSync(String(contrasena), salt, 64);
  return esperado.length === calculado.length && crypto.timingSafeEqual(esperado, calculado);
}

export function firmarToken(usuario) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify({
    sub: usuario.id,
    nombre: usuario.nombre,
    perfil: usuario.perfil,
    negocioId: usuario.negocio_id,
    negocioNombre: usuario.negocio_nombre || 'Mi bodega',
    exp: Math.floor(Date.now() / 1000) + DURACION_SEGUNDOS,
  }));
  const cuerpo = `${header}.${payload}`;
  const firma = crypto.createHmac('sha256', secreto()).update(cuerpo).digest('base64url');
  return `${cuerpo}.${firma}`;
}

export function verificarToken(token) {
  const partes = String(token || '').split('.');
  if (partes.length !== 3) throw new Error('Token inválido');
  const [header, payload, firma] = partes;
  const esperada = crypto.createHmac('sha256', secreto()).update(`${header}.${payload}`).digest('base64url');
  const a = Buffer.from(firma);
  const b = Buffer.from(esperada);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error('Token inválido');
  const datos = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  if (!datos.exp || datos.exp < Math.floor(Date.now() / 1000)) throw new Error('Sesión vencida');
  return datos;
}

export function auth(req, res, next) {
  const cabecera = req.headers.authorization || '';
  const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Sesión requerida' });
  try {
    req.usuario = verificarToken(token);
    next();
  } catch (error) {
    res.status(401).json({ error: error.message || 'Sesión inválida' });
  }
}

export function soloAdmin(req, res, next) {
  if (req.usuario?.perfil !== 'admin') {
    return res.status(403).json({ error: 'Esta acción requiere el perfil de administrador' });
  }
  next();
}
