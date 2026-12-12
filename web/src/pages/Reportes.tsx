import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BarChart3, Download, Package, PlusCircle, ShoppingBag, TrendingUp, Wallet,
} from 'lucide-react';
import { api, descargarArchivo } from '../api';
import { Banner, Cargando, Dinero } from '../ui';
import { Ventas } from './Ventas';

const hoyISO = () => new Date().toISOString().slice(0, 10);
const haceDias = (dias: number) => new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10);

type Reporte = {
  desde: string;
  hasta: string;
  resumen: { ventas: number; total: number; ticket_promedio: number; unidades: number };
  top: any[];
  diario: any[];
  stock: { valor: number; productos: number };
};

export function Reportes() {
  const [params, setParams] = useSearchParams();
  const vista = params.get('tab') === 'ventas' ? 'ventas' : 'resumen';
  const [desde, setDesde] = useState(haceDias(29));
  const [hasta, setHasta] = useState(hoyISO());
  const [datos, setDatos] = useState<Reporte | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [descargando, setDescargando] = useState(false);

  useEffect(() => {
    setCargando(true);
    setError('');
    api<Reporte>(`/reportes?desde=${desde}&hasta=${hasta}`)
      .then(setDatos)
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, [desde, hasta]);

  const maxDiario = useMemo(
    () => Math.max(1, ...(datos?.diario || []).map((fila) => Number(fila.total))),
    [datos],
  );

  function cambiarVista(nueva: 'resumen' | 'ventas') {
    setParams(nueva === 'ventas' ? { tab: 'ventas' } : {});
  }

  async function exportar() {
    setDescargando(true);
    setError('');
    try {
      await descargarArchivo(`/reportes/ventas.csv?desde=${desde}&hasta=${hasta}`, `ventas_${desde}_${hasta}.csv`);
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setDescargando(false);
    }
  }

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Reportes</h1>
          <p className="sub">Resumen del periodo e historial de ventas de la bodega.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {vista === 'resumen' && (
            <button className="btn" onClick={exportar} disabled={descargando || cargando}>
              <Download size={15} /> {descargando ? 'Generando…' : 'Exportar CSV'}
            </button>
          )}
          <Link className="btn btn-primario" to="/ventas/nueva">
            <PlusCircle size={15} /> Nueva venta
          </Link>
        </div>
      </div>

      <div className="tabs-pill" role="tablist" aria-label="Vistas de reportes">
        <button
          type="button"
          role="tab"
          aria-selected={vista === 'resumen'}
          className={vista === 'resumen' ? 'activo' : ''}
          onClick={() => cambiarVista('resumen')}
        >
          Resumen
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vista === 'ventas'}
          className={vista === 'ventas' ? 'activo' : ''}
          onClick={() => cambiarVista('ventas')}
        >
          Ventas
        </button>
      </div>

      {vista === 'ventas' ? (
        <Ventas embebido />
      ) : (
        <>
          <Banner tipo="error" mensaje={error} />

          <section className="panel" style={{ marginBottom: 18 }}>
            <div className="barra">
              <div className="campo">
                <label>Desde</label>
                <input className="input" type="date" value={desde} onChange={(evento) => setDesde(evento.target.value)} />
              </div>
              <div className="campo">
                <label>Hasta</label>
                <input className="input" type="date" value={hasta} onChange={(evento) => setHasta(evento.target.value)} />
              </div>
              <div className="campo" style={{ flex: 1 }}>
                <label>Atajos</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn btn-pequeno" onClick={() => { setDesde(hoyISO()); setHasta(hoyISO()); }}>Hoy</button>
                  <button className="btn btn-pequeno" onClick={() => { setDesde(haceDias(6)); setHasta(hoyISO()); }}>7 días</button>
                  <button className="btn btn-pequeno" onClick={() => { setDesde(haceDias(29)); setHasta(hoyISO()); }}>30 días</button>
                </div>
              </div>
            </div>
          </section>

          {cargando && !datos ? <Cargando /> : (
            <>
              <div className="tarjetas">
                <div className="stat">
                  <div className="stat-etiqueta"><ShoppingBag size={12} /> Ventas</div>
                  <div className="stat-valor">{datos?.resumen.ventas ?? 0}</div>
                  <div className="stat-nota">Operaciones confirmadas</div>
                </div>
                <div className="stat">
                  <div className="stat-etiqueta"><Wallet size={12} /> Ingresos</div>
                  <div className="stat-valor"><Dinero valor={datos?.resumen.total} /></div>
                  <div className="stat-nota">Total vendido en el periodo</div>
                </div>
                <div className="stat">
                  <div className="stat-etiqueta"><TrendingUp size={12} /> Ticket promedio</div>
                  <div className="stat-valor"><Dinero valor={datos?.resumen.ticket_promedio} /></div>
                  <div className="stat-nota">{datos?.resumen.unidades ?? 0} unidades vendidas</div>
                </div>
                <div className="stat">
                  <div className="stat-etiqueta"><Package size={12} /> Stock valorizado</div>
                  <div className="stat-valor"><Dinero valor={datos?.stock.valor} /></div>
                  <div className="stat-nota">{datos?.stock.productos ?? 0} productos activos</div>
                </div>
              </div>

              <div className="dos-columnas">
                <section className="panel">
                  <div className="panel-cabecera">
                    <div>
                      <h2>Productos más vendidos</h2>
                      <div className="sub">Ordenado por ingreso del periodo</div>
                    </div>
                    <BarChart3 size={20} color="#145a75" />
                  </div>
                  <div className="tabla-wrap">
                    <table>
                      <thead><tr><th>Producto</th><th className="num">Unidades</th><th className="num">Ingreso</th></tr></thead>
                      <tbody>
                        {(datos?.top || []).map((fila, indice) => (
                          <tr key={fila.id}>
                            <td>
                              <strong>{indice + 1}. {fila.nombre}</strong>
                              <span className="fila-sub">{fila.categoria}</span>
                            </td>
                            <td className="num">{Number(fila.unidades).toFixed(0)}</td>
                            <td className="num"><Dinero valor={fila.total} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!datos?.top.length && <div className="vacio">Sin ventas en el periodo.</div>}
                </section>

                <section className="panel">
                  <div className="panel-cabecera">
                    <div>
                      <h2>Ventas por día</h2>
                      <div className="sub">Ritmo diario del periodo</div>
                    </div>
                  </div>
                  <div className="grafico-barras">
                    {(datos?.diario || []).map((fila) => (
                      <div className="grafico-fila" key={fila.fecha}>
                        <span className="mono">{String(fila.fecha).slice(5)}</span>
                        <div className="grafico-pista">
                          <div className="grafico-barra" style={{ width: `${Math.max(4, (Number(fila.total) / maxDiario) * 100)}%` }} />
                        </div>
                        <span className="num"><Dinero valor={fila.total} /></span>
                      </div>
                    ))}
                  </div>
                  {!datos?.diario.length && <div className="vacio">Sin ventas en el periodo.</div>}
                </section>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
