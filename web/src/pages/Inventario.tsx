import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PackagePlus, Pencil, RotateCcw, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Banner, Cargando, Dinero, EstadoVencimiento, Modal } from '../ui';

export function Inventario() {
  const { usuario } = useAuth();
  const esAdmin = usuario?.perfil === 'admin';
  const [productos, setProductos] = useState<any[]>([]);
  const [buscar, setBuscar] = useState('');
  const [incluirInactivos, setIncluirInactivos] = useState(false);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [ajuste, setAjuste] = useState<any | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    api<any[]>(`/inventario${incluirInactivos ? '?inactivos=1' : ''}`)
      .then((datos) => { if (activo) setProductos(datos); })
      .catch((fallo) => { if (activo) setError((fallo as Error).message); })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, [version, incluirInactivos]);

  const filtrados = useMemo(() => {
    const termino = buscar.trim().toLowerCase();
    if (!termino) return productos;
    return productos.filter((producto) =>
      producto.nombre.toLowerCase().includes(termino)
      || String(producto.categoria || '').toLowerCase().includes(termino));
  }, [productos, buscar]);

  async function desactivar(producto: any) {
    if (!window.confirm(`¿Desactivar ${producto.nombre}? Dejará de aparecer en el catálogo.`)) return;
    try {
      await api(`/productos/${producto.id}`, { method: 'DELETE' });
      setVersion((valor) => valor + 1);
    } catch (fallo) {
      setError((fallo as Error).message);
    }
  }

  async function reactivar(producto: any) {
    try {
      await api(`/productos/${producto.id}/reactivar`, { method: 'PATCH' });
      setVersion((valor) => valor + 1);
    } catch (fallo) {
      setError((fallo as Error).message);
    }
  }

  if (cargando) return <Cargando />;

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Inventario</h1>
          <p className="sub">Existencias por producto, stock mínimo y estado de vencimiento.</p>
        </div>
        {esAdmin && <Link className="btn btn-primario" to="/inventario/nuevo"><PackagePlus size={15} /> Nuevo producto</Link>}
      </div>

      <Banner tipo="error" mensaje={error} />

      <section className="panel">
        <div className="barra">
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={15} style={{ position: 'absolute', left: 11, top: 11, color: '#6f695f' }} />
            <input
              className="input" style={{ paddingLeft: 32 }} placeholder="Buscar por nombre o categoría…"
              value={buscar} onChange={(evento) => setBuscar(evento.target.value)}
            />
          </div>
          {esAdmin && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input type="checkbox" checked={incluirInactivos} onChange={(evento) => setIncluirInactivos(evento.target.checked)} />
              Mostrar inactivos
            </label>
          )}
          <span className="pista">{filtrados.length} productos</span>
        </div>

        <div className="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th className="num">Stock</th>
                <th className="num">Mínimo</th>
                <th className="num">Precio</th>
                <th>Vencimiento</th>
                {esAdmin && <th style={{ textAlign: 'right' }}>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {filtrados.map((producto) => (
                <tr key={producto.id}>
                  <td>
                    <strong>{producto.nombre}</strong>
                    <span className="fila-sub">
                      {producto.categoria} · {producto.unidad}
                      {!producto.activo && <> · <Badge tipo="bad">Inactivo</Badge></>}
                    </span>
                  </td>
                  <td className="num">
                    {Number(producto.stock).toFixed(0)}
                    {producto.stock_bajo && <span className="fila-sub"><Badge tipo="warn">Stock bajo</Badge></span>}
                  </td>
                  <td className="num">{Number(producto.stock_minimo).toFixed(0)}</td>
                  <td className="num"><Dinero valor={producto.precio_venta} /></td>
                  <td><EstadoVencimiento estado={producto.estado_vencimiento} dias={producto.dias_vencimiento} /></td>
                  {esAdmin && (
                    <td className="acciones">
                      <Link className="btn btn-pequeno" to={`/inventario/${producto.id}`}><Pencil size={13} /> Editar</Link>{' '}
                      {producto.activo ? (
                        <>
                          <button className="btn btn-pequeno" onClick={() => setAjuste(producto)}><SlidersHorizontal size={13} /> Ajustar</button>{' '}
                          <button className="btn btn-pequeno btn-peligro" onClick={() => desactivar(producto)}><Trash2 size={13} /> Baja</button>
                        </>
                      ) : (
                        <button className="btn btn-pequeno" onClick={() => reactivar(producto)}><RotateCcw size={13} /> Reactivar</button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!filtrados.length && <div className="vacio">No se encontraron productos con ese criterio.</div>}
      </section>

      {ajuste && (
        <AjusteModal
          producto={ajuste}
          onCerrar={() => setAjuste(null)}
          onGuardado={() => { setAjuste(null); setVersion((valor) => valor + 1); }}
        />
      )}
    </>
  );
}

function AjusteModal({ producto, onCerrar, onGuardado }: { producto: any; onCerrar: () => void; onGuardado: () => void }) {
  const [loteId, setLoteId] = useState(producto.lotes[0]?.id || '');
  const [cantidad, setCantidad] = useState('');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const lote = producto.lotes.find((item: any) => item.id === loteId);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await api('/ajustes', {
        method: 'POST',
        json: { loteId, cantidad: Number(cantidad), motivo },
      });
      onGuardado();
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={`Ajustar ${producto.nombre}`}
      sub="Use cantidad positiva para aumentar y negativa para disminuir el lote."
      onCerrar={onCerrar}
    >
      <Banner tipo="error" mensaje={error} />
      <form className="form" onSubmit={enviar}>
        <div className="campo">
          <label>Lote</label>
          <select value={loteId} onChange={(evento) => setLoteId(evento.target.value)} required>
            {producto.lotes.map((item: any) => (
              <option key={item.id} value={item.id}>
                {item.codigo} · {Number(item.cantidad_disponible).toFixed(0)} disp. · vence {item.fecha_vencimiento || 'sin fecha'}
              </option>
            ))}
          </select>
          {lote && <small>Saldo actual: {Number(lote.cantidad_disponible).toFixed(0)} unidades</small>}
        </div>
        <div className="campo">
          <label>Cantidad del ajuste</label>
          <input className="input" type="number" step="1" placeholder="Ej. -2 o 5" value={cantidad} onChange={(evento) => setCantidad(evento.target.value)} required />
        </div>
        <div className="campo">
          <label>Motivo</label>
          <input className="input" placeholder="Ej. merma, conteo físico, producto dañado" value={motivo} onChange={(evento) => setMotivo(evento.target.value)} required />
        </div>
        <div className="acciones-form">
          <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={enviando}>{enviando ? 'Guardando…' : 'Registrar ajuste'}</button>
        </div>
      </form>
    </Modal>
  );
}
