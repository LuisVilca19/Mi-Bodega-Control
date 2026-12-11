import { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { api } from '../api';
import { Badge, Banner, Cargando, Fecha } from '../ui';

const tipos: Record<string, string> = {
  login: 'info',
  venta: 'ok',
  recepcion: 'ok',
  ajuste: 'warn',
  anular: 'bad',
  'anular-venta': 'bad',
  desactivar: 'bad',
  reactivar: 'ok',
  configurar: 'info',
  'cambiar-contrasena': 'warn',
  'restablecer-contrasena': 'warn',
};

export function Bitacora() {
  const [filas, setFilas] = useState<any[]>([]);
  const [accion, setAccion] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    setCargando(true);
    const parametros = new URLSearchParams({ limite: '150' });
    if (accion) parametros.set('accion', accion);
    if (desde) parametros.set('desde', desde);
    if (hasta) parametros.set('hasta', hasta);
    api<any[]>(`/bitacora?${parametros.toString()}`)
      .then(setFilas)
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, [accion, desde, hasta]);

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Bitácora</h1>
          <p className="sub">Registro de accesos, ventas, ajustes y cambios administrativos.</p>
        </div>
        <ScrollText size={24} color="#145a75" />
      </div>

      <Banner tipo="error" mensaje={error} />

      <section className="panel">
        <div className="barra">
          <div className="campo">
            <label>Acción</label>
            <select value={accion} onChange={(evento) => setAccion(evento.target.value)}>
              <option value="">Todas</option>
              <option value="login">Inicio de sesión</option>
              <option value="venta">Venta</option>
              <option value="anular-venta">Anulación de venta</option>
              <option value="recepcion">Recepción</option>
              <option value="ajuste">Ajuste</option>
              <option value="crear">Creación</option>
              <option value="editar">Edición</option>
              <option value="configurar">Configuración</option>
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
          <span className="pista">{filas.length} registros</span>
        </div>

        {cargando ? <Cargando /> : (
          <>
            <div className="tabla-wrap">
              <table>
                <thead>
                  <tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Entidad</th><th>Resultado</th></tr>
                </thead>
                <tbody>
                  {filas.map((fila) => (
                    <tr key={fila.id}>
                      <td><Fecha valor={fila.fecha} /><span className="fila-sub">{String(fila.fecha).slice(11, 19)}</span></td>
                      <td>{fila.usuario || 'Sistema'}</td>
                      <td><Badge tipo={tipos[fila.accion] || 'muted'}>{fila.accion}</Badge></td>
                      <td>{fila.entidad || '—'}</td>
                      <td>{fila.resultado || 'ok'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!filas.length && <div className="vacio">Sin registros para los filtros seleccionados.</div>}
          </>
        )}
      </section>
    </>
  );
}
