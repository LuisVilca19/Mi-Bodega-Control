import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="cargando">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Loader2 className="giro" size={18} />
        <span>{texto}</span>
      </div>
    </div>
  );
}

export function Banner({ tipo = 'info', mensaje }: { tipo?: 'error' | 'ok' | 'info'; mensaje?: string | null }) {
  if (!mensaje) return null;
  const Icono = tipo === 'error' ? AlertTriangle : tipo === 'ok' ? CheckCircle2 : Info;
  return (
    <div className={`banner banner-${tipo}`} role="status">
      <span style={{ display: 'inline-flex', gap: 7, alignItems: 'center' }}>
        <Icono size={15} /> {mensaje}
      </span>
    </div>
  );
}

const estilos: Record<string, string> = {
  ok: 'badge-ok',
  warn: 'badge-warn',
  bad: 'badge-bad',
  info: 'badge-info',
  muted: 'badge-muted',
};

export function Badge({ tipo = 'muted', children }: { tipo?: string; children: ReactNode }) {
  return <span className={`badge ${estilos[tipo] || estilos.muted}`}>{children}</span>;
}

export function Dinero({ valor }: { valor: number | string | null | undefined }) {
  const numero = Number(valor || 0);
  return <span className="mono">S/ {numero.toFixed(2)}</span>;
}

export function Fecha({ valor }: { valor?: string | null }) {
  if (!valor) return <span className="pista">—</span>;
  const texto = String(valor).slice(0, 10);
  const [anio, mes, dia] = texto.split('-');
  return <span>{`${dia}/${mes}/${anio}`}</span>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <div className="vacio">{children}</div>;
}

export function Modal({
  titulo,
  sub,
  onCerrar,
  children,
}: {
  titulo: string;
  sub?: string;
  onCerrar: () => void;
  children: ReactNode;
}) {
  return (
    <div className="modal-fondo" onMouseDown={onCerrar}>
      <div className="modal" onMouseDown={(evento) => evento.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h3>{titulo}</h3>
            {sub && <p className="sub">{sub}</p>}
          </div>
          <button className="btn btn-plano btn-pequeno" onClick={onCerrar} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EstadoVencimiento({ estado, dias }: { estado?: string; dias?: number | null }) {
  if (estado === 'vencido') return <Badge tipo="bad">Vencido {dias != null ? `(${Math.abs(dias)} d)` : ''}</Badge>;
  if (estado === 'por_vencer') return <Badge tipo="warn">Por vencer {dias != null ? `(${dias} d)` : ''}</Badge>;
  if (estado === 'vigente') return <Badge tipo="ok">Vigente</Badge>;
  return <Badge tipo="muted">Sin fecha</Badge>;
}
