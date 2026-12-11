import { useEffect, useState, type FormEvent } from 'react';
import { Save, Settings } from 'lucide-react';
import { api } from '../api';
import { Banner, Cargando } from '../ui';

const inicial = { nombre: '', ruc: '', direccion: '', dias_alerta: 20 };

export function Configuracion() {
  const [form, setForm] = useState(inicial);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api<any>('/negocio')
      .then((datos) => setForm({
        nombre: datos.nombre || '',
        ruc: datos.ruc || '',
        direccion: datos.direccion || '',
        dias_alerta: Number(datos.dias_alerta) || 20,
      }))
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, []);

  function cambiar(campo: string, valor: string | number) {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setAviso('');
    setGuardando(true);
    try {
      await api('/negocio', { method: 'PUT', json: form });
      setAviso('Configuración guardada. Las alertas usarán el nuevo umbral.');
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) return <Cargando />;

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Configuración</h1>
          <p className="sub">Datos del negocio y umbral de días para las alertas de vencimiento.</p>
        </div>
        <Settings size={24} color="#145a75" />
      </div>

      <Banner tipo="error" mensaje={error} />
      <Banner tipo="ok" mensaje={aviso} />

      <div className="dos-columnas">
        <section className="panel">
          <div className="panel-cabecera">
            <div>
              <h2>Datos del negocio</h2>
              <div className="sub">Se muestran en el comprobante interno y en la sesión.</div>
            </div>
          </div>

          <form className="form" onSubmit={guardar}>
            <div className="campo">
              <label>Nombre del negocio</label>
              <input className="input" value={form.nombre} onChange={(evento) => cambiar('nombre', evento.target.value)} required />
            </div>
            <div className="form-fila">
              <div className="campo">
                <label>RUC</label>
                <input className="input" value={form.ruc} onChange={(evento) => cambiar('ruc', evento.target.value)} />
              </div>
              <div className="campo">
                <label>Días de alerta</label>
                <input className="input" type="number" min={1} max={365} value={form.dias_alerta}
                  onChange={(evento) => cambiar('dias_alerta', Number(evento.target.value))} required />
              </div>
            </div>
            <div className="campo">
              <label>Dirección</label>
              <input className="input" value={form.direccion} onChange={(evento) => cambiar('direccion', evento.target.value)} />
            </div>
            <div className="acciones-form">
              <button className="btn btn-primario" type="submit" disabled={guardando}>
                <Save size={15} /> {guardando ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-cabecera">
            <div>
              <h2>Cómo funciona el umbral</h2>
              <div className="sub">Afecta vencimientos y alertas.</div>
            </div>
          </div>
          <div className="lista-alertas">
            <div className="alerta-item">
              <span className="punto punto-ambar" />
              <div className="texto">
                <p>Producto por vencer</p>
                <small>Si faltan {form.dias_alerta} días o menos para su vencimiento.</small>
              </div>
            </div>
            <div className="alerta-item">
              <span className="punto punto-rojo" />
              <div className="texto">
                <p>Producto vencido</p>
                <small>Cuando la fecha de vencimiento ya pasó y aún hay stock.</small>
              </div>
            </div>
            <div className="alerta-item">
              <span className="punto punto-verde" />
              <div className="texto">
                <p>Stock bajo</p>
                <small>Cuando la existencia cae por debajo del mínimo del producto.</small>
              </div>
            </div>
          </div>
          <p className="pista" style={{ marginTop: 14 }}>
            El cambio se aplica la próxima vez que se consulten el panel, los vencimientos o las alertas.
          </p>
        </section>
      </div>
    </>
  );
}
