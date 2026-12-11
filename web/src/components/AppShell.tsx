import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3, Boxes, CalendarClock, History, LayoutDashboard, LogOut, PackagePlus,
  ReceiptText, ScrollText, Settings, ShoppingCart, UserRound, Users,
} from 'lucide-react';
import { useAuth } from '../auth';

const enlaces = [
  { a: '/panel', texto: 'Panel', icono: LayoutDashboard },
  { a: '/inventario', texto: 'Inventario', icono: Boxes },
  { a: '/recepciones', texto: 'Recepciones', icono: ReceiptText },
  { a: '/ventas', texto: 'Ventas', icono: ShoppingCart },
  { a: '/vencimientos', texto: 'Vencimientos', icono: CalendarClock },
  { a: '/movimientos', texto: 'Movimientos', icono: History },
  { a: '/reportes', texto: 'Reportes', icono: BarChart3 },
];

const enlacesAdmin = [
  { a: '/usuarios', texto: 'Usuarios', icono: Users },
  { a: '/bitacora', texto: 'Bitácora', icono: ScrollText },
  { a: '/configuracion', texto: 'Configuración', icono: Settings },
];

export function AppShell() {
  const { usuario, logout } = useAuth();
  const navegar = useNavigate();

  function salir() {
    logout();
    navegar('/login', { replace: true });
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/panel" className="marca" style={{ color: 'inherit' }}>
            <span className="marca-icono"><Boxes size={18} /></span>
            <span>MiBodegaControl</span>
          </Link>

          <nav className="nav">
            {enlaces.map((enlace) => (
              <NavLink key={enlace.a} to={enlace.a}>{enlace.texto}</NavLink>
            ))}
            {usuario?.perfil === 'admin' && enlacesAdmin.map((enlace) => (
              <NavLink key={enlace.a} to={enlace.a}><enlace.icono size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />{enlace.texto}</NavLink>
            ))}
            {usuario?.perfil === 'admin' && (
              <NavLink to="/inventario/nuevo" style={{ display: 'none' }}>Nuevo</NavLink>
            )}
          </nav>

          <div className="usuario-caja">
            <Link to="/perfil" className="usuario-datos" style={{ color: 'inherit' }} title="Mi perfil">
              <strong><UserRound size={12} style={{ verticalAlign: '-1px' }} /> {usuario?.nombre}</strong>
              <small>{usuario?.perfil === 'admin' ? 'Administrador' : 'Cajero'} · {usuario?.negocio}</small>
            </Link>
            <button className="btn btn-pequeno" onClick={salir} title="Cerrar sesión">
              <LogOut size={14} /> Salir
            </button>
          </div>
        </div>
      </header>

      <main className="contenido">
        <div className="contenedor">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function AccesoRapido({ a, texto }: { a: string; texto: string }) {
  return <Link to={a} className="btn btn-pequeno">{texto}</Link>;
}

export const IconoNuevo = PackagePlus;
