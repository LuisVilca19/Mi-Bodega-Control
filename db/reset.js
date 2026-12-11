import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
const ruta = process.env.DB_PATH || path.join(RAIZ, 'db', 'mibodega.db');

for (const sufijo of ['', '-journal', '-wal', '-shm']) {
  const archivo = `${ruta}${sufijo}`;
  if (fs.existsSync(archivo)) fs.rmSync(archivo);
}

console.log('Base eliminada. La próxima ejecución de la API la crea y siembra de nuevo.');
