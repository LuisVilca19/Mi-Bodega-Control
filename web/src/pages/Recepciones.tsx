import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, PlusCircle, ReceiptText } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Banner, Cargando, Dinero, Fecha } from '../ui';

export function Recepciones() {
  const { usuario } = useAuth();
  const esAdmin = usuario?.perfil === 'admin';
  const [recepciones, setRecepciones] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    api<any[]>('/recepciones')
      .then(setRecepciones)
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <Cargando />;

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Recepciones</h1>
          <p className="sub">Ingresos de mercadería con lotes, vencimientos y comprobante del proveedor.</p>
        </div>
        {esAdmin && <Link className="btn btn-primario" to="/recepciones/nueva"><PlusCircle size={15} /> Nueva recepción</Link>}
      </div>

      <Banner tipo="error" mensaje={error} />

      <section className="panel">
        <div className="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Proveedor</th>
                <th>Fecha</th>
                <th>Registrado por</th>
                <th className="num">Líneas</th>
                <th className="num">Total</th>
                <th>Comprobante</th>
                <th style={{ textAlign: 'right' }}>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {recepciones.map((recepcion) => (
                <tr key={recepcion.id}>
                  <td><strong>{recepcion.proveedor}</strong><span className="fila-sub mono">{recepcion.id.slice(0, 8)}</span></td>
                  <td><Fecha valor={recepcion.fecha} /></td>
                  <td>{recepcion.usuario}</td>
                  <td className="num">{recepcion.items}</td>
                  <td className="num"><Dinero valor={recepcion.total} /></td>
                  <td>{recepcion.comprobantes ? <Badge tipo="ok">Adjunto</Badge> : <Badge tipo="muted">Sin archivo</Badge>}</td>
                  <td className="acciones">
                    <Link className="btn btn-pequeno" to={`/recepciones/${recepcion.id}`}><Eye size={13} /> Ver</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!recepciones.length && (
          <div className="vacio">
            <ReceiptText size={22} style={{ display: 'block', margin: '0 auto 8px' }} />
            Todavía no hay recepciones registradas.
          </div>
        )}
      </section>
    </>
  );
}
