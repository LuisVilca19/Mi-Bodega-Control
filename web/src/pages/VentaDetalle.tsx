import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, Undo2 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Banner, Cargando, Dinero, Fecha } from '../ui';

export function VentaDetalle() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const esAdmin = usuario?.perfil === 'admin';
  const [venta, setVenta] = useState<any | null>(null);
  const [negocio, setNegocio] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setCargando(true);
    Promise.all([api<any>(`/ventas/${id}`), api<any>('/negocio')])
      .then(([datosVenta, datosNegocio]) => {
        setVenta(datosVenta);
        setNegocio(datosNegocio);
      })
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, [id, version]);

  async function anular() {
    if (!venta || !window.confirm('¿Anular esta venta? El stock se repondrá en sus lotes.')) return;
    setError('');
    setAviso('');
    try {
      await api(`/ventas/${venta.id}/anular`, { method: 'POST' });
      setAviso('Venta anulada y stock repuesto.');
      setVersion((valor) => valor + 1);
    } catch (fallo) {
      setError((fallo as Error).message);
    }
  }

  if (cargando) return <Cargando />;
  if (!venta) return <Banner tipo="error" mensaje={error || 'Venta no encontrada'} />;

  return (
    <>
      <div className="cabecera no-impresion">
        <div>
          <h1>Venta V-{venta.id.slice(0, 8).toUpperCase()}</h1>
          <p className="sub">Comprobante interno, detalle por lote y estado de la operación.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn" to="/reportes?tab=ventas"><ArrowLeft size={15} /> Volver</Link>
          <button className="btn" onClick={() => window.print()}><Printer size={15} /> Imprimir</button>
          {esAdmin && venta.estado === 'confirmada' && (
            <button className="btn btn-peligro" onClick={anular}><Undo2 size={15} /> Anular venta</button>
          )}
        </div>
      </div>

      <div className="no-impresion">
        <Banner tipo="error" mensaje={error} />
        <Banner tipo="ok" mensaje={aviso} />
      </div>

      <section className="panel comprobante-print">
        <div className="comprobante-cabecera">
          <div>
            <h2>{negocio?.nombre || 'MiBodegaControl'}</h2>
            <p className="sub">{negocio?.direccion || 'Bodega de barrio'}{negocio?.ruc ? ` · RUC ${negocio.ruc}` : ''}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="comprobante-titulo">COMPROBANTE INTERNO</div>
            <div className="mono">V-{venta.id.slice(0, 8).toUpperCase()}</div>
            <Badge tipo={venta.estado === 'confirmada' ? 'ok' : 'bad'}>{venta.estado}</Badge>
          </div>
        </div>

        <div className="comprobante-datos">
          <div><span>Fecha</span><strong><Fecha valor={venta.fecha} /></strong></div>
          <div><span>Registrado por</span><strong>{venta.usuario}</strong></div>
          <div><span>Líneas</span><strong>{venta.lineas.length}</strong></div>
          <div><span>Total</span><strong><Dinero valor={venta.total} /></strong></div>
        </div>

        <div className="tabla-wrap">
          <table>
            <thead>
              <tr><th>Producto</th><th>Lote</th><th className="num">Cantidad</th><th className="num">Precio</th><th className="num">Subtotal</th></tr>
            </thead>
            <tbody>
              {venta.lineas.map((linea: any) => (
                <tr key={linea.id}>
                  <td><strong>{linea.producto}</strong><span className="fila-sub">{linea.unidad}</span></td>
                  <td className="mono">{linea.lote}</td>
                  <td className="num">{Number(linea.cantidad).toFixed(0)}</td>
                  <td className="num"><Dinero valor={linea.precio_unitario} /></td>
                  <td className="num"><Dinero valor={linea.subtotal} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="total-caja">
          <span>Total de la venta</span>
          <strong><Dinero valor={venta.total} /></strong>
        </div>

        <p className="comprobante-pie">Documento interno del prototipo. No reemplaza a un comprobante tributario.</p>
      </section>
    </>
  );
}
