import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Plus, ReceiptText, ShoppingCart, Trash2 } from 'lucide-react';
import { api } from '../api';
import { Badge, Banner, Cargando, Dinero } from '../ui';

export function VentaNueva() {
  const [productos, setProductos] = useState<any[]>([]);
  const [productoId, setProductoId] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [carrito, setCarrito] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<any | null>(null);

  useEffect(() => {
    api<any[]>('/productos')
      .then((datos) => {
        setProductos(datos);
        if (datos.length) setProductoId(datos[0].id);
      })
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, []);

  function agregar() {
    const producto = productos.find((item) => item.id === productoId);
    const n = Number(cantidad);
    if (!producto || !Number.isFinite(n) || n <= 0) return;
    setError('');

    setCarrito((actual) => {
      const existente = actual.find((linea) => linea.producto.id === producto.id);
      if (existente) {
        return actual.map((linea) => (linea.producto.id === producto.id
          ? { ...linea, cantidad: linea.cantidad + n }
          : linea));
      }
      return [...actual, { producto, cantidad: n }];
    });
    setCantidad('1');
  }

  function quitar(id: string) {
    setCarrito((actual) => actual.filter((linea) => linea.producto.id !== id));
  }

  const total = carrito.reduce((suma, linea) => suma + linea.cantidad * Number(linea.producto.precio_venta), 0);

  async function confirmar() {
    if (!carrito.length) { setError('Agregue al menos un producto.'); return; }
    setError('');
    setEnviando(true);
    try {
      const respuesta = await api<any>('/ventas', {
        method: 'POST',
        json: {
          lineas: carrito.map((linea) => ({ productoId: linea.producto.id, cantidad: linea.cantidad })),
        },
      });
      setResultado(respuesta);
      setCarrito([]);
    } catch (fallo) {
      setError((fallo as Error).message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return <Cargando />;

  if (resultado) {
    return (
      <>
        <div className="cabecera">
          <div>
            <h1>Venta registrada</h1>
            <p className="sub">El stock se descontó del lote más próximo a vencer.</p>
          </div>
        </div>

        <Banner tipo="ok" mensaje={`Venta ${resultado.id.slice(0, 8)} confirmada por un total de S/ ${Number(resultado.total).toFixed(2)}.`} />

        <section className="panel">
          <div className="panel-cabecera">
            <div>
              <h2>Detalle de la venta</h2>
              <div className="sub">Lotes asignados por FEFO (primero en vencer, primero en salir).</div>
            </div>
            <CheckCircle2 size={22} color="#2f6b4f" />
          </div>

          <table>
            <thead><tr><th>Producto</th><th>Lote</th><th className="num">Cantidad</th><th className="num">Precio</th><th className="num">Subtotal</th></tr></thead>
            <tbody>
              {resultado.lineas.map((linea: any, indice: number) => (
                <tr key={indice}>
                  <td>{linea.producto}</td>
                  <td className="mono">{linea.lote}</td>
                  <td className="num">{linea.cantidad}</td>
                  <td className="num"><Dinero valor={linea.precio_unitario} /></td>
                  <td className="num"><Dinero valor={linea.subtotal} /></td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="total-caja">
            <span>Total</span>
            <strong><Dinero valor={resultado.total} /></strong>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16, flexWrap: 'wrap' }}>
            <Link className="btn" to="/movimientos">Ver movimientos</Link>
            <Link className="btn" to={`/ventas/${resultado.id}`}><ReceiptText size={15} /> Ver comprobante</Link>
            <button className="btn btn-primario" onClick={() => setResultado(null)}>Registrar otra venta</button>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Nueva venta</h1>
          <p className="sub">La API verifica la disponibilidad por lote antes de confirmar y descuenta el más próximo a vencer.</p>
        </div>
        <ShoppingCart size={24} color="#145a75" />
      </div>

      <Banner tipo="error" mensaje={error} />
      <Banner tipo="info" mensaje="El total se calcula con el precio vigente del catálogo; el carrito es solo una vista." />

      <section className="panel">
        <div className="barra">
          <select value={productoId} onChange={(evento) => setProductoId(evento.target.value)} style={{ flex: 2 }}>
            {productos.map((producto) => (
              <option key={producto.id} value={producto.id}>
                {producto.nombre} — S/ {Number(producto.precio_venta).toFixed(2)} ({Number(producto.stock).toFixed(0)} disp.)
              </option>
            ))}
          </select>
          <input
            className="input" type="number" min="0.01" step="1" style={{ width: 110 }}
            value={cantidad} onChange={(evento) => setCantidad(evento.target.value)}
          />
          <button className="btn" onClick={agregar}><Plus size={15} /> Agregar</button>
        </div>

        <div className="tabla-wrap">
          <table>
            <thead>
              <tr><th>Producto</th><th className="num">Precio</th><th className="num">Cantidad</th><th className="num">Subtotal</th><th /></tr>
            </thead>
            <tbody>
              {carrito.map((linea) => (
                <tr key={linea.producto.id}>
                  <td>{linea.producto.nombre}<span className="fila-sub">{linea.producto.categoria}</span></td>
                  <td className="num"><Dinero valor={linea.producto.precio_venta} /></td>
                  <td className="num">{linea.cantidad}</td>
                  <td className="num"><Dinero valor={linea.cantidad * Number(linea.producto.precio_venta)} /></td>
                  <td className="acciones">
                    <button className="btn btn-pequeno btn-peligro" onClick={() => quitar(linea.producto.id)}><Trash2 size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!carrito.length && <div className="vacio">El carrito está vacío. Agregue productos para vender.</div>}

        <div className="total-caja">
          <span>Total de la venta</span>
          <strong><Dinero valor={total} /></strong>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
          <Badge tipo="info">Verificación de stock en la API</Badge>
          <button className="btn btn-primario" onClick={confirmar} disabled={enviando || !carrito.length}>
            {enviando ? 'Confirmando…' : 'Confirmar venta'}
          </button>
        </div>
      </section>
    </>
  );
}
