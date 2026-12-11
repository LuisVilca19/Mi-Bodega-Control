import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { api } from '../api';
import { Badge, Banner, Cargando, Fecha } from '../ui';

export function Movimientos() {
  const [productos, setProductos] = useState<any[]>([]);
  const [datos, setDatos] = useState<any | null>(null);
  const [tipo, setTipo] = useState('');
  const [productoId, setProductoId] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    api<any[]>('/productos').then(setProductos).catch(() => {});
  }, []);

  useEffect(() => {
    setCargando(true);
    const parametros = new URLSearchParams();
    if (tipo) parametros.set('tipo', tipo);
    if (productoId) parametros.set('productoId', productoId);
    if (desde) parametros.set('desde', desde);
    if (hasta) parametros.set('hasta', hasta);
    parametros.set('pagina', String(pagina));

    api<any>(`/movimientos?${parametros.toString()}`)
      .then(setDatos)
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, [tipo, productoId, desde, hasta, pagina]);

  function cambiarFiltro(accion: () => void) {
    setPagina(1);
    accion();
  }

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Movimientos</h1>
          <p className="sub">Historial de entradas, salidas y ajustes por producto y fecha.</p>
        </div>
        <History size={24} color="#145a75" />
      </div>

      <Banner tipo="error" mensaje={error} />

      <section className="panel">
        <div className="barra">
          <div className="campo">
            <label>Tipo</label>
            <select value={tipo} onChange={(evento) => cambiarFiltro(() => setTipo(evento.target.value))}>
              <option value="">Todos</option>
              <option value="entrada">Entradas</option>
              <option value="salida">Salidas</option>
              <option value="ajuste">Ajustes</option>
            </select>
          </div>
          <div className="campo" style={{ flex: 1, minWidth: 220 }}>
            <label>Producto</label>
            <select value={productoId} onChange={(evento) => cambiarFiltro(() => setProductoId(evento.target.value))}>
              <option value="">Todos</option>
              {productos.map((producto) => (
                <option key={producto.id} value={producto.id}>{producto.nombre}</option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label>Desde</label>
            <input className="input" type="date" value={desde} onChange={(evento) => cambiarFiltro(() => setDesde(evento.target.value))} />
          </div>
          <div className="campo">
            <label>Hasta</label>
            <input className="input" type="date" value={hasta} onChange={(evento) => cambiarFiltro(() => setHasta(evento.target.value))} />
          </div>
        </div>

        {cargando && !datos ? <Cargando /> : (
          <>
            <div className="tabla-wrap">
              <table>
                <thead>
                  <tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th className="num">Cantidad</th><th>Motivo</th><th>Usuario</th></tr>
                </thead>
                <tbody>
                  {(datos?.movimientos || []).map((movimiento: any) => (
                    <tr key={movimiento.id}>
                      <td><Fecha valor={movimiento.fecha} /></td>
                      <td><strong>{movimiento.producto}</strong><span className="fila-sub mono">{movimiento.lote_id.slice(0, 8)}</span></td>
                      <td>
                        <Badge tipo={movimiento.tipo === 'entrada' ? 'ok' : movimiento.tipo === 'salida' ? 'bad' : 'info'}>
                          {movimiento.tipo}
                        </Badge>
                      </td>
                      <td className="num" style={{ color: movimiento.cantidad < 0 ? 'var(--rojo)' : 'var(--verde)', fontWeight: 600 }}>
                        {movimiento.cantidad > 0 ? '+' : ''}{Number(movimiento.cantidad).toFixed(0)}
                      </td>
                      <td>{movimiento.motivo}</td>
                      <td>{movimiento.usuario}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!datos?.movimientos.length && <div className="vacio">Sin movimientos para los filtros seleccionados.</div>}

            <div className="pie-tabla">
              <span>{datos?.total ?? 0} movimientos · página {datos?.pagina ?? 1} de {datos?.paginas ?? 1}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-pequeno" disabled={(datos?.pagina ?? 1) <= 1} onClick={() => setPagina((valor) => Math.max(1, valor - 1))}>Anterior</button>
                <button className="btn btn-pequeno" disabled={(datos?.pagina ?? 1) >= (datos?.paginas ?? 1)} onClick={() => setPagina((valor) => valor + 1)}>Siguiente</button>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
