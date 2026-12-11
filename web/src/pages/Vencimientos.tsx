import { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { api } from '../api';
import { Badge, Banner, Cargando, Fecha } from '../ui';

export function Vencimientos() {
  const [dias, setDias] = useState(20);
  const [filtro, setFiltro] = useState('todos');
  const [datos, setDatos] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    setCargando(true);
    api<any>(`/vencimientos?dias=${dias}`)
      .then(setDatos)
      .catch((fallo) => setError((fallo as Error).message))
      .finally(() => setCargando(false));
  }, [dias]);

  if (cargando && !datos) return <Cargando />;

  const lotes = (datos?.lotes || []).filter((lote: any) => filtro === 'todos' || lote.estado === filtro);

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Vencimientos</h1>
          <p className="sub">Lotes con existencias clasificados por fecha. El horizonte define qué se considera “por vencer”.</p>
        </div>
        <CalendarClock size={24} color="#145a75" />
      </div>

      <Banner tipo="error" mensaje={error} />

      <div className="tarjetas" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <div className="stat">
          <div className="stat-etiqueta">Vencidos</div>
          <div className="stat-valor" style={{ color: 'var(--rojo)' }}>{datos?.resumen.vencido ?? 0}</div>
          <div className="stat-nota">Requieren retiro o ajuste</div>
        </div>
        <div className="stat">
          <div className="stat-etiqueta">Por vencer</div>
          <div className="stat-valor" style={{ color: 'var(--ambar)' }}>{datos?.resumen.por_vencer ?? 0}</div>
          <div className="stat-nota">Dentro de {dias} días</div>
        </div>
        <div className="stat">
          <div className="stat-etiqueta">Vigentes</div>
          <div className="stat-valor" style={{ color: 'var(--verde)' }}>{datos?.resumen.vigente ?? 0}</div>
          <div className="stat-nota">Más de {dias} días</div>
        </div>
      </div>

      <section className="panel">
        <div className="barra">
          <div className="campo" style={{ minWidth: 160 }}>
            <label>Horizonte</label>
            <select value={dias} onChange={(evento) => setDias(Number(evento.target.value))}>
              <option value={7}>7 días</option>
              <option value={20}>20 días</option>
              <option value={30}>30 días</option>
              <option value={60}>60 días</option>
            </select>
          </div>
          <div className="campo" style={{ minWidth: 160 }}>
            <label>Estado</label>
            <select value={filtro} onChange={(evento) => setFiltro(evento.target.value)}>
              <option value="todos">Todos</option>
              <option value="vencido">Vencidos</option>
              <option value="por_vencer">Por vencer</option>
              <option value="vigente">Vigentes</option>
            </select>
          </div>
          <span className="pista" style={{ marginLeft: 'auto' }}>{lotes.length} lotes</span>
        </div>

        <div className="tabla-wrap">
          <table>
            <thead>
              <tr><th>Producto</th><th>Lote</th><th className="num">Disponible</th><th>Vence</th><th className="num">Días</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {lotes.map((lote: any) => (
                <tr key={lote.id}>
                  <td><strong>{lote.producto}</strong><span className="fila-sub">{lote.categoria}</span></td>
                  <td className="mono">{lote.codigo}</td>
                  <td className="num">{Number(lote.cantidad_disponible).toFixed(0)}</td>
                  <td><Fecha valor={lote.fecha_vencimiento} /></td>
                  <td className="num">{lote.dias}</td>
                  <td>
                    <Badge tipo={lote.estado === 'vencido' ? 'bad' : lote.estado === 'por_vencer' ? 'warn' : 'ok'}>
                      {lote.estado === 'vencido' ? 'Vencido' : lote.estado === 'por_vencer' ? 'Por vencer' : 'Vigente'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!lotes.length && <div className="vacio">No hay lotes para el filtro seleccionado.</div>}
      </section>
    </>
  );
}
