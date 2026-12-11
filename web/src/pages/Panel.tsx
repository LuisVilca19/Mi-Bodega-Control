import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, Boxes, CalendarClock, History, ShoppingCart, Wallet,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Banner, Cargando, Dinero, EstadoVencimiento, Fecha } from '../ui';

type PanelDatos = {
  productos: number;
  stock_valorizado: number;
  ventas_hoy: { cantidad: number; total: number };
  alertas: { total: number; detalle: any[] };
  proximos_vencimientos: any[];
  ultimos_movimientos: any[];
};

export function Panel() {
  const { usuario } = useAuth();
  const [datos, setDatos] = useState<PanelDatos | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  async function cargar() {
    try {
      setError('');
      setDatos(await api<PanelDatos>('/panel'));
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => { cargar(); }, []);

  async function atender(id: string) {
    try {
      await api(`/alertas/${id}/atender`, { method: 'PATCH' });
      await cargar();
    } catch (fallo) {
      setError((fallo as Error).message);
    }
  }

  if (cargando) return <Cargando />;

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Buen día, {usuario?.nombre?.split(' ')[0]}</h1>
          <p className="sub">Resumen de la bodega y alertas que requieren atención.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn" to="/reportes">Reportes</Link>
          <Link className="btn" to="/recepciones/nueva">Registrar recepción</Link>
          <Link className="btn btn-primario" to="/ventas/nueva"><ShoppingCart size={15} /> Nueva venta</Link>
        </div>
      </div>

      <Banner tipo="error" mensaje={error} />

      <div className="tarjetas">
        <div className="stat">
          <div className="stat-etiqueta">Productos activos</div>
          <div className="stat-valor">{datos?.productos ?? 0}</div>
          <div className="stat-nota">Catálogo con stock y precios</div>
        </div>
        <div className="stat">
          <div className="stat-etiqueta">Stock valorizado</div>
          <div className="stat-valor"><Dinero valor={datos?.stock_valorizado} /></div>
          <div className="stat-nota">Existencias por precio de venta</div>
        </div>
        <div className="stat">
          <div className="stat-etiqueta">Ventas de hoy</div>
          <div className="stat-valor">{datos?.ventas_hoy.cantidad ?? 0}</div>
          <div className="stat-nota"><Dinero valor={datos?.ventas_hoy.total} /> vendidos</div>
        </div>
        <div className="stat">
          <div className="stat-etiqueta">Alertas vigentes</div>
          <div className="stat-valor">{datos?.alertas.total ?? 0}</div>
          <div className="stat-nota">Stock bajo o vencimiento</div>
        </div>
      </div>

      <div className="dos-columnas">
        <section className="panel">
          <div className="panel-cabecera">
            <div>
              <h2>Alertas vigentes</h2>
              <div className="sub">Se generan al consultar el panel y se marcan como atendidas.</div>
            </div>
            <AlertTriangle size={20} color="#8a5a12" />
          </div>

          {datos?.alertas.detalle.length ? (
            <div className="lista-alertas">
              {datos.alertas.detalle.map((alerta) => (
                <div className="alerta-item" key={alerta.id}>
                  <span className={`punto ${alerta.tipo === 'vencimiento' ? 'punto-rojo' : 'punto-ambar'}`} />
                  <div className="texto">
                    <p>{alerta.mensaje}</p>
                    <small>
                      {alerta.tipo === 'vencimiento' && alerta.fecha_vencimiento
                        ? <>Vence <Fecha valor={alerta.fecha_vencimiento} /> · {alerta.dias} días</>
                        : 'Stock por debajo del mínimo configurado'}
                    </small>
                  </div>
                  <Badge tipo={alerta.tipo === 'vencimiento' ? 'bad' : 'warn'}>
                    {alerta.tipo === 'vencimiento' ? 'Vencimiento' : 'Stock'}
                  </Badge>
                  <button className="btn btn-pequeno" onClick={() => atender(alerta.id)}>Atender</button>
                </div>
              ))}
            </div>
          ) : (
            <div className="vacio">Sin alertas pendientes. La bodega está al día.</div>
          )}

          <div style={{ marginTop: 12 }}>
            <Link to="/vencimientos" className="pista">Ver todos los vencimientos <ArrowRight size={12} style={{ verticalAlign: '-2px' }} /></Link>
          </div>
        </section>

        <div>
          <section className="panel">
            <div className="panel-cabecera">
              <div>
                <h2>Próximos vencimientos</h2>
                <div className="sub">Lotes con existencias</div>
              </div>
              <CalendarClock size={20} color="#145a75" />
            </div>
            {datos?.proximos_vencimientos.length ? (
              <table>
                <thead><tr><th>Producto</th><th>Fecha</th><th className="num">Días</th></tr></thead>
                <tbody>
                  {datos.proximos_vencimientos.map((lote, indice) => (
                    <tr key={`${lote.codigo}-${indice}`}>
                      <td>{lote.producto}<span className="fila-sub">Lote {lote.codigo}</span></td>
                      <td><Fecha valor={lote.fecha_vencimiento} /></td>
                      <td className="num"><EstadoVencimiento estado={lote.dias < 0 ? 'vencido' : lote.dias <= 20 ? 'por_vencer' : 'vigente'} dias={lote.dias} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <div className="vacio">Sin vencimientos registrados.</div>}
          </section>

          <section className="panel">
            <div className="panel-cabecera">
              <div>
                <h2>Últimos movimientos</h2>
                <div className="sub">Entradas, salidas y ajustes</div>
              </div>
              <History size={20} color="#145a75" />
            </div>
            {datos?.ultimos_movimientos.length ? (
              <table>
                <thead><tr><th>Producto</th><th>Tipo</th><th className="num">Cantidad</th></tr></thead>
                <tbody>
                  {datos.ultimos_movimientos.map((movimiento, indice) => (
                    <tr key={indice}>
                      <td>{movimiento.producto}<span className="fila-sub">{movimiento.motivo}</span></td>
                      <td>
                        <Badge tipo={movimiento.tipo === 'entrada' ? 'ok' : movimiento.tipo === 'salida' ? 'bad' : 'info'}>
                          {movimiento.tipo}
                        </Badge>
                      </td>
                      <td className="num">{Number(movimiento.cantidad).toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <div className="vacio">Sin movimientos.</div>}
            <div style={{ marginTop: 10 }}>
              <Link to="/movimientos" className="pista">Ver historial completo <ArrowRight size={12} style={{ verticalAlign: '-2px' }} /></Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
