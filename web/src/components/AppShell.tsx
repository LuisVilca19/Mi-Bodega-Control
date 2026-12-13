import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Boxes, ChevronDown, LogOut, Menu, PackagePlus, ScrollText, Settings, UserRound, Users, X,
} from 'lucide-react';
import { useAuth } from '../auth';

const enlaces = [
  { a: '/panel', texto: 'Panel' },
  { a: '/inventario', texto: 'Inventario' },
  { a: '/recepciones', texto: 'Recepciones' },
  { a: '/vencimientos', texto: 'Vencimientos' },
  { a: '/movimientos', texto: 'Movimientos' },
  { a: '/reportes', texto: 'Reportes' },
];

const enlacesAdmin = [
  { a: '/usuarios', texto: 'Usuarios', icono: Users },
  { a: '/bitacora', texto: 'Bitácora', icono: ScrollText },
  { a: '/configuracion', texto: 'Configuración', icono: Settings },
];

export function AppShell() {
  const { usuario, logout } = useAuth();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [adminAbierto, setAdminAbierto] = useState(false);
  const [usuarioAbierto, setUsuarioAbierto] = useState(false);
  const [conHover] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches,
  );
  const adminRef = useRef<HTMLDivElement>(null);
  const usuarioRef = useRef<HTMLDivElement>(null);

  const adminActivo = enlacesAdmin.some((enlace) => ubicacion.pathname.startsWith(enlace.a));

  useEffect(() => {
    setMenuAbierto(false);
    setAdminAbierto(false);
    setUsuarioAbierto(false);
  }, [ubicacion.pathname]);

  useEffect(() => {
    function fuera(evento: MouseEvent) {
      if (adminRef.current && !adminRef.current.contains(evento.target as Node)) {
        setAdminAbierto(false);
      }
      if (usuarioRef.current && !usuarioRef.current.contains(evento.target as Node)) {
        setUsuarioAbierto(false);
      }
    }
    function tecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        setAdminAbierto(false);
        setUsuarioAbierto(false);
        setMenuAbierto(false);
      }
    }
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, []);

  function salir() {
    logout();
    navegar('/login', { replace: true });
  }

  function cerrar() {
    setMenuAbierto(false);
    setAdminAbierto(false);
    setUsuarioAbierto(false);
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/panel" className="marca" style={{ color: 'inherit' }} onClick={cerrar}>
            <span className="marca-icono"><Boxes size={18} /></span>
            <span>MiBodegaControl</span>
          </Link>

          <button
            className="btn-menu"
            type="button"
            aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuAbierto}
            aria-controls="menu-principal"
            onClick={() => setMenuAbierto((valor) => !valor)}
          >
            {menuAbierto ? <X size={19} /> : <Menu size={19} />}
          </button>

          <nav id="menu-principal" className={`nav ${menuAbierto ? 'nav-abierto' : ''}`}>
            {enlaces.map((enlace) => (
              <NavLink key={enlace.a} to={enlace.a} onClick={cerrar}>{enlace.texto}</NavLink>
            ))}

            {usuario?.perfil === 'admin' && (
              <div className="nav-admin" ref={adminRef}>
                <button
                  type="button"
                  className={`nav-admin-boton ${adminAbierto ? 'abierto' : ''} ${adminActivo ? 'activo' : ''}`}
                  aria-expanded={adminAbierto}
                  aria-haspopup="true"
                  onClick={() => setAdminAbierto((valor) => !valor)}
                >
                  Administración
                  <ChevronDown size={14} className={adminAbierto ? 'girado' : ''} />
                </button>

                <div className={`nav-admin-menu ${adminAbierto ? 'abierto' : ''}`}>
                  {enlacesAdmin.map((enlace) => (
                    <NavLink key={enlace.a} to={enlace.a} onClick={cerrar}>
                      <enlace.icono size={14} />
                      {enlace.texto}
                    </NavLink>
                  ))}
                </div>
              </div>
            )}
          </nav>

          <div
            className="usuario-caja"
            ref={usuarioRef}
            onMouseEnter={conHover ? () => setUsuarioAbierto(true) : undefined}
            onMouseLeave={conHover ? () => setUsuarioAbierto(false) : undefined}
            onBlur={(evento) => {
              if (!evento.currentTarget.contains(evento.relatedTarget as Node)) {
                setUsuarioAbierto(false);
              }
            }}
          >
            <button
              type="button"
              className={`usuario-boton ${usuarioAbierto ? 'abierto' : ''}`}
              aria-haspopup="menu"
              aria-expanded={usuarioAbierto}
              aria-label="Menú de cuenta"
              onClick={() => setUsuarioAbierto(conHover ? true : (valor) => !valor)}
              onFocus={(evento) => {
                if ((evento.target as HTMLElement).matches(':focus-visible')) {
                  setUsuarioAbierto(true);
                }
              }}
            >
              <span className="usuario-avatar"><UserRound size={16} /></span>
              <span className="usuario-texto">
                <strong>{usuario?.nombre}</strong>
                <small>{usuario?.perfil === 'admin' ? 'Administrador' : 'Cajero'} · {usuario?.negocio}</small>
              </span>
              <ChevronDown size={14} className="chevron" />
            </button>

            <div className={`usuario-menu ${usuarioAbierto ? 'abierto' : ''}`} role="menu" aria-label="Cuenta">
              <Link to="/perfil" role="menuitem" className="usuario-menu-item" onClick={cerrar}>
                <UserRound size={15} />
                Mi perfil
              </Link>
              <div className="usuario-menu-sep" role="separator" />
              <button type="button" role="menuitem" className="usuario-menu-item peligro" onClick={salir}>
                <LogOut size={15} />
                Cerrar sesión
              </button>
            </div>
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
