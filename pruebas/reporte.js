import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
const origen = path.join(RAIZ, 'pruebas', 'resultados.txt');
const destino = path.join(RAIZ, 'pruebas', 'resultados.html');

if (!fs.existsSync(origen)) {
  console.error('Primero ejecute npm test para generar pruebas/resultados.txt');
  process.exit(1);
}

const escapar = (texto) => texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const texto = fs.readFileSync(origen, 'utf8');
const resumen = /13 de 13 pruebas conformes/.test(texto) ? '13 de 13 pruebas conformes' : 'Revisar la salida';

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Pruebas — MiBodegaControl</title>
<style>
  :root{--tinta:#201e1a;--suave:#6f695f;--linea:#e4ded1;--fondo:#faf8f2;--papel:#fffdf8}
  *{box-sizing:border-box} body{margin:0;background:var(--fondo);color:var(--tinta);font:13px/1.6 Consolas,"Cascadia Mono",monospace}
  .marco{width:min(980px,calc(100% - 48px));margin:0 auto;padding:26px 0 40px}
  header{display:flex;align-items:center;gap:12px;padding-bottom:14px;border-bottom:1px solid var(--linea);font-family:"Segoe UI",sans-serif}
  .logo{width:32px;height:32px;border-radius:8px;background:var(--tinta);color:#fff;display:grid;place-items:center;font-weight:700}
  h1{font-family:Georgia,serif;font-size:26px;margin:16px 0 4px}
  .sub{color:var(--suave);font-family:"Segoe UI",sans-serif;font-size:13px;margin-bottom:16px}
  .panel{background:var(--papel);border:1px solid var(--linea);border-radius:10px;padding:18px 20px}
  pre{margin:0;white-space:pre-wrap}
  .resumen{background:#e9f3ed;color:#2f6b4f;border:1px solid #c3ddcd;border-radius:8px;padding:12px 16px;font-family:'Segoe UI',sans-serif;font-weight:700;margin-bottom:14px}
  .ok{color:#2f6b4f;font-weight:700}
</style></head><body><div class="marco">
  <header><div class="logo">MB</div><div><strong>MiBodegaControl</strong><div class="sub" style="margin:0">Salida de pruebas automatizadas · PFS 2</div></div></header>
  <h1>Pruebas P0–P13</h1>
  <p class="sub">Ejecutadas con <code>npm test</code> sobre un branch de prueba; el archivo se guarda en <code>pruebas/resultados.txt</code>.</p>
  <div class="resumen">Resultado: ${resumen}</div>
  <div class="panel"><pre>${escapar(texto.trim())}</pre></div>
</div></body></html>`;

fs.writeFileSync(destino, html);
console.log('Reporte generado en pruebas/resultados.html');
