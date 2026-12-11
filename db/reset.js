import '../api/src/env.js';
import { inicializar, pool } from '../api/src/db.js';

if (process.env.NEON_BRANCH !== 'test' && process.env.CONFIRM_RESET !== '1') {
  console.error('Reset bloqueado. Use NEON_BRANCH=test o CONFIRM_RESET=1 para una base descartable.');
  process.exit(1);
}

try {
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE');
  await pool.query('CREATE SCHEMA public');
  await inicializar();
  console.log('Base PostgreSQL reiniciada y sembrada.');
} finally {
  await pool.end();
}
