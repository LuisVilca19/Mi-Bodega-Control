export function httpError(status, mensaje) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

export function h(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function texto(valor, campo, { obligatorio = false, max = 200 } = {}) {
  const limpio = valor == null ? '' : String(valor).trim();
  if (obligatorio && !limpio) throw httpError(400, `El campo ${campo} es obligatorio`);
  if (limpio.length > max) throw httpError(400, `El campo ${campo} supera ${max} caracteres`);
  return limpio || null;
}

export function numero(valor, campo, { min = 0, max = 1e9, obligatorio = true } = {}) {
  if (valor === '' || valor == null) {
    if (obligatorio) throw httpError(400, `El campo ${campo} es obligatorio`);
    return null;
  }
  const n = Number(valor);
  if (!Number.isFinite(n)) throw httpError(400, `El campo ${campo} debe ser numérico`);
  if (n < min || n > max) throw httpError(400, `El campo ${campo} debe estar entre ${min} y ${max}`);
  return n;
}

export function fechaISO(valor, campo, { obligatorio = false } = {}) {
  if (!valor) {
    if (obligatorio) throw httpError(400, `El campo ${campo} es obligatorio`);
    return null;
  }
  const texto = String(valor).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto) || Number.isNaN(Date.parse(`${texto}T00:00:00`))) {
    throw httpError(400, `El campo ${campo} no es una fecha válida`);
  }
  return texto;
}

export function hoyISO() {
  const ahora = new Date();
  const zona = new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000);
  return zona.toISOString().slice(0, 10);
}

export function diasHasta(fecha) {
  if (!fecha) return null;
  const hoy = new Date(`${hoyISO()}T00:00:00`);
  const objetivo = new Date(`${fecha}T00:00:00`);
  return Math.round((objetivo - hoy) / 86400000);
}

export function estadoVencimiento(fecha) {
  const dias = diasHasta(fecha);
  if (dias == null) return { estado: 'sin_fecha', dias: null };
  if (dias < 0) return { estado: 'vencido', dias };
  if (dias <= 20) return { estado: 'por_vencer', dias };
  return { estado: 'vigente', dias };
}

export function redondear(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}
