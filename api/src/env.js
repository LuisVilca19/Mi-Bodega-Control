import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '../..');

for (const archivo of ['.env.local', '.env']) {
  const ruta = path.join(RAIZ, archivo);
  if (!fs.existsSync(ruta)) continue;
  if (process.env.DATABASE_URL) break;

  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(ruta);
  } else {
    const contenido = fs.readFileSync(ruta, 'utf8');
    for (const linea of contenido.split(/\r?\n/)) {
      const limpia = linea.trim();
      if (!limpia || limpia.startsWith('#') || !limpia.includes('=')) continue;
      const indice = limpia.indexOf('=');
      const clave = limpia.slice(0, indice).trim();
      const valor = limpia.slice(indice + 1).trim().replace(/^["']|["']$/g, '');
      if (!(clave in process.env)) process.env[clave] = valor;
    }
  }
}
