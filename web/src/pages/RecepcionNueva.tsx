import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../api';
import { Banner, Cargando, Dinero } from '../ui';

function hoy() {
  const ahora = new Date();
  return new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function sumarDias(dias: number) {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function nuevaLinea(productoId = '') {
  return {
    productoId,
    codigo: `L-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    cantidad: '1',
    costoUnitario: '0',
    fechaVencimiento: sumarDias(30),
  };
}

export function RecepcionNueva() {
  const navegar = useNavigate();
  const [productos, setProductos] = useState<any[]>([]);
  const [proveedor, setProveedor] = useState('Distribuidora Andina');
  const [fecha, setFecha] = useState(hoy());
  const [lineas, setLineas] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api<any[]>('/productos')
      .then((datos) => {
        setProductos(datos);
        if (datos.length) setLineas([nuevaLinea(datos[0].id)]);
      })
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, []);

  function cambiar(indice: number, campo: string, valor: string) {
    setLineas((actuales) => actuales.map((linea, i) => (i === indice ? { ...linea, [campo]: valor } : linea)));
  }

  function agregar() {
    setLineas((actuales) => [...actuales, nuevaLinea(productos[0]?.id || '')]);
  }

  function quitar(indice: number) {
    setLineas((actuales) => (actuales.length === 1 ? actuales : actuales.filter((_, i) => i !== indice)));
  }

  const total = lineas.reduce((suma, linea) => suma + Number(linea.cantidad || 0) * Number(linea.costoUnitario || 0), 0);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const respuesta = await api<{ id: string }>('/recepciones', {
        method: 'POST',
        json: {
          proveedor,
          fecha,
          lineas: lineas.map((linea) => ({
            productoId: linea.productoId,
            codigo: linea.codigo,
            cantidad: Number(linea.cantidad),
            costoUnitario: Number(linea.costoUnitario),
            fechaVencimiento: linea.fechaVencimiento || null,
          })),
        },
      });
      navegar(`/recepciones/${respuesta.id}`);
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return <Cargando />;

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Nueva recepción</h1>
          <p className="sub">Registre el ingreso: cada línea crea un lote con su vencimiento y actualiza el stock.</p>
        </div>
        <Link className="btn" to="/recepciones"><ArrowLeft size={15} /> Volver</Link>
      </div>

      <Banner tipo="error" mensaje={error} />

      {!productos.length ? (
        <section className="panel">
          <div className="vacio">Primero registre un producto en el catálogo.</div>
        </section>
      ) : (
        <form onSubmit={enviar}>
          <section className="panel">
            <div className="form-fila">
              <div className="campo">
                <label>Proveedor</label>
                <input className="input" value={proveedor} onChange={(evento) => setProveedor(evento.target.value)} required />
              </div>
              <div className="campo">
                <label>Fecha de recepción</label>
                <input className="input" type="date" value={fecha} onChange={(evento) => setFecha(evento.target.value)} required />
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-cabecera">
              <div>
                <h2>Líneas de la recepción</h2>
                <div className="sub">Producto, código de lote, cantidad, costo y vencimiento.</div>
              </div>
              <button type="button" className="btn btn-pequeno" onClick={agregar}><Plus size={13} /> Agregar línea</button>
            </div>

            {lineas.map((linea, indice) => (
              <div className="linea-recepcion" key={indice}>
                <div className="campo">
                  <label>Producto</label>
                  <select value={linea.productoId} onChange={(evento) => cambiar(indice, 'productoId', evento.target.value)} required>
                    {productos.map((producto) => (
                      <option key={producto.id} value={producto.id}>{producto.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="campo">
                  <label>Lote</label>
                  <input className="input" value={linea.codigo} onChange={(evento) => cambiar(indice, 'codigo', evento.target.value)} required />
                </div>
                <div className="campo">
                  <label>Cantidad</label>
                  <input className="input" type="number" step="1" min="0.01" value={linea.cantidad} onChange={(evento) => cambiar(indice, 'cantidad', evento.target.value)} required />
                </div>
                <div className="campo">
                  <label>Costo S/</label>
                  <input className="input" type="number" step="0.01" min="0" value={linea.costoUnitario} onChange={(evento) => cambiar(indice, 'costoUnitario', evento.target.value)} required />
                </div>
                <div className="campo">
                  <label>Vence</label>
                  <input className="input" type="date" value={linea.fechaVencimiento} onChange={(evento) => cambiar(indice, 'fechaVencimiento', evento.target.value)} />
                </div>
                <button type="button" className="btn btn-peligro" onClick={() => quitar(indice)} title="Quitar línea">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}

            <div className="total-caja">
              <span>Total de la recepción</span>
              <strong><Dinero valor={total} /></strong>
            </div>
          </section>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
            <Link className="btn" to="/recepciones">Cancelar</Link>
            <button className="btn btn-primario" type="submit" disabled={enviando}>
              <Save size={15} /> {enviando ? 'Guardando…' : 'Confirmar recepción'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
