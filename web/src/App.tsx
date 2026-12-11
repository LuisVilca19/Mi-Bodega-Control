import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { AppShell } from './components/AppShell';
import { Cargando } from './ui';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Panel } from './pages/Panel';
import { Inventario } from './pages/Inventario';
import { ProductoForm } from './pages/ProductoForm';
import { Recepciones } from './pages/Recepciones';
import { RecepcionNueva } from './pages/RecepcionNueva';
import { RecepcionDetalle } from './pages/RecepcionDetalle';
import { VentaNueva } from './pages/VentaNueva';
import { Ventas } from './pages/Ventas';
import { VentaDetalle } from './pages/VentaDetalle';
import { Vencimientos } from './pages/Vencimientos';
import { Movimientos } from './pages/Movimientos';
import { Reportes } from './pages/Reportes';
import { Bitacora } from './pages/Bitacora';
import { Configuracion } from './pages/Configuracion';
import { Perfil } from './pages/Perfil';
import { Usuarios } from './pages/Usuarios';

function Protegida() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <Cargando texto="Verificando sesión…" />;
  return usuario ? <Outlet /> : <Navigate to="/login" replace />;
}

function SoloAdmin() {
  const { usuario } = useAuth();
  if (usuario?.perfil !== 'admin') return <Navigate to="/ventas/nueva" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />

          <Route element={<Protegida />}>
            <Route element={<AppShell />}>
              <Route path="/panel" element={<Panel />} />
              <Route path="/inventario" element={<Inventario />} />
              <Route path="/recepciones" element={<Recepciones />} />
              <Route path="/recepciones/:id" element={<RecepcionDetalle />} />
              <Route path="/ventas" element={<Ventas />} />
              <Route path="/ventas/nueva" element={<VentaNueva />} />
              <Route path="/ventas/:id" element={<VentaDetalle />} />
              <Route path="/vencimientos" element={<Vencimientos />} />
              <Route path="/movimientos" element={<Movimientos />} />
              <Route path="/reportes" element={<Reportes />} />
              <Route path="/perfil" element={<Perfil />} />

              <Route element={<SoloAdmin />}>
                <Route path="/inventario/nuevo" element={<ProductoForm />} />
                <Route path="/inventario/:id" element={<ProductoForm />} />
                <Route path="/recepciones/nueva" element={<RecepcionNueva />} />
                <Route path="/usuarios" element={<Usuarios />} />
                <Route path="/bitacora" element={<Bitacora />} />
                <Route path="/configuracion" element={<Configuracion />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
