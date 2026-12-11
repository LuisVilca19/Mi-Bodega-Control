import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Paperclip, Upload } from 'lucide-react';
import { api, descargarArchivo } from '../api';
import { Badge, Banner, Cargando, Dinero, Fecha } from '../ui';

function tamano(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RecepcionDetalle() {
  const { id } = useParams();
  const [recepcion, setRecepcion] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(true);
  const [subiendo, setSubiendo] = useState(false);

  async function cargar() {
    try {
      setRecepcion(await api<any>(`/recepciones/${id}`));
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => { cargar(); }, [id]);

  async function adjuntar(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;
    setError('');
    setAviso('');

    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(archivo.type)) {
      setError('Solo se aceptan archivos PDF, JPG o PNG.');
      return;
    }
    if (archivo.size > 10 * 1024 * 1024) {
      setError('El archivo supera el límite de 10 MB.');
      return;
    }

    const lector = new FileReader();
    lector.onload = async () => {
      setSubiendo(true);
      try {
        const base64 = String(lector.result).split(',')[1] || '';
        await api(`/recepciones/${id}/comprobante`, {
          method: 'POST',
          json: { nombreArchivo: archivo.name, tipoMime: archivo.type, contenidoBase64: base64 },
        });
        setAviso('Comprobante adjuntado correctamente.');
        await cargar();
      } catch (fallo) {
        setError((fallo as Error).message);
      } finally {
        setSubiendo(false);
        evento.target.value = '';
      }
    };
    lector.readAsDataURL(archivo);
  }

  async function descargar() {
    try {
      await descargarArchivo(`/comprobantes/${recepcion.comprobante.id}/descargar`, recepcion.comprobante.nombre_archivo);
    } catch (fallo) {
      setError((fallo as Error).message);
    }
  }

  if (cargando) return <Cargando />;
  if (!recepcion) return <Banner tipo="error" mensaje={error || 'Recepción no encontrada'} />;

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Recepción de {recepcion.proveedor}</h1>
          <p className="sub"><Fecha valor={recepcion.fecha} /> · registrada por {recepcion.usuario}</p>
        </div>
        <Link className="btn" to="/recepciones"><ArrowLeft size={15} /> Volver</Link>
      </div>

      <Banner tipo="error" mensaje={error} />
      <Banner tipo="ok" mensaje={aviso} />

      <section className="panel">
        <div className="panel-cabecera">
          <div>
            <h2>Líneas recibidas</h2>
            <div className="sub">Cada línea generó un lote y un movimiento de entrada.</div>
          </div>
          <Badge tipo="info">{recepcion.lineas.length} líneas</Badge>
        </div>

        <div className="tabla-wrap">
          <table>
            <thead>
              <tr><th>Producto</th><th>Lote</th><th>Vence</th><th className="num">Cantidad</th><th className="num">Costo</th><th className="num">Subtotal</th></tr>
            </thead>
            <tbody>
              {recepcion.lineas.map((linea: any) => (
                <tr key={linea.id}>
                  <td><strong>{linea.producto}</strong><span className="fila-sub">{linea.unidad}</span></td>
                  <td className="mono">{linea.codigo}</td>
                  <td><Fecha valor={linea.fecha_vencimiento} /></td>
                  <td className="num">{Number(linea.cantidad).toFixed(0)}</td>
                  <td className="num"><Dinero valor={linea.costo_unitario} /></td>
                  <td className="num"><Dinero valor={linea.subtotal} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="total-caja">
          <span>Total de la recepción</span>
          <strong><Dinero valor={recepcion.total} /></strong>
        </div>
      </section>

      <section className="panel">
        <div className="panel-cabecera">
          <div>
            <h2>Comprobante del proveedor</h2>
            <div className="sub">PDF, JPG o PNG de hasta 10 MB. El archivo se guarda fuera de la base.</div>
          </div>
          <Paperclip size={20} color="#145a75" />
        </div>

        {recepcion.comprobante ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '12px 0' }}>
            <FileText size={28} color="#145a75" />
            <div style={{ flex: 1, minWidth: 200 }}>
              <strong>{recepcion.comprobante.nombre_archivo}</strong>
              <div className="pista">
                {recepcion.comprobante.tipo_mime} · {tamano(recepcion.comprobante.tamano_bytes)} · cargado el <Fecha valor={recepcion.comprobante.cargado_en} />
              </div>
            </div>
            <button className="btn" onClick={descargar}><Download size={15} /> Descargar</button>
          </div>
        ) : (
          <div className="vacio">Esta recepción todavía no tiene comprobante adjunto.</div>
        )}

        <div style={{ marginTop: 14, borderTop: '1px solid var(--linea)', paddingTop: 14 }}>
          <label className="btn" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> {subiendo ? 'Subiendo…' : 'Adjuntar comprobante'}
            <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={adjuntar} disabled={subiendo} style={{ display: 'none' }} />
          </label>
          <span className="pista" style={{ marginLeft: 10 }}>Se conserva el archivo anterior como inactivo.</span>
        </div>
      </section>
    </>
  );
}
