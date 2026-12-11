import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
const carpeta = path.join(RAIZ, 'ejemplos');
fs.mkdirSync(carpeta, { recursive: true });

const escapar = (texto) => String(texto).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const lineas = [
  'COMPROBANTE DE COMPRA',
  'Distribuidora Andina S.A.C.',
  'RUC 20456789123',
  'Fecha: 06/12/2026',
  'Leche Gloria 400 g   x 12   S/ 38.40',
  'Total: S/ 38.40',
  'Documento de demostracion - PFS 2',
];

let contenido = 'BT /F1 10 Tf 60 760 Td 18 TL\n';
for (const linea of lineas) {
  contenido += `(${escapar(linea)}) Tj T*\n`;
}
contenido += 'ET';

const objetos = [];
objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>';
objetos[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
objetos[3] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>';
objetos[4] = `<< /Length ${Buffer.byteLength(contenido, 'latin1')} >>\nstream\n${contenido}\nendstream`;
objetos[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';

let pdf = '%PDF-1.4\n';
const posiciones = [0];
for (let i = 1; i <= 5; i += 1) {
  posiciones[i] = Buffer.byteLength(pdf, 'latin1');
  pdf += `${i} 0 obj\n${objetos[i]}\nendobj\n`;
}

const inicioXref = Buffer.byteLength(pdf, 'latin1');
pdf += 'xref\n0 6\n0000000000 65535 f \n';
for (let i = 1; i <= 5; i += 1) {
  pdf += `${String(posiciones[i]).padStart(10, '0')} 00000 n \n`;
}
pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;

const destino = path.join(carpeta, 'comprobante-demo.pdf');
fs.writeFileSync(destino, Buffer.from(pdf, 'latin1'));
console.log(`Comprobante demo generado: ${destino}`);
