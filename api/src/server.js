import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

import { RAIZ, inicializar, pool } from './db.js';
import { authRouter, api } from './routes.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const ORIGENES = (process.env.CORS_ORIGIN || '').split(',').map((valor) => valor.trim()).filter(Boolean);
app.use((req, res, next) => {
  const origen = req.headers.origin;
  if (origen && (ORIGENES.length === 0 || ORIGENES.includes(origen))) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, servicio: 'MiBodegaControl API', version: '2.0.0' });
});

app.use('/api/auth', authRouter);
app.use('/api', api);

const dist = path.join(RAIZ, 'web', 'dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(dist, 'index.html'));
    }
    next();
  });
}

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ error: error.message || 'Error interno del servidor' });
});

const puerto = Number(process.env.PORT) || 4000;

async function main() {
  await inicializar();
  const servidor = app.listen(puerto, () => {
    console.log(`MiBodegaControl API escuchando en http://localhost:${puerto}`);
    if (!fs.existsSync(path.join(dist, 'index.html'))) {
      console.log('Aviso: web/dist no existe. Ejecute "npm run build" o use el servidor de Vite.');
    }
  });

  const cerrar = async () => {
    servidor.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
  };
  process.on('SIGTERM', cerrar);
  process.on('SIGINT', cerrar);
}

main().catch((error) => {
  console.error('No se pudo iniciar MiBodegaControl:', error.message);
  process.exit(1);
});
