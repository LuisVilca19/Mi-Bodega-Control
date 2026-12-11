import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, Link } from 'react-router-dom';
import { Boxes, LogIn } from 'lucide-react';
import { useAuth } from '../auth';
import { Banner } from '../ui';

export function Login() {
  const { usuario, login } = useAuth();
  const navegar = useNavigate();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/panel" replace />;

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await login(correo.trim(), contrasena);
      navegar('/panel', { replace: true });
    } catch (fallo) {
      setError((fallo as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  function usarDemo(tipo: 'admin' | 'cajero') {
    setCorreo(tipo === 'admin' ? 'admin@mibodega.pe' : 'cajero@mibodega.pe');
    setContrasena(tipo === 'admin' ? 'Admin123!' : 'Cajero123!');
    setError('');
  }

  return (
    <div className="acceso">
      <div className="acceso-caja">
        <div className="marca">
          <span className="marca-icono"><Boxes size={18} /></span>
          <span>MiBodegaControl</span>
        </div>
        <h1>Tu bodega, bajo control</h1>
        <p className="sub">Ingresa para registrar recepciones, ventas y revisar vencimientos.</p>

        <Banner tipo="error" mensaje={error} />

        <form className="form" onSubmit={enviar}>
          <div className="campo">
            <label htmlFor="correo">Correo</label>
            <input
              id="correo" className="input" type="email" autoComplete="username"
              value={correo} onChange={(evento) => setCorreo(evento.target.value)}
              placeholder="admin@mibodega.pe" required
            />
          </div>
          <div className="campo">
            <label htmlFor="contrasena">Contraseña</label>
            <input
              id="contrasena" className="input" type="password" autoComplete="current-password"
              value={contrasena} onChange={(evento) => setContrasena(evento.target.value)}
              placeholder="••••••••" required
            />
          </div>
          <button className="btn btn-primario" type="submit" disabled={enviando}>
            <LogIn size={16} /> {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>

        <div className="demo">
          <strong>Datos de demostración</strong>
          <div>Administrador: <button type="button" onClick={() => usarDemo('admin')}>admin@mibodega.pe / Admin123!</button></div>
          <div>Cajero: <button type="button" onClick={() => usarDemo('cajero')}>cajero@mibodega.pe / Cajero123!</button></div>
        </div>

        <p style={{ textAlign: 'center', marginTop: 18, marginBottom: 0 }}>
          <Link to="/">Volver a la portada</Link>
        </p>
      </div>
    </div>
  );
}
