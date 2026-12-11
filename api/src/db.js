import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { sembrar } from '../../db/seed.js';

export const RAIZ = path.resolve(import.meta.dirname, '../..');
export const RUTA_DB = process.env.DB_PATH || path.join(RAIZ, 'db', 'mibodega.db');
export const ALMACEN = process.env.ALMACEN_PATH || path.join(RAIZ, 'almacen');

fs.mkdirSync(path.dirname(RUTA_DB), { recursive: true });
fs.mkdirSync(ALMACEN, { recursive: true });

export const db = new DatabaseSync(RUTA_DB);
db.exec('PRAGMA foreign_keys = ON');
db.exec(fs.readFileSync(path.join(RAIZ, 'db', 'schema.sql'), 'utf8'));

const totalNegocios = db.prepare('SELECT COUNT(*) AS total FROM negocio').get().total;
if (totalNegocios === 0) {
  sembrar(db);
}

export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const resultado = fn();
    db.exec('COMMIT');
    return resultado;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* la transacción ya se cerró */ }
    throw error;
  }
}

export function guardarBitacora({ negocioId, usuarioId, accion, entidad, resultado = 'ok' }) {
  db.prepare('INSERT INTO bitacora (id, negocio_id, usuario_id, accion, entidad, resultado, fecha) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(crypto.randomUUID(), negocioId, usuarioId || null, accion, entidad || null, resultado, new Date().toISOString());
}
