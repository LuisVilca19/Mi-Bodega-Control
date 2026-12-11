import './env.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import { sembrar } from '../../db/seed.js';

// Los COUNT(*) de PostgreSQL llegan como int8; los necesitamos como número.
pg.types.setTypeParser(20, (valor) => Number(valor));

export const RAIZ = path.resolve(import.meta.dirname, '../..');
export const ALMACEN = process.env.ALMACEN_PATH || path.join(RAIZ, 'almacen');

const cadena = process.env.DATABASE_URL;
if (!cadena) {
  throw new Error('Falta DATABASE_URL. Configure .env.local o las variables de Render.');
}

export const pool = new pg.Pool({
  connectionString: cadena,
  ssl: /sslmode=(require|verify-ca|verify-full)/.test(cadena)
    ? { rejectUnauthorized: false }
    : undefined,
  max: Number(process.env.PG_POOL_MAX) || 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

pool.on('error', (error) => {
  console.error('Error inesperado en el pool de PostgreSQL:', error.message);
});

const contexto = new AsyncLocalStorage();

function convertir(sql) {
  let indice = 0;
  let salida = '';
  let entreComillas = false;

  for (const caracter of sql) {
    if (caracter === "'") {
      entreComillas = !entreComillas;
      salida += caracter;
      continue;
    }
    if (caracter === '?' && !entreComillas) {
      indice += 1;
      salida += `$${indice}`;
      continue;
    }
    salida += caracter;
  }

  return salida;
}

function ejecutar(sql, parametros) {
  const cliente = contexto.getStore();
  return cliente
    ? cliente.query(convertir(sql), parametros)
    : pool.query(convertir(sql), parametros);
}

const db = {
  prepare(sql) {
    return {
      async get(...parametros) {
        const resultado = await ejecutar(sql, parametros);
        return resultado.rows[0];
      },
      async all(...parametros) {
        const resultado = await ejecutar(sql, parametros);
        return resultado.rows;
      },
      async run(...parametros) {
        const resultado = await ejecutar(sql, parametros);
        return { changes: resultado.rowCount, rows: resultado.rows };
      },
    };
  },
  async exec(sql) {
    await pool.query(sql);
  },
};

export { db };

export async function tx(fn) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await contexto.run(cliente, () => fn(cliente));
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    try { await cliente.query('ROLLBACK'); } catch { /* transacción ya cerrada */ }
    throw error;
  } finally {
    cliente.release();
  }
}

export async function guardarBitacora({ negocioId, usuarioId, accion, entidad, resultado = 'ok' }) {
  await db.prepare(`
    INSERT INTO bitacora (id, negocio_id, usuario_id, accion, entidad, resultado, fecha)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    negocioId,
    usuarioId || null,
    accion,
    entidad || null,
    resultado,
    new Date().toISOString(),
  );
}

export async function inicializar() {
  const schema = fs.readFileSync(path.join(RAIZ, 'db', 'schema.pg.sql'), 'utf8');
  await pool.query(schema);

  if (process.env.SEED_ON_START === '0') return;

  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM negocio');
  if (rows[0].total === 0) {
    await sembrar(db);
  }
}
