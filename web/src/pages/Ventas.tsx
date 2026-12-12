import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, PlusCircle, ReceiptText, Undo2 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Banner, Cargando, Dinero, Fecha } from '../ui';

export function Ventas({ embebido = false }: { embebido?: boolean }) {
  const { usuario } = useAuth();
  const esAdmin = usuario?.perfil === 'admin';
  const [ventas, setVentas] = useState<any[]>([]);
  const [estado, setEstado] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setCargando(true);
    const parametros = new URLSearchParams();
    if (estado) parametros.set('estado', estado);
    if (desde) parametros.set('desde', desde);
    if (hasta) parametros.set('hasta', hasta);
    api<any[]>(`/ventas?${parametros.toString()}`)
      .then(setVentas)
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, [estado, desde, hasta, version]);

  async function anular(venta: any) {
    if (!window.confirm(`¿Anular la venta ${venta.id.slice(0, 8)}? El stock se repondrá en sus lotes.`)) return;
    setError('');
    setAviso('');
    try {
      await api(`/ventas/${venta.id}/anular`, { method: 'POST' });
      setAviso(`Venta ${venta.id.slice(0, 8)} anulada y stock repuesto.`);
      setVersion((valor) => valor + 1);
    } catch (fallo) {
      setError((fallo as Error).message);
    }
  }

  const total = ventas.filter((venta) => venta.estado === 'confirmada')
    .reduce((suma, venta) => suma + Number(venta.total), 0);

  return (
    <>
      {!embebido && (
        <div className="cabecera">
          <div>
            <h1>Ventas</h1>
            <p className="sub">Historial de ventas, detalle por lote y anulación con reposición de stock.</p>
          </div>
          <Link className="btn btn-primario" to="/ventas/nueva"><PlusCircle size={15} /> Nueva venta</Link>
        </div>
      )}

      <Banner tipo="error" mensaje={error} />
      <Banner tipo="ok" mensaje={aviso} />

      <div className="tarjetas">
        <div className="stat">
          <div className="stat-etiqueta">Ventas listadas</div>
          <div className="stat-valor">{ventas.length}</div>
          <div className="stat-nota">Según los filtros aplicados</div>
        </div>
        <div className="stat">
          <div className="stat-etiqueta">Total confirmado</div>
          <div className="stat-valor"><Dinero valor={total} /></div>
          <div className="stat-nota">Ventas no anuladas</div>
        </div>
        <div className="stat">
          <div className="stat-etiqueta">Anuladas</div>
          <div className="stat-valor">{ventas.filter((venta) => venta.estado === 'anulada').length}</div>
          <div className="stat-nota">Con reposición de stock</div>
        </div>
        <div className="stat">
          <div className="stat-etiqueta">Periodo</div>
          <div className="stat-valor" style={{ fontSize: 18 }}>{desde || 'Todo'} → {hasta || 'hoy'}</div>
          <div className="stat-nota">Filtro por fecha</div>
        </div>
      </div>

      <section className="panel">
        <div className="barra">
          <div className="campo">
            <label>Estado</label>
            <select value={estado} onChange={(evento) => setEstado(evento.target.value)}>
              <option value="">Todas</option>
              <option value="confirmada">Confirmadas</option>
              <option value="anulada">Anuladas</option>
            </select>
          </div>
          <div className="campo">
            <label>Desde</label>
            <input className="input" type="date" value={desde} onChange={(evento) => setDesde(evento.target.value)} />
          </div>
          <div className="campo">
            <label>Hasta</label>
            <input className="input" type="date" value={hasta} onChange={(evento) => setHasta(evento.target.value)} />
          </div>
        </div>

        {cargando ? <Cargando /> : (
          <>
            <div className="tabla-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th><th>Comprobante</th><th>Registrado por</th>
                    <th className="num">Líneas</th><th className="num">Total</th>
                    <th>Estado</th><th style={{ textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {ventas.map((venta) => (
                    <tr key={venta.id}>
                      <td><Fecha valor={venta.fecha} /></td>
                      <td><strong className="mono">V-{venta.id.slice(0, 8).toUpperCase()}</strong></td>
                      <td>{venta.usuario}</td>
                      <td className="num">{venta.items}</td>
                      <td className="num"><Dinero valor={venta.total} /></td>
                      <td>
                        <Badge tipo={venta.estado === 'confirmada' ? 'ok' : 'bad'}>
                          {venta.estado}
                        </Badge>
                      </td>
                      <td className="acciones">
                        <Link className="btn btn-pequeno" to={`/ventas/${venta.id}`}><Eye size={13} /> Ver</Link>
                        {esAdmin && venta.estado === 'confirmada' && (
                          <> <button className="btn btn-pequeno btn-peligro" onClick={() => anular(venta)}><Undo2 size={13} /> Anular</button></>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!ventas.length && (
              <div className="vacio">
                <ReceiptText size={22} style={{ display: 'block', margin: '0 auto 8px' }} />
                No hay ventas para los filtros seleccionados.
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
