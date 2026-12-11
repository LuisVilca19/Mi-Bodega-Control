import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { api } from '../api';
import { Banner, Cargando } from '../ui';

const vacio = {
  nombre: '',
  categoria: '',
  unidad: 'und',
  precio_venta: '',
  stock_minimo: '0',
};

export function ProductoForm() {
  const { id } = useParams();
  const navegar = useNavigate();
  const editando = Boolean(id);
  const [form, setForm] = useState<any>(vacio);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(editando);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!id) return;
    api<any>(`/productos/${id}`)
      .then((producto) => setForm({
        nombre: producto.nombre,
        categoria: producto.categoria || '',
        unidad: producto.unidad || 'und',
        precio_venta: producto.precio_venta,
        stock_minimo: producto.stock_minimo,
      }))
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, [id]);

  function cambiar(campo: string, valor: string) {
    setForm((actual: any) => ({ ...actual, [campo]: valor }));
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const cuerpo = {
        nombre: form.nombre,
        categoria: form.categoria,
        unidad: form.unidad,
        precio_venta: Number(form.precio_venta),
        stock_minimo: Number(form.stock_minimo),
      };
      if (editando) {
        await api(`/productos/${id}`, { method: 'PUT', json: cuerpo });
      } else {
        await api('/productos', { method: 'POST', json: cuerpo });
      }
      navegar('/inventario');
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
          <h1>{editando ? 'Editar producto' : 'Nuevo producto'}</h1>
          <p className="sub">
            {editando
              ? 'Actualice los datos del catálogo. El stock se modifica con recepciones o ajustes.'
              : 'Registre el producto; el stock inicial ingresa con una recepción.'}
          </p>
        </div>
        <Link className="btn" to="/inventario"><ArrowLeft size={15} /> Volver</Link>
      </div>

      <Banner tipo="error" mensaje={error} />

      <section className="panel" style={{ maxWidth: 760 }}>
        <form className="form" onSubmit={enviar}>
          <div className="campo">
            <label>Nombre del producto</label>
            <input className="input" value={form.nombre} onChange={(evento) => cambiar('nombre', evento.target.value)} placeholder="Ej. Leche Gloria 400 g" required />
          </div>

          <div className="form-fila">
            <div className="campo">
              <label>Categoría</label>
              <input className="input" value={form.categoria} onChange={(evento) => cambiar('categoria', evento.target.value)} placeholder="Abarrotes, bebidas, limpieza…" />
            </div>
            <div className="campo">
              <label>Unidad</label>
              <select value={form.unidad} onChange={(evento) => cambiar('unidad', evento.target.value)}>
                <option value="und">Unidad</option>
                <option value="bolsa">Bolsa</option>
                <option value="botella">Botella</option>
                <option value="paquete">Paquete</option>
                <option value="lata">Lata</option>
                <option value="kg">Kilogramo</option>
              </select>
            </div>
          </div>

          <div className="form-fila">
            <div className="campo">
              <label>Precio de venta (S/)</label>
              <input className="input" type="number" step="0.01" min="0" value={form.precio_venta} onChange={(evento) => cambiar('precio_venta', evento.target.value)} required />
            </div>
            <div className="campo">
              <label>Stock mínimo</label>
              <input className="input" type="number" step="1" min="0" value={form.stock_minimo} onChange={(evento) => cambiar('stock_minimo', evento.target.value)} required />
              <small>Si el stock baja de este valor se genera una alerta.</small>
            </div>
          </div>

          <div className="acciones-form">
            <Link className="btn" to="/inventario">Cancelar</Link>
            <button className="btn btn-primario" type="submit" disabled={enviando}>
              <Save size={15} /> {enviando ? 'Guardando…' : 'Guardar producto'}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
